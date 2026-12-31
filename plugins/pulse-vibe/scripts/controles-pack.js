#!/usr/bin/env node
// Pulse – contrôles du code fournis par le pack de pile déclaré (contrat des packs : ligne « controles: <chemin d'un
// module Node> » de `pulse-pile-<id> info`). Le module du pack exporte constats(racine, fichier, contenu, { graves })
// → [{ gravite, ligne, code?, message }], comme defauts.js.
//
//   pulse-aidd note le chemin à chaque `pulse-aidd contexte` (il voit le bin/ des plugins) :
//     node controles-pack.js noter <chemin>     le garde dans l'état du projet (dossier des relevés de tour.js)
//
// Les hooks ne voient pas le bin/ des autres plugins : fin-de-tour.js relit ce chemin noté ; sans lui, il essaie
// `pulse-pile-<id> info` (outil dans le PATH, cas de pulseia). Pack absent, module illisible ou en erreur : aucun
// contrôle de pack ; `enPanne` reçoit l'erreur d'un contrôle qui plante (fin-de-tour.js la dit).
// Niveau des constats : celui que le pack donne à chaque règle (🔴 exiger, 🟠 informer), cité dans l'en-tête de son module.
// Module : moduleDuPack(racine), constatsDuPack(racine, fichier, contenu, { graves, nouveaux }), noter(racine, chemin).
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const NOTE = "pack-controles";
const ID = /^\*\*Pack de pile Pulse\*\* *: *([a-z0-9-]+)/m;

function packDeclare(racine) {
  try {
    return (ID.exec(fs.readFileSync(path.join(racine, "docs", "technical.md"), "utf8")) || [])[1] || "";
  } catch {
    return "";
  }
}

const fichierNote = (racine) => path.join(require("./tour").dossierEtat(racine), NOTE);

/** Garde le chemin du module du pack déclaré pour les hooks de ce projet. */
function noter(racine, chemin) {
  const id = packDeclare(racine);
  if (!id || !chemin || !fs.existsSync(chemin)) return false;
  fs.mkdirSync(path.dirname(fichierNote(racine)), { recursive: true });
  fs.writeFileSync(fichierNote(racine), JSON.stringify({ id, chemin: path.resolve(chemin) }));
  return true;
}

/** Le chemin donné par `pulse-pile-<id> info`, si l'outil est dans le PATH ; sinon "". */
function cheminParOutil(id, racine) {
  // Sous Windows, l'outil est un relais .cmd : passé par le shell, en une seule chaîne (id : [a-z0-9-] seulement).
  const options = { cwd: racine, encoding: "utf8", timeout: 5000, windowsHide: true };
  const r = process.platform === "win32" ? spawnSync(`pulse-pile-${id} info`, { ...options, shell: true }) : spawnSync(`pulse-pile-${id}`, ["info"], options);
  if (r.status !== 0 || !r.stdout) return "";
  return (/^controles: *(.+)$/m.exec(r.stdout) || [])[1]?.trim() || "";
}

const charges = new Map();
/** Le module de contrôles du pack déclaré, ou null. */
function moduleDuPack(racine) {
  const id = packDeclare(racine);
  if (!id) return null;
  if (charges.has(id)) return charges.get(id);
  let chemin = "";
  try {
    const note = JSON.parse(fs.readFileSync(fichierNote(racine), "utf8"));
    if (note.id === id && fs.existsSync(note.chemin)) chemin = note.chemin;
  } catch {
    // pas encore noté
  }
  if (!chemin) {
    chemin = cheminParOutil(id, racine);
    if (chemin) noter(racine, chemin);
  }
  let module = null;
  try {
    const m = chemin ? require(chemin) : null;
    module = m && typeof m.constats === "function" ? m : null;
  } catch {
    module = null;
  }
  charges.set(id, module);
  return module;
}

/** Le texte du fichier au dernier commit, ou null (fichier nouveau, hors Git). */
function versionCommitee(racine, fichier) {
  const r = spawnSync("git", ["show", `HEAD:${fichier.replace(/\\/g, "/")}`], { cwd: racine, encoding: "utf8", windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}

/**
 * Les constats du pack sur un fichier. { nouveaux: true } : sans ceux que la version du dernier commit avait déjà
 * (même règle, même texte de ligne) ; la fin de tour ne signale que ce que le tour a apporté.
 */
function constatsDuPack(racine, fichier, contenu, { graves = false, nouveaux = false, enPanne = null } = {}) {
  const module = moduleDuPack(racine);
  if (!module) return [];
  try {
    let res = module.constats(racine, fichier, contenu, { graves }) || [];
    if (nouveaux && res.length) {
      const avant = versionCommitee(racine, fichier);
      if (avant !== null) {
        const ligne = (texte, n) => (texte.split(/\r?\n/)[n - 1] || "").trim();
        const anciens = new Set(module.constats(racine, fichier, avant, { graves }).map((c) => `${c.code || c.message}\0${ligne(avant, c.ligne)}`));
        res = res.filter((c) => !anciens.has(`${c.code || c.message}\0${ligne(contenu, c.ligne)}`));
      }
    }
    return res;
  } catch (e) {
    if (enPanne) enPanne(e);
    return [];
  }
}

if (require.main === module) {
  const [action, chemin] = process.argv.slice(2);
  if (action === "noter") {
    try {
      const racine = require("./tour").racineGit(process.cwd()) || process.cwd();
      noter(racine, chemin);
    } catch {
      // une note manquée : le hook essaiera l'outil du pack
    }
  }
}

module.exports = { moduleDuPack, constatsDuPack, noter, packDeclare };
