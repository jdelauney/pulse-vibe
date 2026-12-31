#!/usr/bin/env node
// Pulse – marqueur « réalisation en cours » (`pulse-aidd realisation`).
//
// Un petit fichier, aidd_docs/tasks/realisation.json (ignoré par Git), dit qu'une réalisation est en cours :
// l'US, la commande, le rythme, le mode devant vous, la tâche et l'étape courantes, les questions en attente. Les hooks s'en servent :
// rappel de « où on en est » après un compactage (--rappel), notification du bureau (notifier.js), et contrôles
// automatiques de fin de tour lancés seulement pendant une réalisation (fin-de-tour.js).
// Un marqueur dont la dernière mise à jour (maj) date de plus de PERIME_H heures est périmé : une réalisation
// interrompue sans « fin ». Les hooks l'ignorent ; `pulse-aidd etat` le signale (realisation: perimee) et
// la commande nue affiche « perime: oui » ; etape et questions le rafraîchissent, fin le retire.
//
//   pulse-aidd realisation debut <US-XXX> --commande <spirc|implement> --rythme <complet|rapide> [--autonome] [--devant] [--serie]
//     Pour une US de /pulse:spirc en mode autonome et en rythme complet, répond « boucle: chef » dans Claude Code (un sous-agent
//     pulse:task-lead mène chaque tâche, skills/spirc/references/boucle-chef.md), ou « boucle: directe » ailleurs : Codex, Cursor,
//     OpenCode et Copilot n'ont pas été essayés avec un sous-agent qui en lance d'autres. PULSE_CHEF_OFF=1 garde la boucle directe.
//   pulse-aidd realisation etape <Tn> <etape>   la tâche et l'étape en cours (test, realisation, examen, commit, questions, test-groupe…)
//     Avec --devant (la conversation code elle-même), bin/pulse-aidd affiche ensuite, pour realisation, le contexte
//     du pack de pile déclaré (pulse-pile-<id> contexte implement), ou le bloc « non installé » : la fiche avant le code.
//     En mode autonome, l'étape commit rappelle d'enchaîner : une session peut sinon s'arrêter après une tâche.
//   pulse-aidd realisation questions <n>        le nombre de questions qui attendent la personne
//     `debut` relève aussi les fichiers déjà présents, pour le ménage (menage.js), et prépare .pulse/essais/ ; `fin` clôt ce relevé et vide ce dossier.
//   pulse-aidd realisation fin                  supprime le marqueur et vide la liste des tests figés (tests-figes.js)
//   pulse-aidd realisation                      affiche « clé: valeur » (plus « perime: oui » s'il est périmé), rien si absent
//   pulse-aidd realisation --rappel             hook SessionStart : le texte « où on en est » (marqueur cherché comme trouver())
//
// Module : lire(racine) → Etat|null (périmé : null), lireBrut(racine), perime(etat), rappel(racine) → texte (vide si absent),
// trouver(cwd[, accepte]) → { racine, etat }|null : premier marqueur vivant sous la racine Git de cwd, puis CLAUDE_PROJECT_DIR, puis le dossier courant.
// Sort avec le code 0 (une erreur d'écriture ne doit pas annuler la commande /pulse qui l'appelle), sauf `debut` sans numéro d'US valide : code 1, rien n'est écrit.
"use strict";

const fs = require("fs");
const path = require("path");

const CHEMIN = ["aidd_docs", "tasks", "realisation.json"];
const CLES = ["us", "commande", "rythme", "autonome", "devant", "boucle", "tache", "etape", "questions", "debut", "maj"];
const PERIME_H = 6; // au-delà, la réalisation a été interrompue sans « fin » : les hooks se taisent

const fichier = (racine) => path.join(racine, ...CHEMIN);

/** Le marqueur tel quel, même périmé, ou null s'il est absent ou illisible. */
function lireBrut(racine) {
  try {
    const m = JSON.parse(fs.readFileSync(fichier(racine), "utf8"));
    return m && typeof m === "object" && !Array.isArray(m) ? m : null;
  } catch {
    return null;
  }
}

/** Vrai quand la dernière mise à jour date de plus de PERIME_H heures, ou n'est pas une date. */
function perime(etat, maintenant = Date.now()) {
  const t = Date.parse(etat && etat.maj);
  return Number.isNaN(t) || maintenant - t > PERIME_H * 3600 * 1000;
}

/** Le marqueur d'une réalisation vivante, ou null (absent, illisible ou périmé). */
function lire(racine) {
  const m = lireBrut(racine);
  return m && !perime(m) ? m : null;
}

/** Le premier marqueur vivant : racine Git de cwd, puis CLAUDE_PROJECT_DIR, puis le dossier courant (dossiers retenus par `accepte`). */
function trouver(cwd, accepte = () => true) {
  const candidats = [];
  if (cwd && fs.existsSync(cwd)) candidats.push(require("./tour").racineGit(cwd) || cwd);
  if (process.env.CLAUDE_PROJECT_DIR) candidats.push(process.env.CLAUDE_PROJECT_DIR);
  candidats.push(process.cwd());
  for (const racine of candidats) {
    const etat = lire(racine);
    if (etat && accepte(racine)) return { racine, etat };
  }
  return null;
}

/** L'entrée JSON d'un hook sur stdin, ou {} (pas d'entrée, terminal, JSON illisible). */
function entreeHook() {
  try {
    if (process.stdin.isTTY) return {};
    const e = JSON.parse(fs.readFileSync(0, "utf8"));
    return e && typeof e === "object" ? e : {};
  } catch {
    return {};
  }
}

/** Écriture atomique : fichier temporaire, puis renommage. */
function ecrire(racine, etat) {
  const cible = fichier(racine);
  fs.mkdirSync(path.dirname(cible), { recursive: true });
  const temporaire = `${cible}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temporaire, JSON.stringify(etat, null, 2) + "\n", "utf8");
    fs.renameSync(temporaire, cible);
  } catch (e) {
    try { fs.rmSync(temporaire, { force: true }); } catch { /* rien à retirer */ }
    throw e;
  }
}

/** Met à jour le marqueur s'il existe ; sinon ne fait rien. */
function mettreAJour(racine, changements) {
  const etat = lireBrut(racine);
  if (!etat) return;
  ecrire(racine, { ...etat, ...changements, maj: new Date().toISOString() });
}

/** Le texte « où on en est », vide sans marqueur. */
function rappel(racine) {
  const e = lire(racine);
  if (!e) return "";
  const lignes = [`Une réalisation est en cours : ${e.us || "US inconnue"} (${e.commande || "?"}, rythme ${e.rythme || "?"}${e.autonome ? ", sans pause" : ""}${e.devant ? ", devant vous" : ""}).`];
  if (e.tache) lignes.push(`Tâche en cours : ${e.tache}${e.etape ? `, étape ${e.etape}` : ""}.`);
  else if (e.etape) lignes.push(`Étape en cours : ${e.etape}.`);
  const n = Number(e.questions) || 0;
  if (n > 0) lignes.push(n === 1 ? "1 question vous attend." : `${n} questions vous attendent.`);
  // Une compaction ne garde que le début d'un skill : la commande se recharge par son étape.
  if (e.commande === "spirc" || e.commande === "implement") lignes.push(`Rechargez vos instructions : lancez \`pulse-aidd etape ${e.commande}\` et lisez toute la sortie, y compris dans le fichier enregistré quand Claude Code ne l'affiche pas en entier (elle dépasse 30 000 caractères).`);
  if (e.boucle === "chef") lignes.push("Chaque tâche est menée par un sous-agent `pulse:task-lead` : relancez aussi `pulse-aidd reference spirc/boucle-chef.md`.");
  // Devant vous, tant que le code de la tâche reste à écrire (étape test ou realisation) : la fiche du pack se recharge
  // par l'étape de réalisation, avant d'écrire. Aux étapes suivantes, rien à relancer.
  if (e.devant && e.tache && (e.etape === "test" || e.etape === "realisation")) {
    lignes.push(`Avant d'écrire du code, relancez \`pulse-aidd realisation etape ${e.tache} realisation\` et lisez toute sa sortie : elle recharge la fiche du pack de pile.`);
  }
  return lignes.join("\n");
}

/** Qui mène les tâches : « chef » (pulse:task-lead), « directe » (la conversation), ou "" quand la question ne se pose pas. */
function boucleDe({ commande, rythme, autonome, devant, serie }, env = process.env) {
  if (commande !== "spirc" || rythme !== "complet" || !autonome || devant || serie) return "";
  return env.CLAUDECODE === "1" && env.PULSE_CHEF_OFF !== "1" ? "chef" : "directe";
}

function valeurOption(args, nom) {
  const i = args.indexOf(nom);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : undefined;
}

function main(args, racine) {
  const [action, ...reste] = args;
  if (action === "debut") {
    const us = reste.find((a) => !a.startsWith("--") && a !== valeurOption(reste, "--commande") && a !== valeurOption(reste, "--rythme")) || "";
    if (!/^US-\d{3,}$/.test(us)) {
      console.log("Indiquez le numéro de l'US sous la forme US-001 : rien n'a été noté.");
      return 1;
    }
    const maintenant = new Date().toISOString();
    const choix = {
      commande: valeurOption(reste, "--commande") || "",
      rythme: valeurOption(reste, "--rythme") || "",
      autonome: reste.includes("--autonome"),
      devant: reste.includes("--devant"),
    };
    const boucle = boucleDe({ ...choix, serie: reste.includes("--serie") });
    ecrire(racine, {
      us,
      ...choix,
      ...(boucle ? { boucle } : {}),
      tache: "",
      etape: "",
      questions: 0,
      debut: maintenant,
      maj: maintenant,
    });
    try { require("./menage").noterDepart(racine, us); } catch { /* sans relevé, le ménage ne propose rien */ }
    if (boucle) console.log(`boucle: ${boucle}`);
  } else if (action === "etape") {
    const avant = lire(racine);
    if (reste[0]) mettreAJour(racine, { tache: reste[0], etape: reste[1] || "" });
    const e = lire(racine);
    // Informer : en rythme complet, une tâche qui entre en réalisation sans être passée par « test » a peut-être sauté les tests d'abord.
    if (avant && reste[1] === "realisation" && avant.rythme === "complet" && !(avant.tache === reste[0] && avant.etape))
      console.log(`Tests first: step "test" not recorded for ${reste[0]}. Before any code, apply "Red: write the tests" (\`pulse-aidd reference tests-dabord.md\`), unless the red is already confirmed, the task has no automated test, or the user chose « Sans tests automatiques ».`);
    if (e && reste[0]) require("./tests-figes").raviver(racine, e.us, reste[0]);
    if (e && reste[1] === "commit" && e.autonome) console.log(`Mode autonome : ${reste[0]} enregistrée, enchaînez dans ce même tour avec la tâche suivante du plan ou, après la dernière, le test groupé. Le bloc de fin, /clear et la pause attendent le test groupé.`);
  } else if (action === "questions") {
    const n = parseInt(reste[0], 10);
    if (Number.isFinite(n) && n >= 0) mettreAJour(racine, { questions: n });
  } else if (action === "fin") {
    try { fs.rmSync(fichier(racine), { force: true }); } catch { /* déjà absent */ }
    try { require("./tests-figes").vider(racine); } catch { /* pas de dépôt */ }
    try { require("./menage").noterFin(racine); } catch { /* pas de relevé */ }
  } else if (action === "--rappel") {
    // Hook SessionStart (compact) : le cwd de l'entrée du hook d'abord, puis le dossier du projet donné par Claude Code.
    const trouve = trouver(entreeHook().cwd, require("./garde").projetPulse);
    const t = trouve ? rappel(trouve.racine) : "";
    if (t) console.log(t);
  } else {
    const e = lireBrut(racine);
    if (e) for (const cle of CLES) if (cle in e) console.log(`${cle}: ${e[cle]}`);
    if (e && perime(e)) console.log("perime: oui");
  }
}

/**
 * Une ancienne note « Pour reprendre » se reprend avec la commande d'aujourd'hui. /pulse:express, renommée,
 * devient /pulse:nouveau. Implement sans tâche (« /pulse:implement [options] US-XXX ») se reprend avec
 * /pulse:spirc : implement ne boucle plus. Les options passent (sauf `-s`, propre à implement) ;
 * avec une tâche, la commande reste telle quelle.
 */
function repriseActuelle(commande) {
  commande = commande.replace(/^\/pulse:express\b/i, "/pulse:nouveau");
  const m = /^\/pulse:implement((?:\s+-[a-z]+)*)\s+(US-\d+)((?:\s+-[a-z]+)*)\s*$/i.exec(commande);
  if (!m) return commande;
  const options = (m[1] + m[3]).split(/\s+/).map((o) => o.replace(/s/g, "")).filter((o) => o.length > 1);
  return ["/pulse:spirc", ...options, m[2]].join(" ");
}

module.exports = { boucleDe, repriseActuelle, ecrire, lire, lireBrut, perime, trouver, rappel, PERIME_H };

if (require.main === module) {
  let code = 0;
  try {
    code = main(process.argv.slice(2), process.cwd()) || 0;
  } catch {
    // jamais d'échec visible
  }
  process.exitCode = code;
}
