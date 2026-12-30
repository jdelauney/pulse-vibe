#!/usr/bin/env node
// Pulse – la preuve des tests et contrôles (`pulse-aidd preuve`), produite par le verifier ou le test-runner et relue
// par les autres (relecture, commit, mise en ligne) : un lancement réel, valable pour un contenu précis des fichiers.
//
//   lancer [--portee suite | --portee us <US-XXX> | --portee tache [<fichiers de test…>]] [--construire] [--delai <secondes>]
//     --portee us : les tests de l'US en cours seulement (scripts/tests-us.js) ; toute la suite quand cette US est la dernière
//     à finaliser, ou quand l'outil de test ne prend pas de fichiers en arguments (la réponse le dit).
//     lance, lus dans « Commandes du projet » de docs/technical.md (lignesCommandes d'autorisations.js) : les
//     « Contrôles automatiques » (sauf ceux qui réécrivent les fichiers, motif REECRIT de fin-de-tour.js), « Tester »
//     (libellé exact : jamais « Tester de bout en bout » ; toute la suite, ou les fichiers donnés) et « Construire »
//     avec --construire. Une commande hors des autorisations du projet (raisonRefus d'autorisations.js) n'est pas
//     lancée : la preuve est ❌, avec la raison. Une cellule sans accents graves est la commande elle-même (celluleNue
//     d'autorisations.js : « — » vaut « aucune », plusieurs commandes dans la cellule sont refusées). « Tester » à
//     « aucune » : pas de suite, choix du projet (la preuve le dit) ; ligne « Tester » absente ou vide : ❌ ; une suite
//     qui ne lance aucun test (0 test, ou outil arrêté faute de test) : ❌, sauf quand le projet n'a encore aucun
//     fichier de test (« aucun test écrit pour l'instant », non bloquant). --portee tache sans fichier (tâche sans test) : contrôles, et construction demandée,
//     seuls. Fichiers de test écrits avec « \ » : lus avec « / ». La preuve est réécrite après chaque commande : un
//     lancement arrêté en route (délai de l'outil qui le lance) laisse « lancement interrompu », avec la relance ;
//     tant qu'il tourne (en arrière-plan), « en cours », sans relance. La
//     ligne donne la durée des tests. Code 0 si tout passe, 1 sinon, 2 si un fichier de test ou le délai est refusé (rien n'est lancé).
//     Délai de chaque commande, en secondes (entier de 1 à 14400) : --delai, sinon la variable PULSE_PREUVE_DELAI_S, sinon
//     600. La preuve garde le délai appliqué, et la relance proposée reprend --delai s'il a été donné.
//   construire [--delai <secondes>]
//     ajoute la construction à la preuve à jour et verte, sans relancer contrôles ni tests. Code 0 si elle passe,
//     1 sinon, 2 sans preuve à jour et verte ou délai refusé (rien n'est lancé). L'empreinte reste celle de la preuve : un fichier
//     compté écrit par la construction est signalé, et la preuve devient périmée. Pendant la construction, etat répond « en cours » ; arrêtée en
//     route, elle laisse la preuve d'avant, et etat dit « construction interrompue ».
//   etat [--exiger suite | --exiger us <US-XXX>] [--exiger construction]
//     --exiger us : une preuve de portée us pour cette US, ou de toute la suite ; toute la suite quand elle est due.
//     à jour et verte : la ligne de la preuve, code 0 ; à jour et rouge (❌, avec ses lignes d'échec), « périmée
//     (fichiers modifiés depuis : …) », « aucune » ou « portée insuffisante » : code 1. --exiger suite est satisfaite
//     quand « Tester » vaut « aucune » (choix du projet) ; les contrôles, et la construction si elle est exigée, comptent.
//     Chaque réponse dit la suite à donner : « relancez : … » (périmée, aucune, portée insuffisante : même portée que
//     l'ancienne preuve, construction gardée ; portée tâche : « <fichiers de test de la tâche> »), « ajoutez-la :
//     pulse-aidd preuve construire », ou, pour une preuve rouge à jour, « échecs à corriger », avec la relance à faire
//     une fois réparée une cause hors des fichiers (service, variable, outil, délai). Chaque lancement cité rappelle le
//     délai à donner à l'outil Bash (timeout 600000), ou, pour un délai de plus de 600 s, de lancer en arrière-plan.
//
//   criteres <US-XXX> [--tache Tn] · capture <fichiers…>
//     la preuve critère par critère, et la date des captures gardées : scripts/preuve-criteres.js.
//
// Empreinte, prise après le lancement (un fichier écrit par les tests ne la rend pas périmée aussitôt ; il est
// signalé) : le contenu des fichiers suivis et non suivis non ignorés, hors docs/ et aidd_docs/ mais avec
// docs/technical.md (ses commandes), par les blobs de `git ls-files -s` et `git hash-object` des fichiers modifiés et
// non suivis. Un commit, un rapport ou une ligne de journal ne la changent pas. Fichier : `git rev-parse --git-path
// pulse-preuve.json` (propre à chaque dossier de travail, worktree compris ; jamais dans un commit) : date, empreinte,
// fichiers, portée, et pour chaque commande son code de sortie, sa durée (ms) et, en échec, ses 30 dernières lignes.
//
// Rapport de chaque test : la commande « Tester » reçoit la variable PULSE_RAPPORT_TESTS, chemin d'un fichier JSON au
// format de Jest (écrit aussi par Vitest : le pack Next le demande dans vitest.config.ts). Quand chaque commande de
// test l'a écrit, la preuve garde, par étiquette de scénario (US-XXX-n) lue dans le nom complet du test (describe
// compris), les tests réussis, en échec et ignorés : `pulse-aidd preuve criteres` s'y fie plutôt qu'à la lecture des
// fichiers de test. Le fichier (`git rev-parse --git-path pulse-tests.json`) est effacé avant et après chaque commande.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { Worker } = require("worker_threads");
const { commandesDe, REECRIT, DEPASSE } = require("./fin-de-tour");
const { lignesCommandes, celluleNue, raisonRefus } = require("./autorisations");
const { normaliserUs } = require("./constats");
const { testsDeUs, suiteDue, suiteSeule, CONTROLE_DU_CODE } = require("./tests-us");

const VERSION = 4; // 4 : lancement interrompu, aucun test écrit, durée des tests
const LANCEUR = path.join(__dirname, "fin-de-tour.js");
const DELAI_S = 600; // par commande, sans réglage
const DELAI_MAX_S = 14400;
const VARIABLE_DELAI = "PULSE_PREUVE_DELAI_S";
const OUTIL_BASH_MAX_S = 600; // l'outil Bash coupe à 10 minutes une commande au premier plan
const LIGNES_ECHEC = 30;
const CITES_MAX = 10;
const HORS = /^(docs|aidd_docs)\//;
const COMMANDES = "docs/technical.md"; // compté malgré HORS : ses commandes font la preuve
const FICHIER_TEST_SUR = /^[\w@%+=,./][\w@%+=,./-]*$/;
const FICHIER_CITABLE = /^[\w@+=,./()[\] -]+$/; // portée us : noms relevés dans Git, sûrs entre guillemets
// Un fichier de test du projet : *.test.*, *.spec.*, *_test.*, *-test.*, *_spec.*, test_*.py, ou rangé dans un dossier test/, tests/, spec/ ou __tests__/ (src/test/ des projets Java et Kotlin compris).
const FICHIER_DE_TEST = /(^|\/)(tests?|spec|__tests__)\/|\.(test|spec)\.[^/]+$|[_-](test|spec)\.[^/]+$|(^|\/)test_[^/]*\.py$/;
// Ce qu'écrit un outil de test qui s'arrête en échec faute de test (Vitest, Jest, pytest).
const AUCUN_TEST_TROUVE = /no test files found|no tests found|no tests ran|collected 0 items/i;
const VARIABLE_RAPPORT = "PULSE_RAPPORT_TESTS";
const ETIQUETTE = /US-\d{3,}-\d+(?!\d)/g;
const FAMILLES = [
  { famille: "controles", libelle: /^contr[ôo]les automatiques\b/i },
  { famille: "tests", libelle: /^tester$/i },
  { famille: "construction", libelle: /^construire\b/i },
];
const ABSENTE = {
  tests: "suite : aucune (choix du projet, docs/technical.md)",
  construction: "aucune construction (ligne « Construire » sans commande dans docs/technical.md)",
};
const USAGE =
  "Usage : pulse-aidd preuve lancer [--portee suite | --portee us <US-XXX> | --portee tache [<fichiers de test…>]] [--construire] [--delai <secondes>]\n" +
  "        pulse-aidd preuve construire [--delai <secondes>]\n" +
  "        pulse-aidd preuve etat [--exiger suite | --exiger us <US-XXX>] [--exiger construction]\n" +
  "        pulse-aidd preuve criteres <US-XXX> [--tache Tn]\n" +
  "        pulse-aidd preuve capture <fichiers…>\n" +
  `Délai de chaque commande : --delai, sinon la variable ${VARIABLE_DELAI}, sinon ${DELAI_S} s (entier de 1 à ${DELAI_MAX_S}).`;

/** Un délai écrit en secondes : le nombre, ou null s'il est refusé. */
const lireDelai = (texte) => (/^[1-9]\d*$/.test(texte) && Number(texte) <= DELAI_MAX_S ? Number(texte) : null);

/** Le délai à appliquer : { delai, delaiOption } (delaiOption : null sans --delai), ou { refus }. */
function delaiApplique(option) {
  const refus = (source, valeur) => ({ refus: `délai refusé : ${source} « ${valeur} » (donnez un nombre entier de secondes, de 1 à ${DELAI_MAX_S})` });
  if (option !== null) {
    const delai = lireDelai(option);
    return delai ? { delai, delaiOption: delai } : refus("--delai", option);
  }
  const variable = process.env[VARIABLE_DELAI];
  if (!variable) return { delai: DELAI_S, delaiOption: null };
  const delai = lireDelai(variable);
  return delai ? { delai, delaiOption: null } : refus(VARIABLE_DELAI, variable);
}

/** « --delai <n> » à reprendre dans une relance, s'il a été donné. */
const optionDelai = (delaiOption) => (delaiOption ? ` --delai ${delaiOption}` : "");

/** Comment lancer la relance avec l'outil Bash (une preuve groupée dépasse vite ses 2 minutes par défaut). */
const conseilBash = (delaiOption) =>
  (delaiOption || delaiApplique(null).delai || DELAI_S) > OUTIL_BASH_MAX_S ? "(outil Bash : lancer en arrière-plan (run_in_background))" : "(outil Bash : timeout 600000)";

/** La fin d'une relance : le délai donné, puis le conseil pour l'outil Bash. */
const finRelance = (preuve) => `${optionDelai(preuve && preuve.delaiOption)} ${conseilBash(preuve && preuve.delaiOption)}`;

function git(racine, args, input) {
  const r = spawnSync("git", args, { cwd: racine, encoding: "utf8", input, maxBuffer: 512 * 1024 * 1024, windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(`git ${args[0]} : ${(r.stderr || "").trim() || "échec"}`);
  return r.stdout;
}

function racineGit(cwd) {
  const r = spawnSync("git", ["rev-parse", "--show-toplevel"], { cwd, encoding: "utf8", windowsHide: true });
  return r.status === 0 && r.stdout.trim() ? r.stdout.trim() : null;
}

const fichierPreuve = (racine) => path.resolve(racine, git(racine, ["rev-parse", "--git-path", "pulse-preuve.json"]).trim());
const fichierRapport = (racine) => path.resolve(racine, git(racine, ["rev-parse", "--git-path", "pulse-tests.json"]).trim());
const effacer = (f) => {
  try {
    fs.rmSync(f, { force: true });
  } catch {
    // déjà parti
  }
};

/** Le rapport JSON d'un lancement (format de Jest et Vitest), effacé après lecture : { "US-003-1": { reussis, echoues, ignores } }, ou null. */
function lireRapport(fichier) {
  let json = null;
  try {
    json = JSON.parse(fs.readFileSync(fichier, "utf8"));
  } catch {
    // aucun rapport écrit
  }
  effacer(fichier);
  if (!json || !Array.isArray(json.testResults)) return null;
  const parEtiquette = {};
  for (const fichierTest of json.testResults) {
    for (const t of fichierTest.assertionResults || []) {
      const issue = t.status === "passed" ? "reussis" : t.status === "failed" ? "echoues" : "ignores";
      for (const id of new Set(String(t.fullName || t.title || "").match(ETIQUETTE) || [])) {
        parEtiquette[id] = parEtiquette[id] || { reussis: 0, echoues: 0, ignores: 0 };
        parEtiquette[id][issue]++;
      }
    }
  }
  return parEtiquette;
}

/** Les rapports de toutes les commandes de test réunis, ou null si l'une n'en a pas écrit. */
function reunirRapports(rapports) {
  if (!rapports.length || rapports.some((r) => !r)) return null;
  const tout = {};
  for (const r of rapports) {
    for (const [id, e] of Object.entries(r)) {
      tout[id] = tout[id] || { reussis: 0, echoues: 0, ignores: 0 };
      for (const k of Object.keys(e)) tout[id][k] += e[k];
    }
  }
  return tout;
}
const liste = (sortie) => sortie.split("\0").filter(Boolean);

/**
 * Vrai pour un fichier non suivi que pose le bac à sable de Claude Code (Linux, WSL2) à la place d'un fichier protégé
 * absent (.bashrc, .claude/agents…) : un périphérique vu de l'intérieur ; de l'extérieur, rien, ou un fichier vide en
 * lecture seule. La preuve se lance dedans et le garde-fou du commit la relit dehors : aucun ne compte.
 */
const poseParBacASable = (st) => !(st.isFile() || st.isSymbolicLink() || st.isDirectory()) || (st.isFile() && st.size === 0 && (st.mode & 0o222) === 0);

/** Le contenu de chaque fichier compté dans l'empreinte : { chemin: blob | "supprimé" | "modifié" }, trié. */
function etatFichiers(racine) {
  const fichiers = new Map();
  for (const entree of liste(git(racine, ["ls-files", "-s", "-z"]))) {
    const tab = entree.indexOf("\t");
    const f = entree.slice(tab + 1);
    if (!HORS.test(f)) fichiers.set(f, entree.slice(0, tab).split(" ")[1]);
  }
  const aHacher = [];
  const nonSuivis = new Set(liste(git(racine, ["ls-files", "-o", "--exclude-standard", "-z"])));
  const modifies = [...liste(git(racine, ["diff", "--name-only", "-z"])), ...nonSuivis];
  for (const f of [...modifies.filter((x) => !HORS.test(x)), COMMANDES]) {
    let st;
    try {
      st = fs.lstatSync(path.join(racine, f));
    } catch {
      fichiers.set(f, "supprimé");
      continue;
    }
    if (nonSuivis.has(f) && poseParBacASable(st)) continue;
    if (st.isFile()) aHacher.push(f);
    else fichiers.set(f, "modifié"); // sous-module ou lien : compté comme changé
  }
  if (aHacher.length) {
    const blobs = git(racine, ["hash-object", "--stdin-paths"], aHacher.join("\n") + "\n").split(/\r?\n/).filter(Boolean);
    aHacher.forEach((f, i) => fichiers.set(f, blobs[i] || "modifié"));
  }
  return Object.fromEntries([...fichiers].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Les fichiers de test du projet, suivis ou non suivis non ignorés. */
const fichiersDeTest = (racine) => liste(git(racine, ["ls-files", "-c", "-o", "--exclude-standard", "-z"])).filter((f) => FICHIER_DE_TEST.test(f));

const empreinte = (fichiers) => crypto.createHash("sha256").update(JSON.stringify(fichiers)).digest("hex");

/** Les fichiers dont le contenu diffère entre deux relevés (modifiés, ajoutés, retirés). */
function differences(avant, apres) {
  const noms = new Set([...Object.keys(avant), ...Object.keys(apres)]);
  return [...noms].filter((f) => avant[f] !== apres[f]).sort();
}

const citer = (fichiers) =>
  fichiers.slice(0, CITES_MAX).join(", ") + (fichiers.length > CITES_MAX ? ` et ${fichiers.length - CITES_MAX} autres` : "");

/**
 * Les commandes de chaque famille dans « Commandes du projet » (sans celles qui réécrivent) : { controles, tests,
 * construction, aucune: Set des familles à « aucune », refus: Map commande → raison } ou null. Cellule sans accents
 * graves : la cellule est la commande (refusée quand elle en contient plusieurs).
 */
function commandesParFamille(racine) {
  const lignes = lignesCommandes(racine);
  if (!lignes) return null;
  const resultat = { controles: [], tests: [], construction: [], aucune: new Set(), refus: new Map() };
  for (const { libelle, cellule } of lignes) {
    const famille = FAMILLES.find((x) => x.libelle.test(libelle));
    if (!famille || resultat[famille.famille].length || resultat.aucune.has(famille.famille)) continue;
    const nue = celluleNue(cellule);
    if (nue && nue.aucune) resultat.aucune.add(famille.famille);
    else if (nue && nue.refus) {
      resultat[famille.famille] = [nue.commande];
      resultat.refus.set(nue.commande, nue.refus);
    } else resultat[famille.famille] = (nue ? (nue.commande ? [nue.commande] : []) : commandesDe(cellule)).filter((c) => !REECRIT.test(c));
  }
  return resultat;
}

/** Les fichiers de test ajoutés à une commande de test (`npm test -- <fichiers>`). */
const avecFichiers = (commande, fichiers) => {
  const noms = fichiers.map((f) => (FICHIER_TEST_SUR.test(f) ? f : `"${f}"`)).join(" "); // « app/(site)/[id]/… » : FICHIER_CITABLE
  return /^npm\s/.test(commande) ? `${commande} -- ${noms}` : `${commande} ${noms}`;
};

const sansCouleurs = (texte) => texte.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");

/** Le nombre de tests passés et lancés lu dans la sortie (node --test, Vitest, Jest, pytest), ou null. */
function compteTests(texte) {
  const t = sansCouleurs(texte);
  const dernier = (motif) => [...t.matchAll(motif)].pop();
  const total = dernier(/^\s*(?:#|ℹ)\s*tests\s+(\d+)\s*$/gm);
  const passes = dernier(/^\s*(?:#|ℹ)\s*pass\s+(\d+)\s*$/gm);
  if (total && passes) return { passes: Number(passes[1]), total: Number(total[1]) };
  const vitest = dernier(/^\s*Tests\s+(.*)\((\d+)\)\s*$/gm);
  if (vitest) return { passes: Number((/(\d+) passed/.exec(vitest[1]) || [0, 0])[1]), total: Number(vitest[2]) };
  const jest = dernier(/^Tests:\s+(.*?)(\d+) total\s*$/gm);
  if (jest) return { passes: Number((/(\d+) passed/.exec(jest[1]) || [0, 0])[1]), total: Number(jest[2]) };
  const pytest = dernier(/^=+ (.*\d+ (?:passed|failed).*) in [\d.]+s.* =+\s*$/gm);
  if (pytest) {
    const nombre = (mot) => Number((new RegExp(`(\\d+) ${mot}`).exec(pytest[1]) || [0, 0])[1]);
    return { passes: nombre("passed"), total: nombre("passed") + nombre("failed") + nombre("errors?") };
  }
  return null;
}

/** Lance une commande par le lanceur de fin-de-tour.js (arrêt de tout ce qu'elle a lancé au délai), sortie dans un fichier. */
function executer(racine, commande, delai, variables = null) {
  const sortie = path.join(os.tmpdir(), `pulse-preuve-${process.pid}-${Date.now()}.txt`);
  const fd = fs.openSync(sortie, "w");
  const debut = Date.now();
  let r;
  try {
    r = spawnSync(process.execPath, [LANCEUR, "--lancer", commande, String(delai * 1000)], {
      cwd: racine,
      timeout: (delai + 10) * 1000,
      stdio: ["ignore", fd, fd],
      windowsHide: true,
      ...(variables ? { env: { ...process.env, ...variables } } : {}),
    });
  } finally {
    fs.closeSync(fd);
  }
  const duree = Date.now() - debut;
  let texte = "";
  try {
    texte = fs.readFileSync(sortie, "utf8");
    fs.unlinkSync(sortie);
  } catch {
    // sortie illisible
  }
  const code = r.error || r.status === null ? 1 : r.status;
  return { commande, code, duree, depasse: code === DEPASSE, texte };
}

function age(date) {
  const minutes = Math.floor((Date.now() - Date.parse(date)) / 60000);
  if (!(minutes >= 1)) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 48 * 60) return `il y a ${Math.floor(minutes / 60)} h`;
  return `il y a ${Math.floor(minutes / 1440)} jours`;
}

function duree(ms) {
  const secondes = Math.round(ms / 1000);
  if (secondes < 60) return `${secondes} s`;
  return `${Math.floor(secondes / 60)} min${secondes % 60 ? ` ${secondes % 60} s` : ""}`;
}

/** Aucun test trouvé alors que des fichiers de test existent (ou en portée tâche) : la commande « Tester » est à corriger. */
const aucunTest = (preuve) => Boolean(preuve.tests && preuve.tests.total === 0 && !preuve.aucunTestEcrit);

/** Vrai pour une commande « Tester » en échec faute de test, quand le projet n'a encore écrit aucun test. */
const sansTestEcrit = (preuve, c) => Boolean(preuve.aucunTestEcrit && c.famille === "tests" && !c.nonLance);

/** La commande qui relance la même preuve : même portée, mêmes fichiers de test, construction et --delai gardés. */
const memeLancement = (preuve) =>
  `pulse-aidd preuve lancer ${preuve.portee === "tache" ? ["--portee tache", ...preuve.fichiersTest].join(" ") : preuve.us ? `--portee us ${preuve.us}` : "--portee suite"}${preuve.construire ? " --construire" : ""}${optionDelai(preuve.delaiOption)}`;

/** Vrai quand une famille a une commande en échec ou non lancée (ou, pour les tests, aucun test trouvé ou ligne « Tester » absente). */
function enEchec(preuve, famille) {
  if (preuve.interrompu) return true;
  return preuve.resultats.some((c) => c.famille === famille && c.code !== 0 && !sansTestEcrit(preuve, c)) || (famille === "tests" && (aucunTest(preuve) || preuve.testerAbsente));
}

/** La ligne de la preuve, puis les lignes utiles de chaque échec et chaque commande non lancée, avec sa raison. */
function resume(preuve) {
  const faits = { ...preuve, interrompu: false }; // un lancement interrompu montre ce qui a déjà tourné
  const signe = (famille) => (enEchec(faits, famille) ? "❌" : "✅");
  const testsLances = preuve.resultats.filter((c) => c.famille === "tests" && typeof c.duree === "number");
  const avecControles = testsLances.some((c) => CONTROLE_DU_CODE.test(c.commande)); // sinon le compte paraît faux à qui a écrit 5 tests
  const portee = `(${{ suite: "suite", us: `${preuve.us}${avecControles ? " et tests de structure et de sécurité" : ""}` }[preuve.portee] || "tâche"}${testsLances.length ? `, ${duree(testsLances.reduce((t, c) => t + c.duree, 0))}` : ""})`;
  const morceaux = [preuve.resultats.some((c) => c.famille === "controles") ? `contrôles ${signe("controles")}` : "aucun contrôle"];
  if (preuve.interrompu) morceaux.push("lancement interrompu");
  else if (preuve.absentes.includes("tests")) morceaux.push(ABSENTE.tests);
  else if (preuve.testerAbsente) morceaux.push("tests ❌ (ligne « Tester » absente de docs/technical.md)");
  else if (preuve.sansFichierTest) morceaux.push(`tests : aucun fichier de test pour cette ${preuve.portee === "us" ? "US" : "tâche"}`);
  else if (preuve.aucunTestEcrit) morceaux.push("tests : aucun test écrit pour l'instant");
  else morceaux.push(`tests${preuve.tests ? ` ${preuve.tests.passes}/${preuve.tests.total}` : ""} ${signe("tests")} ${portee}${aucunTest(preuve) ? " (aucun test trouvé)" : ""}`);
  if (preuve.construire && !preuve.interrompu) morceaux.push(preuve.absentes.includes("construction") ? ABSENTE.construction : `construction ${signe("construction")}`);
  const lignes = [`preuve: ${preuve.ok ? "✅" : "❌"} à jour · ${morceaux.join(" · ")} · ${age(preuve.date)}`];
  for (const c of preuve.resultats.filter((x) => x.code !== 0 && !sansTestEcrit(preuve, x))) {
    if (c.nonLance) lignes.push("", `❌ contrôle non lancé : \`${c.commande}\` ${c.nonLance}`);
    else lignes.push("", `❌ \`${c.commande}\` (${c.depasse ? `délai de ${c.delai || DELAI_S} s dépassé` : `code ${c.code}, ${Math.round(c.duree / 1000)} s`}) :`, ...c.lignes);
  }
  if (preuve.testerAbsente) lignes.push("", "❌ ligne « Tester » absente de docs/technical.md : écrivez sa commande, ou « aucune » si le projet n'a pas de tests.");
  if (aucunTest(preuve))
    lignes.push("", `❌ la commande « Tester » de docs/technical.md ne lance aucun test${preuve.exemplesTest && preuve.exemplesTest.length ? `, alors que le projet a des fichiers de test (${citer(preuve.exemplesTest)})` : ""} : corrigez-la.`);
  if (preuve.interrompu)
    lignes.push("", `❌ lancement interrompu après ${preuve.resultats.length} commande(s) sur ${preuve.prevues} : l'outil qui le lançait s'est arrêté avant la fin ${conseilBash(preuve.delaiOption)}. Relancez : ${memeLancement(preuve)}.`);
  else if (!preuve.ok)
    lignes.push("", `Échecs à corriger. Cause hors des fichiers (service à démarrer, variable, outil, délai dépassé), une fois réparée : relancez : ${memeLancement(preuve)} ${conseilBash(preuve.delaiOption)}.`);
  return lignes.join("\n");
}

// Signe de vie d'un lancement : un fichier du dossier Git, touché toutes les 2 s. Un numéro de processus ne suffirait pas :
// dans le bac à sable de Linux et WSL2, une commande peut ne pas voir les processus d'une autre, ou en voir un autre du même numéro.
const BATTEMENT_MS = 2000;
const VIE_MAX_MS = 15000; // sans signe depuis 15 s : le lancement est arrêté
const fichierVie = (racine) => path.resolve(racine, git(racine, ["rev-parse", "--git-path", "pulse-preuve-vie"]).trim());

/** Donne le signe de vie jusqu'à la fin du processus, dans un fil à part : spawnSync bloque le fil principal. */
function donnerSigneDeVie(racine) {
  const fichier = fichierVie(racine);
  fs.writeFileSync(fichier, "");
  const code = `const fs = require("fs"); const { workerData: d } = require("worker_threads");
    setInterval(() => { try { const t = new Date(); fs.utimesSync(d.fichier, t, t); } catch {} }, d.ms);`;
  const fil = new Worker(code, { eval: true, workerData: { fichier, ms: BATTEMENT_MS } });
  fil.on("error", () => {}); // sans signe de vie, etat dit « interrompu » : le lancement continue
  fil.unref();
}

/** Le lancement inachevé noté dans la preuve, { prevues, resultats } : `lancer` (preuve partielle) ou `construire` ; sinon null. */
const inacheve = (preuve) => (preuve && (preuve.interrompu ? preuve : preuve.constructionInachevee)) || null;

/** Vrai quand ce lancement tourne encore. */
function enCours(racine, preuve) {
  if (!inacheve(preuve)) return false;
  try {
    return Date.now() - fs.statSync(fichierVie(racine)).mtimeMs < VIE_MAX_MS;
  } catch {
    return false;
  }
}

/** La réponse pendant un lancement : attendre, sans relancer. */
const ATTENDRE = "attendez sa fin, puis relisez-la : pulse-aidd preuve etat";
const texteEnCours = (preuve) => {
  const l = inacheve(preuve);
  return `en cours (${preuve.interrompu ? "" : "construction : "}${l.resultats.length} commande(s) finie(s) sur ${l.prevues}) : ${ATTENDRE}`;
};

/** Les commandes à lancer, dans l'ordre : [{ famille, commande }]. */
function aLancer(familles, retenues, options) {
  return retenues
    .filter((famille) => !(famille === "tests" && options.portee !== "suite" && !options.fichiers.length)) // tâche ou US sans test
    .flatMap((famille) => familles[famille].map((commande) => ({ famille, commande })));
}

/**
 * Lance les commandes des familles retenues (celles hors des autorisations : non lancées, avec la raison) ; apresChaque
 * reçoit les résultats après chaque commande (preuve partielle : un arrêt laisse « lancement interrompu »).
 */
function lancerFamilles(racine, familles, retenues, options, apresChaque = () => {}) {
  const resultats = [];
  const sortiesTests = [];
  const rapports = [];
  for (const { famille, commande: c } of aLancer(familles, retenues, options)) {
    const raison = familles.refus.get(c) || raisonRefus(c);
    if (raison) resultats.push({ famille, commande: c, code: null, nonLance: raison });
    else {
      const rapport = famille === "tests" ? fichierRapport(racine) : null;
      if (rapport) effacer(rapport);
      const r = executer(racine, famille === "tests" && options.portee !== "suite" ? avecFichiers(c, options.fichiers) : c, options.delai, rapport ? { [VARIABLE_RAPPORT]: rapport } : null);
      if (famille === "tests") {
        sortiesTests.push(r);
        rapports.push(lireRapport(rapport));
      }
      const resultat = { famille, commande: r.commande, code: r.code, duree: r.duree };
      if (r.depasse) Object.assign(resultat, { depasse: true, delai: options.delai });
      if (r.code !== 0) resultat.lignes = sansCouleurs(r.texte).replace(/\s+$/, "").split(/\r?\n/).slice(-LIGNES_ECHEC);
      resultats.push(resultat);
    }
    apresChaque(resultats);
  }
  return { resultats, sortiesTests, rapport: reunirRapports(rapports) };
}

/** La preuve enregistrée (null si absente, illisible ou d'une ancienne version). */
function lirePreuve(racine) {
  try {
    const preuve = JSON.parse(fs.readFileSync(fichierPreuve(racine), "utf8"));
    return preuve && preuve.version === VERSION && preuve.fichiers ? preuve : null;
  } catch {
    return null;
  }
}

function enregistrer(racine, preuve) {
  const cible = fichierPreuve(racine);
  const provisoire = `${cible}.${process.pid}.tmp`;
  fs.writeFileSync(provisoire, JSON.stringify(preuve) + "\n");
  fs.renameSync(provisoire, cible);
}

/** Écriture partielle : quelques essais rapprochés (Windows : fichier lu au même moment), puis la suite du lancement continue. */
function enregistrerSansArret(racine, preuve) {
  for (let essai = 0; essai < 4; essai++) {
    try {
      enregistrer(racine, preuve);
      return;
    } catch {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25);
    }
  }
}

/** Ajoute la construction à la preuve à jour, sans relancer contrôles ni tests. */
function construire(racine, { delai, delaiOption }) {
  const preuve = lirePreuve(racine);
  if (enCours(racine, preuve)) {
    console.log(`preuve: ${texteEnCours(preuve)} ; la construction n'a pas été lancée.`);
    return 2;
  }
  const avant = etatFichiers(racine);
  if (!preuve || empreinte(avant) !== preuve.empreinte) {
    console.log(`preuve: ${preuve ? "périmée" : "aucune"} : rien n'a été lancé ; lancez : pulse-aidd preuve lancer ${preuve && preuve.us ? `--portee us ${preuve.us}` : "--portee suite"} --construire${finRelance({ delaiOption: delaiOption || (preuve && preuve.delaiOption) })}`);
    return 2;
  }
  if (!preuve.ok) {
    console.log("preuve: ❌ à jour : échecs à corriger d'abord ; rien n'a été lancé (pulse-aidd preuve etat les montre)");
    return 2;
  }
  const familles = commandesParFamille(racine);
  if (!familles) {
    console.log("preuve: aucune commande (section « Commandes du projet » de docs/technical.md introuvable) ; rien n'a été lancé.");
    return 2;
  }
  delete preuve.constructionInachevee; // une construction précédente, arrêtée en route
  // Notée à côté de la preuve d'avant, qui reste valable si la construction s'arrête en route.
  const noter = (resultats) =>
    enregistrerSansArret(racine, { ...preuve, constructionInachevee: { prevues: familles.construction.length, resultats } });
  donnerSigneDeVie(racine);
  noter([]);
  const { resultats } = lancerFamilles(racine, familles, ["construction"], { portee: preuve.portee, delai }, noter);
  preuve.resultats = [...preuve.resultats.filter((c) => c.famille !== "construction"), ...resultats];
  preuve.construire = true;
  // La relance refait aussi contrôles et tests : elle garde le plus long des délais appliqués.
  if (delaiOption) preuve.delaiOption = Math.max(delaiOption, preuve.delai || DELAI_S);
  preuve.absentes = [...preuve.absentes.filter((f) => f !== "construction"), ...(familles.construction.length ? [] : ["construction"])];
  preuve.ok = !["controles", "tests", "construction"].some((f) => enEchec(preuve, f));
  enregistrer(racine, preuve); // empreinte gardée : un fichier compté modifié par la construction rend la preuve périmée
  console.log(resume(preuve));
  const ecrits = differences(avant, etatFichiers(racine));
  if (ecrits.length)
    console.log(`\nFichiers écrits pendant la construction : ${citer(ecrits)}. La preuve devient périmée ; s'ils sont produits par la construction, ajoutez-les à .gitignore.`);
  return preuve.ok ? 0 : 1;
}

/** Les options d'un lancement de portée us : les tests de l'US, ou toute la suite, avec la raison. */
function pourUs(racine, options, familles) {
  const suite = (raison) => ({ ...options, portee: "suite", raison });
  if (suiteDue(racine, options.us)) return suite(`${options.us} est la dernière US à finaliser`);
  if (familles.tests.some(suiteSeule)) return suite("l'outil de test ne prend pas de fichiers en arguments");
  const projetTests = fichiersDeTest(racine);
  const fichiers = testsDeUs(racine, options.us, projetTests);
  if (fichiers.some((f) => !FICHIER_CITABLE.test(f) || f.startsWith("-"))) return suite("un nom de fichier de test ne se donne pas à une commande");
  return { ...options, fichiers, projetSansTest: !projetTests.length };
}

function lancer(racine, demandees) {
  const familles = commandesParFamille(racine);
  if (!familles) {
    console.log("preuve: aucune commande (section « Commandes du projet » de docs/technical.md introuvable)");
    return 1;
  }
  const options = demandees.portee === "us" ? pourUs(racine, demandees, familles) : demandees;
  if (options.raison) console.log(`toute la suite : ${options.raison}`);
  const retenues = ["controles", "tests", ...(options.construire ? ["construction"] : [])];
  const absentes = retenues.filter((f) => (f === "tests" ? familles.aucune.has(f) : f !== "controles" && !familles[f].length));
  const testerAbsente = !familles.tests.length && !familles.aucune.has("tests");
  const sansFichierTest = options.portee !== "suite" && !options.fichiers.length;
  const avant = etatFichiers(racine);
  const base = {
    version: VERSION,
    portee: options.portee,
    us: options.us || null,
    fichiersTest: options.portee === "suite" ? [] : options.fichiers,
    construire: options.construire,
    delai: options.delai,
    delaiOption: options.delaiOption,
    absentes,
    testerAbsente,
    sansFichierTest,
  };
  // Preuve partielle, réécrite après chaque commande : un lancement arrêté en route reste visible (« lancement interrompu »).
  const partielle = (resultats) =>
    enregistrerSansArret(racine, { ...base, date: new Date().toISOString(), empreinte: empreinte(avant), interrompu: true, prevues: aLancer(familles, retenues, options).length, tests: null, resultats, ok: false, fichiers: avant });
  donnerSigneDeVie(racine);
  partielle([]);
  const { resultats, sortiesTests, rapport } = lancerFamilles(racine, familles, retenues, options, partielle);
  const comptes = sortiesTests.map((r) => compteTests(r.texte));
  const tests = comptes.length && comptes.every(Boolean) ? comptes.reduce((a, b) => ({ passes: a.passes + b.passes, total: a.total + b.total })) : null;
  // Aucun test trouvé (0 test, ou outil arrêté en échec faute de test) : non bloquant tant que le projet n'a aucun
  // fichier de test (outil installé, aucun test écrit).
  const vide =
    sortiesTests.length > 0 &&
    sortiesTests.every((r, i) => (r.code === 0 && comptes[i] && comptes[i].total === 0) || (r.code !== 0 && !r.depasse && AUCUN_TEST_TROUVE.test(sansCouleurs(r.texte))));
  const projetTests = vide ? fichiersDeTest(racine) : [];
  const apres = etatFichiers(racine);
  const preuve = {
    ...base,
    date: new Date().toISOString(),
    empreinte: empreinte(apres),
    aucunTestEcrit: Boolean(options.projetSansTest) || (vide && options.portee === "suite" && !projetTests.length),
    exemplesTest: projetTests.slice(0, 3),
    tests,
    rapport,
    resultats,
    fichiers: apres,
  };
  preuve.ok = !retenues.some((f) => enEchec(preuve, f));
  enregistrer(racine, preuve);

  console.log(resume(preuve));
  const ecrits = differences(avant, apres);
  if (ecrits.length)
    console.log(`\nFichiers écrits pendant le lancement : ${citer(ecrits)}. La preuve vaut pour leur contenu d'après ; s'ils sont produits par les tests, ajoutez-les à .gitignore.`);
  return preuve.ok ? 0 : 1;
}

/**
 * La relance à indiquer : toute la suite si elle est exigée (ou sans ancienne preuve), sinon la portée de l'ancienne
 * preuve (portée tâche : les fichiers de test de la tâche à examiner, qui n'est peut-être plus celle de l'ancienne
 * preuve) ; construction et --delai gardés.
 */
function relance(exigences, preuve) {
  const us = usExigee(exigences) || (!exigences.includes("suite") && preuve && preuve.us);
  const tache = !us && !exigences.includes("suite") && preuve && preuve.portee === "tache";
  const construire = exigences.includes("construction") || Boolean(preuve && preuve.construire);
  return `relancez : pulse-aidd preuve lancer ${tache ? "--portee tache <fichiers de test de la tâche>" : us ? `--portee us ${us}` : "--portee suite"}${construire ? " --construire" : ""}${finRelance(preuve)}`;
}

/** L'US d'une exigence « us:US-003 », ou undefined. */
const usExigee = (exigences) => (exigences.find((e) => e.startsWith("us:")) || "").slice(3) || undefined;

/** Le jugement de la preuve pour ces exigences, sans rien lancer : { code: 0 | 1, texte } (lu aussi par garde-preuve.js). */
function juger(racine, exigences) {
  const refus = (texte) => ({ code: 1, texte });
  const preuve = lirePreuve(racine);
  if (!preuve) return refus(`preuve: aucune ; ${relance(exigences, null)}`);
  // Avant l'empreinte : les tests ou la construction en cours peuvent écrire des fichiers.
  if (enCours(racine, preuve)) return refus(`preuve: ${texteEnCours(preuve)}`);
  const actuels = etatFichiers(racine);
  if (empreinte(actuels) !== preuve.empreinte)
    return refus(`preuve: périmée (fichiers modifiés depuis : ${citer(differences(preuve.fichiers, actuels))}) ; ${relance(exigences, preuve)}`);
  // Une preuve rouge se corrige avant tout (sa dernière ligne dit la relance après une cause hors des fichiers réparée).
  if (!preuve.ok) return refus(resume(preuve));
  // « Tester » vaut « aucune » : pas de suite, choix du projet ; --exiger suite est satisfaite par les contrôles.
  if (exigences.includes("suite") && preuve.portee !== "suite" && !preuve.absentes.includes("tests"))
    return refus(`preuve: portée insuffisante (tests ${preuve.portee === "us" ? `de ${preuve.us}` : "des fichiers de la tâche"} seulement ; demandée : toute la suite) ; ${relance(exigences, preuve)}`);
  const us = usExigee(exigences);
  if (us && preuve.portee !== "suite" && !preuve.absentes.includes("tests")) {
    if (suiteDue(racine, us)) return refus(`preuve: portée insuffisante (${us} est la dernière US à finaliser : toute la suite est due) ; ${relance(exigences, preuve)}`);
    if (preuve.us !== us || preuve.portee !== "us") return refus(`preuve: portée insuffisante (demandée : les tests de ${us}) ; ${relance(exigences, preuve)}`);
  }
  if (exigences.includes("construction") && (!preuve.construire || preuve.absentes.includes("construction")))
    return refus(
      preuve.construire
        ? "preuve: portée insuffisante (aucune commande « Construire » dans docs/technical.md ; demandée : construction) : lisez la preuve sans --exiger construction"
        : `preuve: portée insuffisante (construction ${preuve.constructionInachevee ? "interrompue avant sa fin" : "non lancée"} ; demandée : construction) ; ajoutez-la : pulse-aidd preuve construire${finRelance(preuve)}`,
    );
  return { code: 0, texte: resume(preuve) };
}

function etat(racine, exigences) {
  const { code, texte } = juger(racine, exigences);
  console.log(texte);
  return code;
}

/** Vrai quand le projet a une section « Commandes du projet » : il y a quelque chose à prouver. */
const aDesCommandes = (racine) => Boolean(commandesParFamille(racine));

/** « US-003 » d'après l'argument donné (« us-3 » compris), ou null. */
function lireUsDonnee(texte) {
  const us = /^(US-)?\d+$/i.test(texte || "") ? normaliserUs(texte) : "";
  return /^US-\d{3,}$/.test(us) ? us : null;
}

/** Les options de la ligne de commande, ou { usage } / { refus } (message). */
function lireOptions(args) {
  const [action, ...reste] = args;
  if (action === "lancer") {
    const options = { portee: "suite", fichiers: [], construire: false };
    let delai = null;
    for (let i = 0; i < reste.length; i++) {
      if (reste[i] === "--construire") options.construire = true;
      else if (reste[i] === "--delai") delai = reste[++i] || "";
      else if (reste[i] === "--portee" && reste[i + 1] === "suite") options.portee = reste[++i];
      else if (reste[i] === "--portee" && reste[i + 1] === "us") {
        options.portee = reste[++i];
        options.us = lireUsDonnee(reste[++i]);
        if (!options.us) return { usage: "--portee us attend une US, par exemple : --portee us US-003" };
      } else if (reste[i] === "--portee" && reste[i + 1] === "tache") {
        options.portee = reste[++i];
        while (i + 1 < reste.length && !reste[i + 1].startsWith("--")) options.fichiers.push(reste[++i].replace(/\\/g, "/")); // aucun fichier : tâche sans test ; « \ » de Windows lus « / »
      } else return { usage: `Option inconnue : ${reste[i]}` };
    }
    const refuse = options.fichiers.find((f) => !FICHIER_TEST_SUR.test(f) || /(^|\/)\.\.(\/|$)/.test(f) || f.startsWith("/"));
    if (refuse !== undefined)
      return { refus: `fichier de test refusé : ${refuse} (donnez un chemin relatif au projet, sans « .. », sans espace, sans lecteur, sans tiret au début)` };
    const applique = delaiApplique(delai);
    return applique.refus ? applique : { action, options: { ...options, ...applique } };
  }
  if (action === "criteres" || action === "capture") return { action, reste };
  if (action === "construire") {
    let delai = null;
    for (let i = 0; i < reste.length; i++) {
      if (reste[i] === "--delai") delai = reste[++i] || "";
      else return { usage: `Option inconnue : ${reste[i]}` };
    }
    const applique = delaiApplique(delai);
    return applique.refus ? applique : { action, options: applique };
  }
  if (action === "etat") {
    const exigences = [];
    for (let i = 0; i < reste.length; i++) {
      if (reste[i] === "--exiger" && ["suite", "construction"].includes(reste[i + 1])) exigences.push(reste[++i]);
      else if (reste[i] === "--exiger" && reste[i + 1] === "us" && lireUsDonnee(reste[i + 2])) {
        exigences.push(`us:${lireUsDonnee(reste[i + 2])}`);
        i += 2;
      }
      else return { usage: `Option inconnue : ${reste[i]}${reste[i] === "--exiger" ? ` ${reste[i + 1] || ""}`.trimEnd() : ""}` };
    }
    return { action, exigences };
  }
  return { usage: action ? `Action inconnue : ${action}` : "" };
}

function principal(args) {
  const lu = lireOptions(args);
  if (lu.usage !== undefined) {
    console.log([lu.usage, USAGE].filter(Boolean).join("\n"));
    return 1;
  }
  if (lu.refus) {
    console.log(`preuve: ${lu.refus} ; rien n'a été lancé.`);
    return 2;
  }
  const racine = racineGit(process.cwd());
  if (!racine) {
    console.log("preuve: pas de dépôt Git ici (lancez la commande dans le dossier du projet)");
    return 1;
  }
  if (lu.action === "lancer") return lancer(racine, lu.options);
  if (lu.action === "construire") return construire(racine, lu.options);
  if (lu.action === "criteres" || lu.action === "capture") {
    const outils = { git, lirePreuve, etatFichiers, empreinte, fichiersDeTest, finRelance, enCours, ATTENDRE };
    const { criteres, capture } = require("./preuve-criteres");
    return lu.action === "criteres" ? criteres(racine, lu.reste, outils) : capture(racine, lu.reste, outils);
  }
  return etat(racine, lu.exigences);
}

if (require.main === module) {
  try {
    process.exitCode = principal(process.argv.slice(2));
  } catch (e) {
    console.log(`preuve: erreur : ${e.message}`);
    process.exitCode = 1;
  }
}

module.exports = { FICHIER_DE_TEST, juger, aDesCommandes };
