#!/usr/bin/env node
// Pulse – le ménage des fichiers laissés par une réalisation (`pulse-aidd menage`).
//
//   pulse-aidd menage               liste, sans rien écrire ni effacer
//   pulse-aidd menage --appliquer   efface le groupe « sur », et lui seul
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
// fichiers non suivis déjà là. Une reprise de la même US garde le premier relevé, jusqu'à `realisation fin`.
//
// Sortie : lignes « clé: valeur ».
//   releve: present|absent                          absent : rien à proposer dans a-confirmer
//   sur: <quoi> · <n> fichiers · <taille>           une ligne par source
//   a-confirmer: <chemin> ecrit-par=<claude|inconnu> cite-par=<n>
//   garde: <chemin> – <raison>
//   efface: <n> fichiers · <taille>                 avec --appliquer
// Codes : 0 fait, 1 usage. Un fichier qui résiste (ouvert ailleurs) est gardé, avec sa raison ; le reste continue.
// Chaque condition est revérifiée juste avant l'effacement. Un lien ou une jonction s'efface sans être suivi.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const DELAI_MS = 24 * 3600 * 1000;
const LIGNES_MAX = 20;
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

/** `realisation debut` : note les fichiers déjà là. La même US, pas encore finie, garde son premier relevé. */
function noterDepart(racine, us) {
  const precedent = lireReleve(racine);
  if (precedent && precedent.us === us && !precedent.fini) return;
  ecrireReleve(racine, { ...precedent, us, debut: new Date().toISOString(), fini: false, avant: nonSuivis(racine) });
}

/** `realisation fin` : le relevé reste lisible ; la prochaine réalisation en prendra un neuf. */
function noterFin(racine) {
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
  if (!taches.length || taches.some((t) => t.statut !== "terminee")) return "en-cours";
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
  ["sorties de contrôles interrompus", () => anciensDe(os.tmpdir(), /^pulse-(preuve|fin)-\d+-\d+\.txt$/)],
];

/** Le groupe sûr : [{ libelle, restes }], conditions vérifiées. */
function groupeSur(racine) {
  return SOURCES.map(([libelle, lister]) => ({ libelle, restes: lister(racine).filter((r) => stat(r.chemin) && aMoi(stat(r.chemin)) && r.valable()) })).filter((g) => g.restes.length);
}

// ---------------------------------------------------------------- Le groupe à confirmer

/** Le nombre de fichiers suivis qui citent ce fichier : par son nom, ou sans son extension pour un import. */
function citePar(racine, fichier) {
  const nom = path.posix.basename(fichier);
  const court = nom.replace(/\.[cm]?[jt]sx?$/, "");
  const motifs = ["-e", nom];
  if (court !== nom) for (const guillemet of ['"', "'"]) motifs.push("-e", `/${court}${guillemet}`);
  return (git(racine, "grep", "-l", "-I", "-F", "-z", ...motifs) || "").split("\0").filter(Boolean).length;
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
  const ecrits = require("./tour").fichiersEcrits(racine);
  return nonSuivis(racine)
    .filter((f) => !avant.has(f) && !prevu(f) && !HORS_ECART.test(f) && !f.startsWith(".pulse/") && !designeEnv(f, racine) && !horsFichier(path.join(racine, f)))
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

function principal(args, racine) {
  if (args.length > 1 || (args.length === 1 && args[0] !== "--appliquer")) {
    process.stderr.write("Usage : pulse-aidd menage [--appliquer]\n");
    return 1;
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
