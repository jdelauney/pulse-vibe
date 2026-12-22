#!/usr/bin/env node
// Pulse – le ménage des fichiers laissés par une réalisation (`pulse-aidd menage`).
//
//   pulse-aidd menage               liste, sans rien écrire ni effacer
//   pulse-aidd menage --appliquer   efface le groupe « sur », et lui seul
//   pulse-aidd menage ecarter <fichiers…>    met dans la corbeille des fichiers de a-confirmer, tous ou aucun
//   pulse-aidd menage garder <fichiers…>     retient le refus : plus proposés tant que leur contenu ne change pas
//   pulse-aidd menage corbeille              liste la corbeille
//   pulse-aidd menage recuperer <fichier>    remet à sa place la dernière version écartée, sans écraser un fichier présent
//
// Corbeille : pulse-corbeille/<date>-<pid>/ dans le dossier Git commun (elle survit à la suppression d'un worktree), un
// manifeste.json par mise à l'écart ; --appliquer retire ce qui a plus de 7 jours.
//
// Deux groupes :
//   sur          ce que Pulse a créé lui-même : liste fermée (SOURCES ci-dessous), nom et emplacement exacts, avec un délai
//                ou une condition : essais de l'agent (.pulse/essais/, réalisation finie), captures d'une US finie et
//                envoyée, brouillon de la visite, relevés des hooks, captures et profils du navigateur sans écriture depuis 24 h.
//   a-confirmer  les fichiers non suivis par Git apparus depuis `realisation debut`, absents des lignes « Fichiers » du plan
//                (tests, documents, migrations et verrous laissés de côté : HORS_ECART de verifier-plan.js). Rien ne prouve
//                qui les a créés : la personne choisit.
//
// Relevé de départ : pulse-menage.json dans le dossier Git du dossier de travail (propre à chaque worktree) : l'US et les
// fichiers non suivis déjà là. `realisation debut` crée aussi .pulse/essais/, vidé par `realisation fin`. Une reprise de la même US garde le premier relevé, jusqu'à `realisation fin`.
//
// Sortie : lignes « clé: valeur ».
//   releve: present|absent                          absent : rien à proposer dans a-confirmer
//   sur: <quoi> · <n> fichiers · <taille>           une ligne par source
//   a-confirmer: <chemin> ecrit-par=<claude|inconnu> cite-par=<n>
//   garde: <chemin> – <raison>
//   efface: <n> fichiers · <taille>                 avec --appliquer
//   ecarte: <chemin>, puis « reprendre: » et la commande ; retenu: <chemin> ; recupere: <chemin> ; refus: <chemin> – <raison>
//   corbeille: vide|<n> fichiers ; dans-corbeille: <chemin> le=<date> · <taille>
// Codes : 0 fait, 1 usage, 2 refus (rien n'a changé). Un fichier qui résiste (ouvert ailleurs) est gardé, avec sa raison ; le reste continue.
// Chaque condition est revérifiée juste avant l'effacement. Un lien ou une jonction s'efface sans être suivi.
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const DELAI_MS = 24 * 3600 * 1000;
const CORBEILLE_MS = 7 * DELAI_MS;
const LIGNES_MAX = 20;
const NOM_CORBEILLE = "pulse-corbeille";
const LOT = /^(\d{13})-\d+$/; // <date en ms>-<pid>
// Les clés téléchargées, mêmes noms que templates/gitignore.template ; les .env* passent par chemins-sensibles.js.
const CLE = /(^|\/)(client_secret[^/]*\.json|[^/]*service-account[^/]*\.json|[^/]*\.(pem|key|p12|pfx)|\.dev\.vars|\.envrc)$/i;
const NOM_RELEVE = "pulse-menage.json";
const ESSAIS = ".pulse/essais";
const EMPREINTE = /^[0-9a-f]{16}$/;

function git(racine, ...args) {
  const r = spawnSync("git", ["--no-optional-locks", ...args], { cwd: racine, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout : null;
}

const posix = (p) => p.split(path.sep).join("/");
const stat = (f) => {
  try {
    return fs.lstatSync(f);
  } catch {
    return null;
  }
};
const noms = (dossier) => {
  try {
    return fs.readdirSync(dossier);
  } catch {
    return [];
  }
};
/** Un vrai dossier : un lien ou une jonction à sa place ne se parcourt pas. */
const vraiDossier = (d) => Boolean(stat(d) && stat(d).isDirectory());
/** Dossier commun à plusieurs comptes (/tmp sous Linux) : seuls les fichiers du compte courant comptent. */
const aMoi = (s) => typeof process.getuid !== "function" || s.uid === process.getuid();

/** Ce que contient un chemin, sans suivre les liens : { fichiers, octets, dernier (dernière écriture) }. */
function mesurer(chemin) {
  const s = stat(chemin);
  if (!s) return { fichiers: 0, octets: 0, dernier: 0 };
  if (!s.isDirectory()) return { fichiers: 1, octets: s.isFile() ? s.size : 0, dernier: s.mtimeMs };
  const total = { fichiers: 0, octets: 0, dernier: s.mtimeMs };
  for (const nom of noms(chemin)) {
    const m = mesurer(path.join(chemin, nom));
    total.fichiers += m.fichiers;
    total.octets += m.octets;
    total.dernier = Math.max(total.dernier, m.dernier);
  }
  return total;
}

const ancien = (chemin) => Date.now() - mesurer(chemin).dernier > DELAI_MS;

// ---------------------------------------------------------------- Le relevé de départ

const fichierReleve = (racine) => {
  const chemin = git(racine, "rev-parse", "--git-path", NOM_RELEVE);
  return chemin && path.resolve(racine, chemin.trim());
};

function lireReleve(racine) {
  try {
    const r = JSON.parse(fs.readFileSync(fichierReleve(racine), "utf8"));
    return r && Array.isArray(r.avant) ? r : null;
  } catch {
    return null;
  }
}

function ecrireReleve(racine, releve) {
  const cible = fichierReleve(racine);
  if (!cible) return;
  const temporaire = `${cible}.${process.pid}.tmp`;
  fs.writeFileSync(temporaire, `${JSON.stringify(releve)}\n`);
  fs.renameSync(temporaire, cible);
}

/** Les fichiers ni suivis ni ignorés par Git. Un dépôt imbriqué (« dossier/ ») n'est pas un fichier : laissé de côté. */
const nonSuivis = (racine) => (git(racine, "ls-files", "--others", "--exclude-standard", "-z") || "").split("\0").filter((f) => f && !f.endsWith("/"));

/** Prépare .pulse/essais/, que son propre .gitignore cache à Git : celui de la personne ne change pas. */
function preparerEssais(racine) {
  const dossier = path.join(racine, ...ESSAIS.split("/"));
  fs.mkdirSync(dossier, { recursive: true });
  const ignore = path.join(path.dirname(dossier), ".gitignore");
  if (!stat(ignore)) fs.writeFileSync(ignore, "# Fichiers d'essai de Pulse, effacés à la fin de chaque réalisation.\n*\n");
}

/**
 * `realisation debut` : prépare le dossier d'essais et note les fichiers déjà là. La même US, pas encore finie, garde son
 * premier relevé ; une autre US (série sans pause) laisse proposés les fichiers de la précédente encore sans réponse.
 */
function noterDepart(racine, us) {
  if (!fichierReleve(racine)) return; // hors Git : ni relevé, ni dossier caché
  preparerEssais(racine);
  const precedent = lireReleve(racine);
  if (precedent && precedent.us === us && !precedent.fini) return;
  const enAttente = new Set(precedent && !precedent.fini ? aConfirmer(racine).map((p) => p.fichier) : []);
  ecrireReleve(racine, { ...precedent, us, debut: new Date().toISOString(), fini: false, avant: nonSuivis(racine).filter((f) => !enAttente.has(f)) });
}

/** `realisation fin`, marqueur retiré : vide le dossier d'essais ; le relevé reste lisible, la prochaine réalisation en prendra un neuf. */
function noterFin(racine) {
  effacer(groupeSur(racine, SOURCES.slice(0, 1)));
  const releve = lireReleve(racine);
  if (releve) ecrireReleve(racine, { ...releve, fini: true });
}

// ---------------------------------------------------------------- Le groupe sûr

/** Vrai quand Git suit au moins un fichier sous ce chemin : il fait partie du projet. Un doute (Git en échec) vaut oui. */
const suivi = (racine, rel) => git(racine, "ls-files", "-z", "--", rel) !== "";

/** Les fichiers d'une base partagée entre projets : <base>/<empreinte du projet>/<fichier>. `cle` réunit ceux qui partent ensemble. */
function relevesParProjet(base, motif, cle = (nom) => nom) {
  if (!vraiDossier(base)) return [];
  const restes = [];
  for (const projet of noms(base).filter((n) => EMPREINTE.test(n) && vraiDossier(path.join(base, n)))) {
    const dossier = path.join(base, projet);
    const groupes = new Map();
    for (const nom of noms(dossier).filter((n) => motif.test(n))) groupes.set(cle(nom), [...(groupes.get(cle(nom)) || []), path.join(dossier, nom)]);
    for (const chemins of groupes.values()) for (const chemin of chemins) restes.push({ chemin, valable: () => chemins.every((c) => !stat(c) || ancien(c)), vider: dossier });
  }
  return restes;
}

/** Les éléments directs d'un dossier dont le nom suit le motif, sans écriture depuis 24 h. */
const anciensDe = (base, motif) => (vraiDossier(base) ? noms(base).filter((n) => motif.test(n)).map((n) => ({ chemin: path.join(base, n), valable: () => ancien(path.join(base, n)) })) : []);

/** L'état des captures d'une US : "en-cours", "envoyee", "sans-depot" ou "pas-envoyee". */
function etatUs(racine, us) {
  const { trouverUs, lireTachesDetaillees } = require("./verifier-plan");
  const marqueur = require("./realisation").lireBrut(racine);
  const fichiers = trouverUs(racine, us);
  if ((marqueur && marqueur.us === us) || !fichiers) return "en-cours";
  const taches = lireTachesDetaillees(fs.readFileSync(fichiers.plan, "utf8"));
  if (!taches.length || taches.some((t) => t.statut !== "terminee" && !t.miseEnLigne)) return "en-cours";
  if (!(git(racine, "remote") || "").trim()) return "sans-depot";
  const plan = posix(path.relative(racine, fichiers.plan));
  if (git(racine, "status", "--porcelain", "--", plan) !== "") return "pas-envoyee";
  const dernier = (git(racine, "log", "-1", "--format=%H", "--", plan) || "").trim();
  return dernier && (git(racine, "branch", "-r", "--contains", dernier) || "").trim() ? "envoyee" : "pas-envoyee";
}

const capturesUs = (racine) => {
  const base = path.join(racine, "aidd_docs", "captures");
  if (!vraiDossier(base)) return [];
  return noms(base).filter((n) => /^US-\d{3,}$/.test(n) && vraiDossier(path.join(base, n)) && !suivi(racine, `aidd_docs/captures/${n}`)).map((us) => ({ us, chemin: path.join(base, us) }));
};

/** Les mises à l'écart, de la plus ancienne à la plus récente : [{ date, dossier }]. */
function lots(racine) {
  const commun = git(racine, "rev-parse", "--git-common-dir");
  const base = commun && path.join(path.resolve(racine, commun.trim()), NOM_CORBEILLE);
  if (!base || !vraiDossier(base)) return [];
  return noms(base).filter((n) => LOT.test(n) && vraiDossier(path.join(base, n))).sort().map((n) => ({ date: Number(LOT.exec(n)[1]), dossier: path.join(base, n) }));
}

/** La liste fermée de ce que Pulse crée : [libellé, () => restes]. Un reste : { chemin, valable, vider? }. */
const SOURCES = [
  ["essais de l'agent", (racine) => {
    const dossier = path.join(racine, ...ESSAIS.split("/"));
    if (!vraiDossier(path.dirname(dossier)) || !vraiDossier(dossier) || suivi(racine, ESSAIS)) return [];
    const finie = () => !require("./realisation").lireBrut(racine);
    return noms(dossier).map((n) => ({ chemin: path.join(dossier, n), valable: finie }));
  }],
  ["captures des US terminées", (racine) => capturesUs(racine).map(({ us, chemin }) => ({ chemin, valable: () => etatUs(racine, us) === "envoyee" }))],
  ["brouillon de la visite", (racine) => {
    const rel = "aidd_docs/overview.brouillon.json";
    const chemin = path.join(racine, rel);
    return stat(chemin) && stat(chemin).isFile() && !suivi(racine, rel) ? [{ chemin, valable: () => ancien(chemin) }] : [];
  }],
  // Les fichiers d'une session (relevé, part contrôlée, relances…) vivent et partent ensemble, comme dans tour.js.
  ["relevés des sessions passées", () => [
    ...relevesParProjet(require("./tour").baseTours(), /^[\w-]{1,201}\.(fichiers|relances|lus|controles|rappel)$/, (n) => n.replace(/\.[^.]*$/, "")),
    ...relevesParProjet(require("./sessions").REGISTRE, /^[\w-]{1,100}\.json$/),
    ...relevesParProjet(require("./relais").baseNotes(), /^clear\.json$/),
    ...anciensDe(require("./documents").dossier(), /^[0-9a-f]{16}\.json(\.\d+\.tmp)?$/),
  ]],
  ["captures et profils du navigateur", () => [
    ...anciensDe(require("../skills/ui/scripts/ecran").dossierSansPrefixe(), /\.png$/),
    ...anciensDe(os.tmpdir(), /^pulse-navigateur-[A-Za-z0-9]{6}$/),
  ]],
  ["corbeille de plus de 7 jours", (racine) => lots(racine).filter((l) => Date.now() - l.date > CORBEILLE_MS).map((l) => ({ chemin: l.dossier, valable: () => true }))],
  ["sorties de contrôles interrompus", () => anciensDe(os.tmpdir(), /^pulse-(preuve|fin)-\d+-\d+\.txt$/)],
];

/** Le groupe sûr : [{ libelle, restes }], conditions vérifiées. */
function groupeSur(racine, sources = SOURCES) {
  return sources.map(([libelle, lister]) => ({ libelle, restes: lister(racine).filter((r) => stat(r.chemin) && aMoi(stat(r.chemin)) && r.valable()) })).filter((g) => g.restes.length);
}

// ---------------------------------------------------------------- Le groupe à confirmer

/** Le nombre d'autres fichiers du projet (suivis ou nouveaux, hors ignorés) qui citent ce fichier : par son nom, ou sans son extension pour un import. */
function citePar(racine, fichier) {
  const nom = path.posix.basename(fichier);
  const court = nom.replace(/\.[cm]?[jt]sx?$/, "");
  const motifs = ["-e", nom];
  if (court !== nom) for (const guillemet of ['"', "'"]) motifs.push("-e", `/${court}${guillemet}`);
  return (git(racine, "grep", "--untracked", "-l", "-I", "-F", "-z", ...motifs) || "").split("\0").filter((f) => f && f !== fichier).length;
}

/** L'empreinte du contenu d'un fichier (d'un lien : sa cible écrite), ou "" s'il est illisible. */
function empreinte(chemin) {
  try {
    const contenu = fs.lstatSync(chemin).isSymbolicLink() ? fs.readlinkSync(chemin) : fs.readFileSync(chemin);
    return crypto.createHash("sha256").update(contenu).digest("hex");
  } catch {
    return "";
  }
}

/** Les fichiers apparus depuis le relevé et absents du plan : [{ fichier, ecritPar }]. */
function aConfirmer(racine) {
  const releve = lireReleve(racine);
  if (!releve) return [];
  const { trouverUs, lireTachesDetaillees, fichiersDeTache, HORS_ECART, horsFichier } = require("./verifier-plan");
  const { designeEnv } = require("./chemins-sensibles");
  const plan = trouverUs(racine, releve.us);
  const prevus = plan ? lireTachesDetaillees(fs.readFileSync(plan.plan, "utf8")).flatMap((t) => Object.values(fichiersDeTache(t.details.fichiers)).flat()).map((f) => f.replace(/^\.\//, "")) : [];
  const prevu = (f) => prevus.some((p) => (p.endsWith("/") ? f.startsWith(p) : f === p));
  const avant = new Set(releve.avant);
  const refus = releve.refus || {};
  const ecrits = require("./tour").fichiersEcrits(racine);
  return nonSuivis(racine)
    .filter((f) => !avant.has(f) && !prevu(f) && !HORS_ECART.test(f) && !f.startsWith(".pulse/") && !designeEnv(f, racine) && !CLE.test(f) && !horsFichier(path.join(racine, f)))
    .filter((f) => !refus[f] || refus[f] !== empreinte(path.join(racine, f)))
    .map((fichier) => ({ fichier, ecritPar: ecrits.has(fichier) ? "claude" : "inconnu" }));
}

// ---------------------------------------------------------------- Effacer et présenter

const taille = (octets) => (octets >= 1e6 ? `${(octets / 1e6).toFixed(1).replace(".", ",")} Mo` : `${Math.ceil(octets / 1e3)} Ko`);
const compte = (n) => `${n} fichier${n > 1 ? "s" : ""}`;

/** Efface les restes encore valables. → { fichiers, octets, gardes: [{ chemin, raison }] } */
function effacer(groupes) {
  const bilan = { fichiers: 0, octets: 0, gardes: [] };
  const aVider = new Set();
  for (const { restes } of groupes) {
    for (const r of restes) {
      if (!r.valable()) continue;
      const m = mesurer(r.chemin);
      const vieux = r.vider && stat(r.vider) && Date.now() - stat(r.vider).mtimeMs > DELAI_MS;
      try {
        fs.rmSync(r.chemin, { recursive: true, force: true, maxRetries: 2, retryDelay: 100 });
      } catch {
        const reste = mesurer(r.chemin);
        m.fichiers -= reste.fichiers;
        m.octets -= reste.octets;
        bilan.gardes.push({ chemin: r.chemin, raison: "ouvert dans un autre programme, ou protégé" });
      }
      bilan.fichiers += m.fichiers;
      bilan.octets += m.octets;
      if (vieux) aVider.add(r.vider);
    }
  }
  for (const d of aVider) {
    try {
      fs.rmdirSync(d); // seulement s'il est vide
    } catch {
      // encore utilisé
    }
  }
  return bilan;
}

// ---------------------------------------------------------------- La corbeille

/** Les chemins demandés, depuis la racine, et ceux qui ne sont pas proposés en ce moment (hors du projet, suivis, prévus…). */
function demandes(racine, fichiers) {
  const proposes = new Set(aConfirmer(racine).map((p) => p.fichier));
  const voulus = [...new Set(fichiers.map((f) => posix(path.relative(racine, path.resolve(racine, f)))))];
  return { voulus, refuses: voulus.filter((f) => !proposes.has(f)) };
}

/** Déplace un fichier sans écraser ; d'un disque à l'autre, le copie puis retire l'original. */
function deplacer(de, vers) {
  if (stat(vers)) throw new Error("un fichier est déjà à cette place");
  fs.mkdirSync(path.dirname(vers), { recursive: true });
  try {
    fs.renameSync(de, vers);
  } catch (e) {
    if (e.code !== "EXDEV" || !fs.lstatSync(de).isFile()) throw e;
    fs.copyFileSync(de, vers, fs.constants.COPYFILE_EXCL);
    fs.unlinkSync(de);
  }
}

const lireManifeste = (lot) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(lot.dossier, "manifeste.json"), "utf8")).fichiers.filter((f) => stat(path.join(lot.dossier, f.range)));
  } catch {
    return [];
  }
};

/** Met des fichiers dans la corbeille. → { ecartes, gardes } ; le manifeste s'écrit d'abord : un arrêt en route ne perd rien. */
function ecarter(racine, fichiers) {
  const commun = path.resolve(racine, git(racine, "rev-parse", "--git-common-dir").trim());
  const dossier = path.join(commun, NOM_CORBEILLE, `${Date.now()}-${process.pid}`);
  fs.mkdirSync(dossier, { recursive: true });
  const entrees = fichiers.map((fichier, i) => ({ fichier, range: String(i) }));
  fs.writeFileSync(path.join(dossier, "manifeste.json"), `${JSON.stringify({ fichiers: entrees }, null, 2)}\n`);
  const bilan = { ecartes: [], gardes: [] };
  for (const e of entrees) {
    try {
      deplacer(path.join(racine, e.fichier), path.join(dossier, e.range));
      bilan.ecartes.push(e.fichier);
    } catch {
      bilan.gardes.push({ chemin: path.join(racine, e.fichier), raison: "ouvert dans un autre programme, ou protégé" });
    }
  }
  if (!bilan.ecartes.length) fs.rmSync(dossier, { recursive: true, force: true });
  return bilan;
}

/** Retient que la personne garde ces fichiers, avec leur contenu actuel ; oublie les refus de fichiers disparus. */
function garder(racine, fichiers) {
  const releve = lireReleve(racine);
  if (!releve) return;
  const refus = Object.fromEntries(Object.entries(releve.refus || {}).filter(([f]) => stat(path.join(racine, f))));
  for (const f of fichiers) refus[f] = empreinte(path.join(racine, f));
  ecrireReleve(racine, { ...releve, refus });
}

/** Remet la dernière version écartée à sa place, et la retient comme gardée. → "" ou la raison du refus. */
function recuperer(racine, fichier) {
  for (const lot of lots(racine).reverse()) {
    const entree = lireManifeste(lot).find((e) => e.fichier === fichier);
    if (!entree) continue;
    if (stat(path.join(racine, fichier))) return "un fichier est déjà à cette place : renommez-le d'abord";
    try {
      deplacer(path.join(lot.dossier, entree.range), path.join(racine, fichier));
    } catch (e) {
      return `impossible de le remettre (${e.code || e.message})`;
    }
    if (!lireManifeste(lot).length) fs.rmSync(lot.dossier, { recursive: true, force: true });
    garder(racine, [fichier]);
    return "";
  }
  return "absent de la corbeille";
}

/** Les actions sur des fichiers nommés. → { lignes, code } */
function actionSurFichiers(action, fichiers, racine) {
  if (action === "recuperer") {
    const [f] = demandes(racine, fichiers).voulus;
    const raison = recuperer(racine, f);
    return raison ? { lignes: [`refus: ${f} – ${raison}`], code: 2 } : { lignes: [`recupere: ${f}`], code: 0 };
  }
  const { voulus, refuses } = demandes(racine, fichiers);
  if (refuses.length) return { lignes: refuses.map((f) => `refus: ${f} – absent de la liste a-confirmer (pulse-aidd menage)`), code: 2 };
  if (action === "garder") {
    garder(racine, voulus);
    return { lignes: voulus.map((f) => `retenu: ${f}`), code: 0 };
  }
  const { ecartes, gardes } = ecarter(racine, voulus);
  return { lignes: [...ecartes.map((f) => `ecarte: ${f}`), ...(ecartes.length ? ["reprendre: pulse-aidd menage recuperer <fichier>, pendant 7 jours"] : []), ...gardes.map((g) => `garde: ${posix(path.relative(racine, g.chemin))} – ${g.raison}`)], code: 0 };
}

function listerCorbeille(racine) {
  const contenu = lots(racine).flatMap((l) => lireManifeste(l).map((e) => ({ ...e, date: l.date, octets: mesurer(path.join(l.dossier, e.range)).octets })));
  if (!contenu.length) return ["corbeille: vide"];
  return [`corbeille: ${compte(contenu.length)}`, ...contenu.map((e) => `dans-corbeille: ${e.fichier} le=${new Date(e.date).toISOString().slice(0, 10)} · ${taille(e.octets)}`)];
}

const USAGE = "Usage : pulse-aidd menage [--appliquer | ecarter <fichiers…> | garder <fichiers…> | corbeille | recuperer <fichier>]\n";
const AIDE = `${USAGE}
  (rien)       liste, sans rien changer : fichiers de Pulse à effacer (sur:) et fichiers à confirmer (a-confirmer:)
  --appliquer  efface les seuls fichiers de travail de Pulse (lignes sur:) ; les fichiers a-confirmer restent intacts
  ecarter      met de côté des fichiers a-confirmer, récupérables 7 jours (recuperer)
  garder       laisse des fichiers a-confirmer en place, sans les reproposer tant qu'ils ne changent pas
  corbeille    liste ce qui est mis de côté
`;

function principal(args, racine) {
  const [action, ...fichiers] = args;
  if (args.length === 1 && ["--help", "-h", "aide"].includes(action)) {
    process.stdout.write(AIDE);
    return 0;
  }
  const nomme = { ecarter: fichiers.length > 0, garder: fichiers.length > 0, recuperer: fichiers.length === 1 }[action];
  if (nomme && !fichiers.some((f) => !f || f.startsWith("-"))) {
    const { lignes, code } = actionSurFichiers(action, fichiers, racine);
    process.stdout.write(`${lignes.join("\n")}\n`);
    return code;
  }
  if (args.length > 1 || (args.length === 1 && !["--appliquer", "corbeille"].includes(action))) {
    process.stderr.write(USAGE);
    return 1;
  }
  if (action === "corbeille") {
    process.stdout.write(`${listerCorbeille(racine).join("\n")}\n`);
    return 0;
  }
  const lignes = [];
  const chemin = (c) => (posix(path.relative(racine, c)).startsWith("..") || path.isAbsolute(path.relative(racine, c)) ? posix(c) : posix(path.relative(racine, c)));
  const groupes = groupeSur(racine);
  let gardes = [];
  if (args[0] === "--appliquer") {
    const bilan = effacer(groupes);
    lignes.push(`efface: ${compte(bilan.fichiers)} · ${taille(bilan.octets)}`);
    gardes = bilan.gardes;
  } else {
    lignes.push(`releve: ${lireReleve(racine) ? "present" : "absent"}`);
    for (const g of groupes) {
      const m = g.restes.map((r) => mesurer(r.chemin)).reduce((a, b) => ({ fichiers: a.fichiers + b.fichiers, octets: a.octets + b.octets }), { fichiers: 0, octets: 0 });
      lignes.push(`sur: ${g.libelle} · ${compte(m.fichiers)} · ${taille(m.octets)}`);
    }
    const proposes = aConfirmer(racine);
    for (const p of proposes.slice(0, LIGNES_MAX)) lignes.push(`a-confirmer: ${p.fichier} ecrit-par=${p.ecritPar} cite-par=${citePar(racine, p.fichier)}`);
    if (proposes.length > LIGNES_MAX) lignes.push(`a-confirmer-autres: ${proposes.length - LIGNES_MAX}`);
    if (proposes.length) lignes.push("note: --appliquer laisse les fichiers a-confirmer intacts ; pour eux : ecarter ou garder, après la question");
  }
  for (const { us, chemin: c } of capturesUs(racine)) {
    const etat = etatUs(racine, us);
    if (etat === "sans-depot") gardes.push({ chemin: c, raison: "US terminée, sans dépôt distant : à confirmer avec la personne" });
    if (etat === "pas-envoyee") gardes.push({ chemin: c, raison: "US terminée, pas encore envoyée" });
  }
  for (const g of gardes) lignes.push(`garde: ${chemin(g.chemin)} – ${g.raison}`);
  process.stdout.write(`${lignes.join("\n")}\n`);
  return 0;
}

module.exports = { noterDepart, noterFin, lireReleve, groupeSur, aConfirmer, effacer, ESSAIS };

if (require.main === module) {
  const cwd = process.cwd();
  // Le projet : le dossier courant quand il porte aidd_docs/, sinon la racine Git.
  const racine = fs.existsSync(path.join(cwd, "aidd_docs")) ? cwd : require("./tour").racineGit(cwd) || cwd;
  process.exitCode = principal(process.argv.slice(2), racine);
}
