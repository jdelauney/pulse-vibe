#!/usr/bin/env node
// Pulse – le verrou des tests figés (`pulse-aidd tests-figes`), et son garde-fou (hook PreToolUse, appelé par garde.js).
//
// En « tests d'abord » (/pulse:implement -t, /pulse:spirc -t) et dans /pulse:fix (test de non-régression), les tests
// écrits avant le code sont figés : le code doit les faire passer sans les modifier. La liste des fichiers figés est
// gardée dans le dossier Git du dossier de travail (<dossier .git>/pulse-tests-figes.json : jamais enregistrée, propre
// à chaque worktree). Tant qu'elle vit, le garde-fou refuse de les modifier :
//  - par Write, Edit, MultiEdit, NotebookEdit ;
//  - par une commande (redirection > et >>, tee, sed -i, perl -i, Set-Content, Add-Content, Out-File, Clear-Content,
//    copie ou déplacement vers lui, déplacement, renommage ou suppression du fichier).
// La commande qui orchestre lève le verrou avant de confier un test jugé faux à l'assistant des tests (liberer),
// puis le remet (figer). Un sous-agent qui écrit (implementer, fixer, test-writer) ne lève jamais le verrou lui-même
// (`tests-figes liberer`, `realisation fin`, `tache commencer`), et personne ne touche au fichier de la liste.
// Une liste sans mise à jour depuis PERIME_H heures est périmée : ignorée. Elle garde l'US et la tâche de la réalisation :
// reprendre la même tâche après une longue pause (`pulse-aidd realisation etape`) remet le verrou (raviver).
//
//   pulse-aidd tests-figes figer <fichier…>     ajoute des fichiers à la liste (chemins depuis le dossier courant) ;
//     pendant une réalisation, les prépare aussi (git add) et passe le marqueur de « test » à « realisation »
//   pulse-aidd tests-figes liberer [<fichier…>] retire ces fichiers ; sans fichier, vide la liste
//   pulse-aidd tests-figes                      affiche « fichier: <chemin> » par fichier figé (rien sans liste vivante)
//
// Module : lire(racine), figer(racine, fichiers), liberer(racine, fichiers), estFige(racine, chemin), vider(racine), raviver(racine, us, tache), evaluer(entree).
// Désactivation ponctuelle du garde-fou : PULSE_GARDE_TESTS_OFF=1. En panne, l'outil passe et la personne est prévenue (panne.js).
// Sort avec le code 0.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const NOM = "pulse-tests-figes.json";
const PERIME_H = 6;
const OUTILS_ECRITURE = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
// Commandes qui modifient, déplacent ou suppriment le fichier qu'elles nomment.
const MODIFIEURS = new Set(["rm", "unlink", "shred", "truncate", "remove-item", "ri", "del", "erase", "rename-item", "rni", "set-content", "sc", "add-content", "ac", "out-file", "clear-content", "clc", "tee", "new-item", "ni"]);
const DEPLACEURS = new Set(["mv", "move", "move-item", "mi"]);
const COPIEURS = new Set(["cp", "copy", "copy-item", "cpi", "xcopy", "robocopy"]);
const SUR_PLACE = new Set(["sed", "perl", "ruby"]); // avec -i : modifient les fichiers nommés

/** La racine du dépôt (dossier qui contient .git) et le dossier Git, sans lancer git : { racine, dossierGit } ou null. */
function depot(cwd) {
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    const point = path.join(d, ".git");
    try {
      const st = fs.statSync(point);
      if (st.isDirectory()) return { racine: d, dossierGit: point };
      // Worktree ou sous-module : « gitdir: <chemin> ».
      const m = /^gitdir:\s*(.+?)\s*$/m.exec(fs.readFileSync(point, "utf8"));
      if (m) return { racine: d, dossierGit: path.resolve(d, m[1]) };
      return null;
    } catch (e) {
      // pas de .git ici
    }
    if (path.dirname(d) === d) return null;
  }
}

const fichierListe = (dossierGit) => path.join(dossierGit, NOM);

/** Le chemin relatif à la racine, en barres obliques, sans « ./ » ; null hors de la racine. */
function relatif(racine, chemin, cwd = racine) {
  const absolu = path.resolve(cwd, String(chemin || ""));
  const r = path.relative(racine, absolu);
  if (!r || r.startsWith("..") || path.isAbsolute(r)) return null;
  const posix = r.split(path.sep).join("/");
  return process.platform === "win32" ? posix.toLowerCase() : posix;
}

/** La liste vivante { fichiers, maj } du dépôt de `cwd`, ou null (absente, illisible, périmée, hors dépôt). */
function lire(cwd, maintenant = Date.now()) {
  const d = depot(cwd);
  if (!d) return null;
  try {
    const l = JSON.parse(fs.readFileSync(fichierListe(d.dossierGit), "utf8"));
    const t = Date.parse(l && l.maj);
    if (!Array.isArray(l.fichiers) || Number.isNaN(t) || maintenant - t > PERIME_H * 3600 * 1000) return null;
    return { racine: d.racine, fichiers: l.fichiers.map(String), maj: l.maj, tache: String(l.tache || "") };
  } catch (e) {
    return null;
  }
}

/** La tâche de la réalisation en cours (« US-003 T3 »), ou "" sans réalisation. */
function tacheEnCours(cwd) {
  const e = require("./realisation").lire(cwd);
  return e && e.tache ? `${e.us} ${e.tache}` : "";
}

function ecrire(dossierGit, fichiers, tache = "") {
  const cible = fichierListe(dossierGit);
  if (!fichiers.length) return fs.rmSync(cible, { force: true });
  const temporaire = `${cible}.${process.pid}.tmp`;
  fs.writeFileSync(temporaire, JSON.stringify({ fichiers, ...(tache ? { tache } : {}), maj: new Date().toISOString() }, null, 2) + "\n", "utf8");
  fs.renameSync(temporaire, cible);
}

/** Ajoute des fichiers (chemins depuis `cwd`) ; rend la liste à jour, ou null hors dépôt. */
function figer(cwd, chemins) {
  const d = depot(cwd);
  if (!d) return null;
  const { fichiers: actuels, tache } = lire(cwd) || { fichiers: [], tache: "" };
  const ajoutes = chemins.map((c) => relatif(d.racine, c, cwd)).filter(Boolean);
  const fichiers = [...new Set([...actuels, ...ajoutes])].sort();
  ecrire(d.dossierGit, fichiers, tacheEnCours(d.racine) || tache);
  return fichiers;
}

/** Retire des fichiers ; sans chemin, vide la liste. Rend la liste restante, ou null hors dépôt. */
function liberer(cwd, chemins = []) {
  const d = depot(cwd);
  if (!d) return null;
  if (!chemins.length) {
    ecrire(d.dossierGit, []);
    return [];
  }
  const retires = new Set(chemins.map((c) => relatif(d.racine, c, cwd)).filter(Boolean));
  const liste = lire(cwd) || { fichiers: [], tache: "" };
  const fichiers = liste.fichiers.filter((f) => !retires.has(f));
  ecrire(d.dossierGit, fichiers, liste.tache);
  return fichiers;
}

const vider = (cwd) => liberer(cwd, []);

/** Redate la liste de cette tâche, même périmée : la tâche reprend, son verrou aussi. Une autre liste reste telle quelle. */
function raviver(cwd, us, tache) {
  const d = depot(cwd);
  if (!d) return;
  try {
    const l = JSON.parse(fs.readFileSync(fichierListe(d.dossierGit), "utf8"));
    if (l.tache === `${us} ${tache}` && Array.isArray(l.fichiers)) ecrire(d.dossierGit, l.fichiers, l.tache);
  } catch (e) {
    // aucune liste
  }
}

/** Vrai si `chemin` (depuis `cwd`) est un test figé d'une liste vivante. */
function estFige(liste, chemin, cwd) {
  const r = liste && relatif(liste.racine, chemin, cwd);
  return Boolean(r && liste.fichiers.includes(r));
}

// ---------------------------------------------------------------- garde-fou

function message(fichier) {
  return (
    `🔒 Pulse a bloqué la modification de « ${fichier} » : ce test est figé. Il a été écrit avant le code et décrit ce que la tâche doit faire ; ` +
    `le code doit le faire passer tel quel.\n` +
    `À faire : corrigez le code de production. Si le test vous semble faux, laissez-le tel quel et décrivez-le dans « Tests contestés » de votre rapport, ` +
    `avec la raison : la commande qui orchestre le fera corriger par l'assistant des tests.`
  );
}

const MESSAGE_VERROU =
  "🔒 Pulse a bloqué la levée du verrou des tests figés : l'assistant qui écrit le code ne décide pas quels tests comptent.\n" +
  "À faire : corrigez le code de production. Si un test vous semble faux, décrivez-le dans « Tests contestés » de votre rapport, avec la raison : la commande qui orchestre lèvera le verrou s'il le faut.";
const MESSAGE_LISTE = "🔒 Pulse a bloqué la modification de la liste des tests figés. À la place : `pulse-aidd tests-figes liberer <fichier>`, lancé par la commande qui orchestre.";

/** Vrai quand la commande lève le verrou : `tests-figes liberer`, `realisation fin` ou `tache commencer`, par pulse-aidd ou par le script. */
function leveLeVerrou(c) {
  const mots = [c.brut, ...c.args].map((a) => String(a).split(/[\\/]/).pop().replace(/\.js$/, ""));
  const suivi = (nom, action) => mots.some((m, i) => m === nom && mots[i + 1] === action);
  return (c.cmd === "pulse-aidd" || c.cmd === "node") && (suivi("tests-figes", "liberer") || suivi("realisation", "fin") || suivi("tache", "commencer"));
}

/** Vrai pour un sous-agent de Pulse qui écrit (implementer, fixer, test-writer). */
function sousAgentQuiEcrit(entree) {
  const { AGENTS_QUI_ECRIVENT, typeAgent } = require("./fin-de-tour");
  return Boolean(entree.agent_id) && AGENTS_QUI_ECRIVENT.includes(typeAgent(entree.agent_type));
}

/** Les fichiers qu'une commande simple (lecture-commande.js) modifie, déplace ou supprime. */
function cibles(c) {
  const positions = c.args.filter((a) => !a.startsWith("-"));
  const liste = [...(c.ecritures || [])];
  if (MODIFIEURS.has(c.cmd)) {
    const j = c.args.findIndex((a) => /^-(path|literalpath|filepath)$/i.test(a));
    liste.push(...(j >= 0 ? [c.args[j + 1]] : positions));
  }
  if (DEPLACEURS.has(c.cmd)) liste.push(...positions);
  if (COPIEURS.has(c.cmd) && positions.length >= 2) liste.push(positions[positions.length - 1]);
  if (SUR_PLACE.has(c.cmd) && c.args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith("--in-place"))) liste.push(...positions);
  if (c.cmd === "git" && ["mv", "rm"].includes(positions[0])) liste.push(...positions.slice(1));
  return liste.filter((f) => typeof f === "string" && f);
}

/** Décision pour une entrée de hook : { decision: "deny", raison }, ou null pour laisser passer. */
function evaluer(entree) {
  if (process.env.PULSE_GARDE_TESTS_OFF === "1") return null;
  try {
    if (!entree || !entree.tool_input) return null;
    const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    const liste = lire(cwd);
    if (!liste || !liste.fichiers.length) return null;
    const ti = entree.tool_input;
    let touches = [];
    if (OUTILS_ECRITURE.has(entree.tool_name)) touches = [ti.file_path || ti.notebook_path];
    else if ((entree.tool_name === "Bash" || entree.tool_name === "PowerShell") && typeof ti.command === "string") {
      const { commandesSimples } = require("./lecture-commande");
      const commandes = commandesSimples(ti.command, entree.tool_name === "PowerShell" ? "powershell" : "bash");
      if (commandes.some(leveLeVerrou) && sousAgentQuiEcrit(entree)) return { decision: "deny", raison: MESSAGE_VERROU };
      for (const c of commandes) touches.push(...cibles(c));
    }
    if (touches.some((f) => f && path.basename(String(f).replace(/\\/g, "/")) === NOM)) return { decision: "deny", raison: MESSAGE_LISTE };
    const fige = touches.find((f) => f && estFige(liste, f, cwd));
    return fige ? { decision: "deny", raison: message(relatif(liste.racine, fige, cwd)) } : null;
  } catch (e) {
    return require("./panne").panne("tests-figes", e);
  }
}

/** Rappelle, pendant une réalisation, que le verdict des tests vient du test-runner : rouge avant le code, vert après. */
function rappelVerdict(cwd) {
  const e = require("./realisation").lire(cwd);
  if (!e || !["implement", "spirc"].includes(e.commande)) return "";
  return "Verdict des tests : `pulse:test-runner`, en phase « rouge attendu » avant d'écrire le code (à lui déléguer maintenant s'il ne l'a pas encore rendu), puis « vert attendu » une fois le code écrit. Vos propres lancements ne le remplacent pas, même devant la personne.";
}

function main(args, cwd) {
  const [action, ...chemins] = args;
  if (action === "figer") {
    if (!chemins.length) return console.log("Indiquez les fichiers de test à figer : rien n'a été noté.");
    // Pendant une réalisation, « rouge confirmé » se fait en un appel : tests préparés, verrou, étape suivante du marqueur.
    const e = require("./realisation").lire(cwd);
    if (e && e.tache) {
      const ajout = spawnSync("git", ["add", "--", ...chemins], { cwd, encoding: "utf8", windowsHide: true });
      if (ajout.status !== 0) return console.log(`Rien n'a été figé, git add a refusé : ${(ajout.stderr || "").trim()}`);
    }
    const r = figer(cwd, chemins);
    if (r && e && e.tache && e.etape === "test") spawnSync(process.execPath, [path.join(__dirname, "realisation.js"), "etape", e.tache, "realisation"], { cwd, windowsHide: true });
    console.log(r ? `figes: ${r.length}` : "Pas de dépôt Git ici : rien n'a été noté.");
    const rappel = r && r.length ? rappelVerdict(cwd) : "";
    if (rappel) console.log(rappel);
  } else if (action === "liberer") {
    const r = liberer(cwd, chemins);
    console.log(r ? `figes: ${r.length}` : "Pas de dépôt Git ici : rien n'a été noté.");
  } else {
    const l = lire(cwd);
    if (l) for (const f of l.fichiers) console.log(`fichier: ${f}`);
  }
}

module.exports = { depot, lire, figer, liberer, vider, raviver, estFige, evaluer, PERIME_H };

if (require.main === module) {
  try {
    main(process.argv.slice(2), process.cwd());
  } catch (e) {
    // jamais d'échec visible
  }
  process.exitCode = 0;
}
