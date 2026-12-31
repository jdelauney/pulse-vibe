#!/usr/bin/env node
// Pulse – un garde-fou qui plante le dit : « je n'ai pas pu vérifier » n'est pas « rien à signaler ».
//
// Chaque garde-fou rend panne(<son nom>, <erreur>) à la place de null quand il n'a pas pu décider ; garde.js, fin-de-tour.js
// et pulseia (cli/lib/gardes.js) passent ces pannes à reponse(), qui les note et choisit quoi dire :
//   exiger   l'accord de la personne, pour une panne des secrets ou des commandes sur un appel à risque (aRisque) ;
//   informer la personne et Claude, une fois par session et par garde-fou, dans les autres cas ;
//   jamais de refus : une erreur de Pulse ne bloque pas le travail.
// Journal : pulse-pannes.jsonl dans le dossier Git (50 lignes au plus, une par session, garde-fou et endroit). Il ne garde ni
// commande, ni contenu, ni message d'erreur : un message peut citer le texte lu, donc un secret.
//
//   pulse-aidd pannes    les pannes des 7 derniers jours, une par ligne (« panne: … »), ou « pannes: aucune »
//
// Même fichier dans pulse-vibe-next/scripts/ : le garde-fou d'un pack tourne sans connaître le chemin du cœur
// (panne.test.js vérifie que les deux copies sont identiques). Aucune dépendance : ce module doit marcher quand un autre plante.
// Module : projetPulse(dossier), panne(garde, e), aRisque(entree), noter(cwd, panne, session), reponse(entree, pannes, cwd), recentes(cwd).
"use strict";

const fs = require("fs");
const path = require("path");

const NOM = "pulse-pannes.jsonl";
const LIGNES_MAX = 50;
const JOURS = 7;
const GRAVES = { "garde-secrets": "des secrets", "garde-commandes": "des commandes", garde: "des secrets et des commandes" };
const NOMS = {
  ...GRAVES,
  "tests-figes": "des tests figés",
  "garde-spec": "des specs validées",
  "garde-preuve": "de la preuve avant enregistrement",
  paquets: "des paquets installés",
  documents: "des specs et des plans",
  "fin-de-tour": "de fin de tour",
  "garde-next": "du pack Next.js",
};

const COMMANDE_A_RISQUE =
  /\.env\b|\bgit\b[^\n]*\b(add|commit|push|clean|reset|restore|checkout|stash|rm)\b|\b(rm|rmdir|rd|del|erase|unlink|remove-item|ri)\b|--force\b|\bdrop\b|\btruncate\b|\bdeploy\b|\bpublish\b|\bsecrets\b/i;
const OUTILS_ECRITURE = ["Write", "Edit", "MultiEdit", "NotebookEdit"];

/** La panne d'un garde-fou, sans rien de ce qu'il lisait : son nom, la sorte d'erreur, l'endroit dans Pulse (« fichier.js:12 »). */
function panne(garde, e) {
  const sorte = [e && e.name, e && e.code].filter((x) => typeof x === "string" && /^\w{1,60}$/.test(x)).join(" ");
  let lieu = "";
  for (const ligne of String((e && e.stack) || "").split("\n")) {
    const m = /^\s+at .*?([\w.-]+\.js):(\d+)(?::\d+)?\)?$/.exec(ligne);
    if (!m || /\bnode:/.test(ligne)) continue;
    lieu = `${m[1]}:${m[2]}`;
    break;
  }
  return { panne: { garde, erreur: sorte || "Erreur", lieu: lieu || "?" } };
}

/** Une longue suite de lettres et de chiffres mêlés, comme une clé. */
const ressembleACle = (texte) => (texte.match(/[A-Za-z0-9_+/=-]{20,}/g) || []).some((m) => /[A-Za-z]/.test(m) && /\d/.test(m));

/** Vrai pour un appel qui peut montrer un secret, supprimer ou publier ; lu par motifs simples, car la lecture fine est peut-être en panne. */
function aRisque(entree) {
  const ti = (entree && entree.tool_input) || {};
  if (["Bash", "PowerShell"].includes(entree && entree.tool_name)) return COMMANDE_A_RISQUE.test(String(ti.command || ""));
  if ([ti.file_path, ti.notebook_path, ti.path, ti.glob].some((f) => typeof f === "string" && /\.env/i.test(f))) return true;
  if (!OUTILS_ECRITURE.includes(entree && entree.tool_name)) return false;
  const textes = [ti.content, ti.new_string, ti.new_source, ...(Array.isArray(ti.edits) ? ti.edits.map((x) => x && x.new_string) : [])];
  return ressembleACle(textes.filter((t) => typeof t === "string").join("\n"));
}

/** Vrai quand le dossier est dans un projet Pulse : un CLAUDE.md du modèle Pulse entre ce dossier et la racine du dépôt (ou du disque, hors dépôt). */
function projetPulse(dossier) {
  for (let d = path.resolve(dossier); ; d = path.dirname(d)) {
    try {
      if (fs.readFileSync(path.join(d, "CLAUDE.md"), "utf8").includes("<!-- pulse_")) return true;
    } catch (e) {
      // pas de CLAUDE.md ici
    }
    if (fs.existsSync(path.join(d, ".git")) || path.dirname(d) === d) return false;
  }
}

/** Le dossier Git du projet (celui d'un dossier à part compris), sans lancer git ; null hors dépôt. */
function dossierGit(cwd) {
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    const git = path.join(d, ".git");
    if (fs.existsSync(git)) {
      if (fs.statSync(git).isDirectory()) return git;
      const m = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(git, "utf8"));
      return m ? path.resolve(d, m[1].trim()) : null;
    }
    if (path.dirname(d) === d) return null;
  }
}

function lire(cwd) {
  try {
    return fs.readFileSync(path.join(dossierGit(cwd), NOM), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    return [];
  }
}

function version() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "..", ".claude-plugin", "plugin.json"), "utf8")).version;
  } catch {
    return "?";
  }
}

/** Note une panne ; vrai la première fois pour ce garde-fou dans cette session (dans la journée, sans session connue). */
function noter(cwd, { garde, erreur, lieu }, session) {
  const date = new Date().toISOString();
  const cle = String(session || date.slice(0, 10)).replace(/[^\w-]/g, "-").slice(0, 100);
  const lignes = lire(cwd);
  const siennes = lignes.filter((l) => l.session === cle && l.garde === garde);
  if (siennes.some((l) => l.erreur === erreur && l.lieu === lieu)) return false;
  try {
    const suite = [...lignes, { date, version: version(), garde, erreur, lieu, session: cle }].slice(-LIGNES_MAX);
    fs.writeFileSync(path.join(dossierGit(cwd), NOM), suite.map((l) => `${JSON.stringify(l)}\n`).join(""));
  } catch {
    // Journal impossible (hors dépôt, dossier protégé) : la panne se dit quand même.
  }
  return !siennes.length;
}

/** Ce qu'il faut dire pour ces pannes : { decision: "ask", raison }, { message, contexte }, ou null (déjà dit dans cette session). */
function reponse(entree, pannes, cwd) {
  if (!pannes.length || !projetPulse(cwd)) return null;
  const nouvelles = pannes.filter((p) => noter(cwd, p, entree && entree.session_id));
  const grave = pannes.find((p) => GRAVES[p.garde]);
  if (grave && aRisque(entree))
    return {
      decision: "ask",
      raison:
        `🔧 Pulse n'a pas pu vérifier cette action : son contrôle ${GRAVES[grave.garde]} est en panne (${grave.erreur}, ${grave.lieu}). ` +
        "Acceptez seulement si vous savez ce qu'elle fait. Pour préparer une demande d'aide : /pulse:get-help.",
    };
  if (!nouvelles.length) return null;
  const quoi = nouvelles.map((p) => `${NOMS[p.garde] || p.garde} (${p.erreur}, ${p.lieu})`).join(", ");
  return {
    message: `🔧 Pulse : contrôle en panne, ${quoi}. Le travail continue sans lui. Pour préparer une demande d'aide : /pulse:get-help.`,
    contexte: `Pulse – contrôle en panne : ${quoi}. Il n'a rien vérifié : ne présentez pas cette action comme contrôlée par lui.`,
  };
}

/** Les pannes notées depuis 7 jours, les plus anciennes d'abord. */
const recentes = (cwd) => lire(cwd).filter((l) => Date.now() - Date.parse(l.date) < JOURS * 86400000);

module.exports = { projetPulse, panne, aRisque, noter, reponse, recentes, NOMS };

if (require.main === module) {
  const liste = recentes(process.cwd());
  console.log(liste.length ? liste.map((l) => `panne: ${l.date.slice(0, 10)} · contrôle ${NOMS[l.garde] || l.garde} · ${l.erreur} · ${l.lieu} · Pulse ${l.version}`).join("\n") : "pannes: aucune");
}
