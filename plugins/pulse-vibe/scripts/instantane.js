#!/usr/bin/env node
// Pulse – instantané de l'état Git du dossier au début d'un tour, pour relever aussi les fichiers écrits sans Write ni Edit
// (commande du terminal, générateur, recette, formatage) : fin-de-tour.js contrôle les fichiers changés depuis l'instantané
// en plus de ceux que tour.js a notés.
//
// Instantané : HEAD et, pour chaque fichier modifié ou nouveau selon `git status` (fichiers ignorés exclus), l'empreinte
// Git de son contenu. Changés depuis : les fichiers dont l'empreinte diffère ou qui n'étaient pas listés, plus ceux des
// commits faits pendant le tour ; un fichier déjà modifié avant le tour et resté identique reste dehors (doctrine des
// hooks : seul le nouveau se signale). Au-delà de MAX_CHEMINS fichiers modifiés, l'instantané est partiel : rien n'est
// ajouté au relevé de tour.js.
// Rangé à côté du relevé de tour.js (dossier temporaire de la machine, jamais dans le projet), sous la même clé.
// Pris au début du tour (hook UserPromptSubmit : `--debut`, la session) ; à défaut, au premier appel d'outil de la clé
// (garde.js : un sous-agent qui écrit, ou un autre outil sans cet événement). Retiré quand le contrôle de fin de tour
// a fini (fin-de-tour.js), repris au tour suivant.
// Niveau (doctrine des hooks) : silencieux ; c'est fin-de-tour.js qui juge. Silencieux sur toute erreur.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const MAX_CHEMINS = 2000;
// Hors du relevé par le terminal : documents de la méthode (relevés par Write et Edit, avec leurs constats d'avant),
// fichiers d'essai, verrous de paquets et fichiers produits par les outils.
const HORS = /^(?:aidd_docs|docs|\.pulse|\.claude)\/|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|next-env\.d\.ts)$|(?:^|\/)drizzle\/meta\//;

function git(racine, args, entree) {
  const r = spawnSync("git", args, { cwd: racine, encoding: "utf8", input: entree, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return r.status === 0 ? r.stdout : null;
}

/** Les chemins modifiés ou nouveaux (renommés : le nouveau nom), hors supprimés ; null hors dépôt. */
function cheminsModifies(racine) {
  const brut = git(racine, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
  if (brut === null) return null;
  const champs = brut.split("\0");
  const chemins = [];
  for (let i = 0; i < champs.length; i++) {
    const e = champs[i];
    if (e.length < 4) continue;
    const xy = e.slice(0, 2);
    if (/R|C/.test(xy)) i++; // le nom d'origine suit
    if (xy.includes("D")) continue;
    chemins.push(e.slice(3));
  }
  return chemins;
}

/** Empreintes Git des fichiers (`git hash-object`), en un appel ; un chemin qui n'est pas un fichier est écarté. */
function empreintes(racine, chemins) {
  const fichiers = chemins.filter((f) => {
    try {
      return fs.lstatSync(path.join(racine, f)).isFile();
    } catch {
      return false;
    }
  });
  if (!fichiers.length) return {};
  const sortie = git(racine, ["hash-object", "--stdin-paths"], fichiers.join("\n") + "\n");
  if (sortie === null) return {};
  const blobs = sortie.split(/\r?\n/).filter(Boolean);
  return Object.fromEntries(fichiers.map((f, i) => [f, blobs[i] || ""]));
}

/** { head, fichiers: { chemin: empreinte }, partiel } ; null hors dépôt. */
function prendre(racine) {
  const chemins = cheminsModifies(racine);
  if (chemins === null) return null;
  const head = (git(racine, ["rev-parse", "--verify", "-q", "HEAD"]) || "").trim();
  if (chemins.length > MAX_CHEMINS) return { head, fichiers: {}, partiel: true };
  return { head, fichiers: empreintes(racine, chemins), partiel: false };
}

/** Les fichiers changés entre l'instantané et maintenant (relatifs à la racine, `/`), hors HORS ; [] si partiel. */
function changes(racine, avant) {
  if (!avant || avant.partiel) return [];
  const maintenant = prendre(racine);
  if (!maintenant || maintenant.partiel) return [];
  const resultat = new Set();
  for (const [f, h] of Object.entries(maintenant.fichiers)) if (avant.fichiers[f] !== h) resultat.add(f);
  // Commits faits pendant le tour : leurs fichiers ne sont plus listés par git status.
  if (avant.head && maintenant.head && avant.head !== maintenant.head) {
    const commits = git(racine, ["diff", "--name-only", "-z", "--no-renames", "--diff-filter=d", avant.head, maintenant.head]);
    for (const f of (commits || "").split("\0").filter(Boolean)) if (!(f in maintenant.fichiers)) resultat.add(f);
  }
  return [...resultat].filter((f) => !HORS.test(f)).sort();
}

const fichierDe = (entree, racine) => {
  const tour = require("./tour");
  const k = tour.cle(entree);
  return k ? path.join(tour.dossierEtat(racine), `${k}.instantane`) : null;
};

/** Écrit l'instantané de la clé de l'entrée ; `remplacer` : même s'il en existe un (début de tour). */
function ouvrir(entree, racine, { remplacer = false } = {}) {
  const f = fichierDe(entree, racine);
  if (!f || (!remplacer && fs.existsSync(f))) return false;
  const inst = prendre(racine);
  if (!inst) return false;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(inst));
  return true;
}

/** Les fichiers changés depuis l'instantané de la clé, ou [] sans instantané. */
function ecritsDepuis(entree, racine) {
  const f = fichierDe(entree, racine);
  if (!f) return [];
  let avant;
  try {
    avant = JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return [];
  }
  return changes(racine, avant);
}

/** Vrai quand la clé de l'entrée a un instantané. */
function existe(entree, racine) {
  const f = fichierDe(entree, racine);
  return Boolean(f && fs.existsSync(f));
}

function fermer(entree, racine) {
  const f = fichierDe(entree, racine);
  if (f) fs.rmSync(f, { force: true });
}

module.exports = { prendre, changes, ouvrir, existe, ecritsDepuis, fermer, HORS, MAX_CHEMINS };

// Hook UserPromptSubmit : `instantane.js --debut`, l'instantané de la session repris à chaque message de la personne.
if (require.main === module && process.argv[2] === "--debut") {
  try {
    const entree = JSON.parse(fs.readFileSync(0, "utf8"));
    const cwd = entree && entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    if (entree && require("./garde").projetPulse(cwd)) {
      const racine = require("./tour").racineGit(cwd);
      if (racine) ouvrir({ session_id: entree.session_id }, racine, { remplacer: true });
    }
  } catch {
    // silencieux
  }
}
