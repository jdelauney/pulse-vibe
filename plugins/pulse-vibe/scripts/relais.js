#!/usr/bin/env node
// Pulse – passage de relais quand une conversation est effacée (/clear) ou compactée, dans un projet Pulse.
//
// Une conversation longue relit tout à chaque réponse : repartir d'une conversation neuve à chaque nouvelle tâche coûte
// bien moins, à condition de ne rien perdre du fil. Ce script redonne le fil, lu à la fin de la transcription de
// Claude Code (TAIL_OCTETS au plus, jamais en entier) :
//   --fin         hook SessionEnd : après un /clear (reason « clear »), note quelle conversation vient de finir
//                 (plusieurs conversations peuvent tourner dans un même dossier : la plus récente n'est pas forcément elle) ;
//   --debut       hook SessionStart (clear, compact) : les derniers messages de la personne, la fin de la dernière
//                 réponse, les fichiers modifiés et les dernières commandes, sous sa part de texte (texte-hook.js) ;
//                 après un /clear, la conversation notée par --fin il y a moins de NOTE_S secondes ; après une
//                 compaction, la conversation elle-même ;
//   --compaction  hook PreCompact : demande un résumé court (sa sortie s'ajoute aux instructions du résumé), puisque
//                 le plan, la mémoire, Git et la carte de --debut redonnent le reste.
// Silencieux hors d'un projet Pulse et sur toute erreur : la session continue comme sans lui.
// Module : carte(fin, racine) → texte ; finDeConversation(chemin) → { dits, reponse, fichiers, commandes }.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const TAIL_OCTETS = 8 * 1024 * 1024;
const DITS = 3;
const DIT_MAX = 400;
const REPONSE_MAX = 700;
const FICHIERS = 12;
const COMMANDES = 5;
const COMMANDE_MAX = 140;
const NOTE_S = 300;

const RESUME_COURT =
  "Projet Pulse : gardez ce résumé court, environ 1 500 jetons : la demande et la commande Pulse en cours, les décisions prises et leur raison, " +
  "ce qui est fait et ce qui reste, et les noms exacts utiles pour continuer (fichiers, fonctions, commandes, messages d'erreur, numéros d'US et de tâche). " +
  "Laissez de côté le contenu des fichiers et les longues sorties : le plan (aidd_docs/tasks/), la mémoire (aidd_docs/memory/) et Git gardent l'état, " +
  "et Pulse redonne après la compaction les derniers messages de la personne, la fin de la dernière réponse, les fichiers modifiés et les dernières commandes.";

/** Dossier des notes de tous les projets (dossier temporaire de la machine, jamais dans un projet). */
const baseNotes = () => process.env.PULSE_RELAIS_DIR || path.join(os.tmpdir(), "pulse-relais");

/** Dossier des notes d'un projet. */
function dossierNotes(racine) {
  const base = baseNotes();
  const brut = String(racine).replace(/\\/g, "/");
  const nom = process.platform === "win32" ? brut.toLowerCase() : brut;
  return path.join(base, crypto.createHash("sha1").update(nom).digest("hex").slice(0, 16));
}

/** Les dernières lignes complètes d'un fichier (max octets au plus), lues depuis la fin. */
function finDeFichier(chemin, max = TAIL_OCTETS) {
  const fd = fs.openSync(chemin, "r");
  try {
    const taille = fs.fstatSync(fd).size;
    const debut = Math.max(0, taille - max);
    const tampon = Buffer.alloc(taille - debut);
    fs.readSync(fd, tampon, 0, tampon.length, debut);
    let texte = tampon.toString("utf8");
    if (debut > 0) texte = texte.slice(texte.indexOf("\n") + 1);
    return texte;
  } finally {
    fs.closeSync(fd);
  }
}

const couper = (texte, max, depuisLaFin = false) => {
  if (texte.length <= max) return texte;
  return depuisLaFin ? `…${texte.slice(texte.length - max + 1)}` : `${texte.slice(0, max - 1)}…`;
};
const uneLigne = (texte) => texte.replace(/\s+/g, " ").trim();

/** Les mots de la personne dans un message : commandes « /nom arguments », blocs ajoutés par l'outil retirés. */
function motsDeLaPersonne(contenu) {
  const parties = typeof contenu === "string" ? [contenu] : Array.isArray(contenu) ? contenu.filter((p) => p && p.type === "text").map((p) => String(p.text || "")) : [];
  if (Array.isArray(contenu) && contenu.some((p) => p && p.type === "image")) parties.push("[une image]");
  const texte = parties
    .join(" ")
    .replace(/<command-name>([^<]*)<\/command-name>\s*(?:<command-args>([^<]*)<\/command-args>)?/g, (_, nom, args) => ` ${nom.trim()} ${(args || "").trim()} `)
    .replace(/<([a-zA-Z][\w-]*)\b[^>]*>[\s\S]*?<\/\1>/g, " ");
  return uneLigne(texte);
}

/** Ce que dit la fin d'une conversation : { dits, reponse, fichiers, commandes }. */
function finDeConversation(chemin) {
  const dits = [];
  let reponse = "";
  const fichiers = [];
  const commandes = [];
  for (const ligne of finDeFichier(chemin).split("\n")) {
    let o;
    try {
      o = JSON.parse(ligne);
    } catch {
      continue;
    }
    if (!o || o.isSidechain || o.isMeta || o.isCompactSummary || !o.message) continue;
    if (o.type === "user") {
      const mots = motsDeLaPersonne(o.message.content);
      if (mots && !/^\/(clear|compact)\b/.test(mots)) dits.push(couper(mots, DIT_MAX));
    } else if (o.type === "assistant" && Array.isArray(o.message.content)) {
      const texte = o.message.content.filter((p) => p.type === "text").map((p) => p.text || "").join("\n").trim();
      if (texte) reponse = texte;
      for (const p of o.message.content) {
        if (p.type !== "tool_use" || !p.input) continue;
        if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(p.name)) {
          const f = p.input.file_path || p.input.notebook_path;
          if (f) fichiers.push(String(f));
        } else if ((p.name === "Bash" || p.name === "PowerShell") && p.input.command) commandes.push(couper(uneLigne(String(p.input.command)), COMMANDE_MAX));
      }
    }
  }
  const recents = (liste, n) => [...new Set(liste.reverse())].slice(0, n).reverse();
  return { dits: dits.slice(-DITS), reponse: couper(reponse, REPONSE_MAX, true), fichiers: recents(fichiers, FICHIERS), commandes: commandes.slice(-COMMANDES) };
}

/** Le texte « où vous en étiez » ; vide quand la fin de conversation ne dit rien. */
function carte(fin, racine, { source = "clear", transcription = "" } = {}) {
  const lignes = [];
  const relatif = (f) => {
    const r = path.relative(racine, f);
    return r && !r.startsWith("..") && !path.isAbsolute(r) ? r.replace(/\\/g, "/") : f;
  };
  if (fin.dits.length) lignes.push("Derniers messages de la personne :", ...fin.dits.map((d) => `- « ${d} »`));
  if (fin.reponse) lignes.push("Fin de la dernière réponse :", fin.reponse);
  if (fin.fichiers.length) lignes.push(`Fichiers modifiés : ${fin.fichiers.map(relatif).join(", ")}`);
  if (fin.commandes.length) lignes.push("Dernières commandes :", ...fin.commandes.map((c) => `- \`${c}\``));
  if (!lignes.length) return "";
  const titre =
    source === "compact"
      ? "Pulse – le fil de la conversation avant sa compaction :"
      : "Pulse – la conversation précédente a été effacée par /clear ; voici où elle en était :";
  const suite = `Partez de là sans le répéter à la personne. Un détail manque : cherchez-le (Grep) dans la transcription ${transcription}, sans la lire en entier.`;
  const { borner, PART_RELAIS } = require("./texte-hook");
  return borner([titre, ...lignes, suite].join("\n"), PART_RELAIS);
}

function lireEntree() {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8")) || {};
  } catch {
    return {};
  }
}

function racineProjet(entree) {
  const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.env.CLAUDE_PROJECT_DIR || process.cwd();
  if (!require("./garde").projetPulse(cwd)) return null;
  return require("./tour").racineGit(cwd) || cwd;
}

function principal(mode) {
  const entree = lireEntree();
  const racine = racineProjet(entree);
  if (!racine) return;
  const note = path.join(dossierNotes(racine), "clear.json");
  if (mode === "--compaction") {
    process.stdout.write(`${RESUME_COURT}\n`);
  } else if (mode === "--fin") {
    if (entree.reason !== "clear" || !entree.transcript_path) return;
    fs.mkdirSync(path.dirname(note), { recursive: true });
    fs.writeFileSync(note, JSON.stringify({ transcription: entree.transcript_path, session: entree.session_id || "", a: Date.now() }));
  } else if (mode === "--debut") {
    let transcription = "";
    if (entree.source === "compact") transcription = entree.transcript_path || "";
    else if (entree.source === "clear") {
      let n = null;
      try {
        n = JSON.parse(fs.readFileSync(note, "utf8"));
        fs.unlinkSync(note);
      } catch {
        return;
      }
      if (!n || Date.now() - Number(n.a) > NOTE_S * 1000 || n.session === entree.session_id) return;
      transcription = n.transcription;
    }
    if (!transcription || !fs.existsSync(transcription)) return;
    const texte = carte(finDeConversation(transcription), racine, { source: entree.source, transcription });
    if (texte) process.stdout.write(`${texte}\n`);
  }
}

if (require.main === module) {
  try {
    principal(process.argv[2]);
  } catch {
    // Un relais impossible ne doit jamais gêner la session.
  }
}

module.exports = { finDeFichier, carte, finDeConversation, motsDeLaPersonne, baseNotes, dossierNotes, RESUME_COURT };
