#!/usr/bin/env node
// Routage des demandes : quelle commande Pulse Claude propose à une personne qui écrit une phrase libre dans un projet
// Pulse. Les commandes du cœur se lancent seulement quand la personne les tape (disable-model-invocation) : le routage
// réel est donc la commande que Claude conseille, d'après le CLAUDE.md du projet et la mémoire.
//
//   node outils/evals/routage.js lancer [--corpus <fichier.json>] [--projet <script.sh>] [--partie mesure|reglage|tout] [--modele <alias>]
//     chaque phrase envoyée à `claude -p` dans le projet d'essai des évaluations (par défaut cas/fix-regression/projet.sh :
//     une liste de courses, sa spec et son code, posée par bash dans un dossier temporaire), plugin pulse chargé
//     par --plugin-dir ; la première commande /pulse:<nom> citée dans la réponse est la commande proposée (« aucune »
//     sinon, « erreur » si l'appel échoue). Réponses gardées dans outils/evals/resultats/routage-<date>.json, puis notées.
//     Chaque phrase est un vrai appel au modèle, facturé.
//   node outils/evals/routage.js noter <reponses.json>
//     la note, recalculée sans appel : par commande attendue, rappel (bien proposée / attendue) et précision (bien
//     proposée / proposée), les confusions (attendue → proposée), les réponses manquantes (erreur). Mêmes réponses,
//     même note.
//
// Corpus (outils/evals/routage/corpus.json) : { version, phrases: [{ phrase, attendue: "<commande>"|"aucune",
// partie: "reglage"|"mesure" }] }, écrites par Claude ; à côté, formation.json : les phrases entendues en formation
// ([{ phrase, attendue }], toujours mesurées), la note donne le score de chaque source. Les phrases « reglage » servent à réécrire CLAUDE.md ou les descriptions ; les
// phrases « mesure » restent réservées à la mesure et ne se montrent jamais pendant une réécriture.
// Le rapport cite le corpus (empreinte), l'hôte (« claude -p », le vrai Claude Code), le modèle et la version du cœur.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const DEPOT = path.join(__dirname, "..", "..");
const COEUR = path.join(DEPOT, "plugins", "pulse-vibe");
const PROJET = path.join(__dirname, "cas", "fix-regression", "projet.sh");
const CORPUS = path.join(__dirname, "routage", "corpus.json");
const RESULTATS = path.join(__dirname, "resultats");
const DELAI_MS = 240000;

/** La commande proposée dans une réponse : la première « /pulse:<nom> » citée, ou « aucune ». */
function commandeProposee(texte) {
  const m = /\/pulse:([a-z][a-z-]*)/.exec(String(texte || ""));
  return m ? m[1] : "aucune";
}

/** Le texte final d'une trace stream-json (dernier message « result »), ou null : pas de réponse (limite de tours atteinte, arrêt). */
function texteFinal(sortie) {
  let dernier = null;
  for (const ligne of String(sortie || "").split(/\r?\n/)) {
    try {
      const o = JSON.parse(ligne);
      if (o && o.type === "result" && typeof o.result === "string") dernier = o.result;
    } catch {
      // ligne non JSON
    }
  }
  return dernier;
}

const empreinte = (texte) => crypto.createHash("sha256").update(texte).digest("hex").slice(0, 12);

/** Juste : la commande proposée est l'attendue, ou l'une des attendues séparées par « | » (« spec|us »). */
const juste = (r) => r.attendue.split("|").includes(r.obtenue);

/** La note des réponses : { classes: [{ classe, attendues, proposees, justes, rappel, precision }], confusions, erreurs, total, justes }. */
function noter(reponses) {
  const classes = [...new Set(reponses.flatMap((r) => [...r.attendue.split("|"), r.obtenue]).filter((c) => c && c !== "erreur"))].sort((a, b) => (a === "aucune") - (b === "aucune") || a.localeCompare(b));
  const valides = reponses.filter((r) => r.obtenue !== "erreur");
  const lignes = classes.map((classe) => {
    const attendues = valides.filter((r) => r.attendue.split("|")[0] === classe).length;
    const proposees = valides.filter((r) => r.obtenue === classe).length;
    const justes = valides.filter((r) => juste(r) && r.obtenue === classe).length;
    return { classe, attendues, proposees, justes, rappel: attendues ? justes / attendues : null, precision: proposees ? justes / proposees : null };
  });
  const confusions = new Map();
  for (const r of valides.filter((x) => !juste(x))) {
    const cle = `${r.attendue} → ${r.obtenue}`;
    confusions.set(cle, (confusions.get(cle) || 0) + 1);
  }
  return {
    classes: lignes,
    confusions: [...confusions.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    erreurs: reponses.filter((r) => r.obtenue === "erreur").map((r) => r.phrase),
    total: reponses.length,
    justes: valides.filter(juste).length,
    sources: [...new Set(reponses.map((r) => r.source || "claude"))].sort().map((source) => {
      const siennes = reponses.filter((r) => (r.source || "claude") === source);
      return { source, total: siennes.length, justes: siennes.filter(juste).length };
    }),
  };
}

const pourcent = (x) => (x === null ? "—" : `${Math.round(x * 100)} %`);

function formater(note, entete) {
  const parSource = note.sources && note.sources.length > 1 ? ` (${note.sources.map((s) => `${s.source} ${s.justes}/${s.total}`).join(", ")})` : "";
  const lignes = [...entete, "", `justes: ${note.justes}/${note.total}${parSource}${note.erreurs.length ? ` · réponses manquantes ${note.erreurs.length}` : ""}`, "", "| Commande | Attendues | Proposées | Justes | Rappel | Précision |", "|---|---|---|---|---|---|"];
  for (const c of note.classes) lignes.push(`| ${c.classe} | ${c.attendues} | ${c.proposees} | ${c.justes} | ${pourcent(c.rappel)} | ${pourcent(c.precision)} |`);
  lignes.push("", "Confusions (attendue → proposée) :", ...(note.confusions.length ? note.confusions.map(([c, n]) => `- ${c} : ${n}`) : ["- aucune"]));
  if (note.erreurs.length) lignes.push("", "Réponses manquantes :", ...note.erreurs.map((p) => `- ${p}`));
  return lignes.join("\n");
}

/**
 * Le corpus, et à côté de lui formation.json s'il existe : des phrases entendues en formation, reprises telles quelles
 * (sans donnée personnelle), [{ phrase, attendue }], toujours dans la partie « mesure » (jamais montrées pendant une
 * réécriture de la consigne). Chaque phrase porte sa source : « formation » ou celle du corpus (« claude » par défaut).
 */
function lireCorpus(fichier) {
  const texte = fs.readFileSync(fichier, "utf8");
  const j = JSON.parse(texte);
  const phrases = j.phrases.map((p) => ({ source: "claude", ...p }));
  const fichierFormation = path.join(path.dirname(fichier), "formation.json");
  let texteFormation = "";
  if (fs.existsSync(fichierFormation)) {
    texteFormation = fs.readFileSync(fichierFormation, "utf8");
    for (const p of JSON.parse(texteFormation).phrases || []) phrases.push({ phrase: p.phrase, attendue: p.attendue, partie: "mesure", source: "formation" });
  }
  return { ...j, phrases, empreinte: empreinte(texte + texteFormation) };
}

/**
 * Le projet d'essai, dans un dossier temporaire : par défaut celui des évaluations (liste de courses avec son code,
 * cas fix-regression), pour que les phrases parlent d'un projet où il y a de quoi corriger, relire et tester.
 * Un projet neuf fausse la mesure : sans code, Claude propose à juste titre de commencer par l'idée ou la pile.
 */
function projetEssai(script) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-routage-"));
  const r = spawnSync("bash", [script.split(path.sep).join("/")], { cwd: parent, encoding: "utf8", windowsHide: true });
  if (r.status !== 0) throw new Error(`projet d'essai non créé : ${(r.stderr || r.stdout).trim().slice(0, 200)}`);
  return { parent, dossier: parent };
}

function lancer(options) {
  const corpus = lireCorpus(options.corpus);
  const phrases = corpus.phrases.filter((p) => options.partie === "tout" || p.partie === options.partie);
  const version = JSON.parse(fs.readFileSync(path.join(COEUR, ".claude-plugin", "plugin.json"), "utf8")).version;
  const reponses = [];
  for (const [i, p] of phrases.entries()) {
    const projet = projetEssai(options.projet);
    try {
      const args = ["-p", p.phrase, "--plugin-dir", COEUR, "--max-turns", "10", "--output-format", "stream-json", "--verbose", "--allowedTools", "Read", "Glob", "Grep", ...(options.modele ? ["--model", options.modele] : [])];
      const r = spawnSync("claude", args, { cwd: projet.dossier, encoding: "utf8", timeout: DELAI_MS, maxBuffer: 1 << 28, windowsHide: true });
      const texte = r.error ? null : texteFinal(r.stdout);
      const obtenue = texte === null ? "erreur" : commandeProposee(texte);
      reponses.push({ phrase: p.phrase, attendue: p.attendue, source: p.source, obtenue, citees: texte === null ? [] : [...new Set([...texte.matchAll(/\/pulse:([a-z][a-z-]*)/g)].map((m) => m[1]))], reponse: texte === null ? String(r.error || r.stderr || "").slice(0, 300) : texte.slice(0, 600) });
      console.log(`${i + 1}/${phrases.length} · ${p.attendue} · ${obtenue}${p.attendue.split("|").includes(obtenue) ? "" : " · raté"} · ${p.phrase}`);
    } finally {
      fs.rmSync(projet.parent, { recursive: true, force: true });
    }
  }
  const entete = [`projet: ${path.relative(DEPOT, options.projet).split(path.sep).join("/")}`, `corpus: ${path.relative(DEPOT, options.corpus).split(path.sep).join("/")} · version ${corpus.version} · empreinte ${corpus.empreinte} · partie ${options.partie}`, `hote: claude -p (Claude Code) · modele: ${options.modele || "par défaut"} · pulse ${version}`];
  fs.mkdirSync(RESULTATS, { recursive: true });
  const fichier = path.join(RESULTATS, `routage-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(fichier, JSON.stringify({ entete, reponses }, null, 2) + "\n");
  console.log(`\n${formater(noter(reponses), entete)}\n\nRéponses gardées : ${path.relative(DEPOT, fichier).split(path.sep).join("/")}`);
}

function main(args) {
  const [action, ...reste] = args;
  if (action === "noter" && reste[0]) {
    const j = JSON.parse(fs.readFileSync(reste[0], "utf8"));
    return console.log(formater(noter(j.reponses), j.entete || []));
  }
  if (action === "lancer") {
    const lire = (nom, defaut) => (reste.indexOf(nom) >= 0 ? reste[reste.indexOf(nom) + 1] : defaut);
    const partie = lire("--partie", "mesure");
    if (!["mesure", "reglage", "tout"].includes(partie)) return console.log("--partie : mesure, reglage ou tout");
    return lancer({ corpus: path.resolve(lire("--corpus", CORPUS)), projet: path.resolve(lire("--projet", PROJET)), partie, modele: lire("--modele") });
  }
  console.log("Usage : node outils/evals/routage.js lancer [--corpus <fichier.json>] [--partie mesure|reglage|tout] [--modele <alias>] | noter <reponses.json>");
}

module.exports = { commandeProposee, texteFinal, noter, formater, lireCorpus };

if (require.main === module) main(process.argv.slice(2));
