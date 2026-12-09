// Pulse – le dossier de la visite (/pulse:overview) : la page préécrite du plugin et ses données.
//
// Dossier : `git rev-parse --path-format=absolute --git-path pulse-overview` (propre à chaque dossier de travail, rien de
// visible dans le projet) ; hors dépôt Git, <dossier temporaire>/pulse-overview-<empreinte du chemin du projet>.
//   index.html, overview.css, overview.js, vues/*.js   recopiés depuis skills/overview/assets/page/ (fichiers obsolètes retirés)
//   donnees/inventaire.json   faits relevés (collecter.js)
//   donnees/vues.json         vues rédigées (lot C ; { "vues": [] } en attendant)
//   donnees/donnees.js        window.PULSE_OVERVIEW = { meta, inventaire, vues } : chargé par <script>, car un fetch
//                             de fichier JSON est refusé quand la page est ouverte depuis le disque (file://).
// Écritures atomiques (fichier temporaire puis renommage) : la page qui relit donnees.js ne lit jamais un fichier à moitié écrit.
//
// meta.ouvrir (facultatif) : l'élément sur lequel la page s'ouvre quand son adresse ne dit rien (/pulse:overview US-XXX).
// Module : dossierVisite(racine), ecrireInventaire(dossier, inventaire), construire(racine, { fini, ouvrir }), PAGE.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const PAGE = path.join(__dirname, "..", "..", "skills", "overview", "assets", "page");

/** { dossier, git } : le dossier de la visite du projet, et s'il est dans le dossier Git. */
function dossierVisite(racine) {
  const r = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-path", "pulse-overview"], { cwd: racine, encoding: "utf8", windowsHide: true });
  if (!r.error && r.status === 0 && r.stdout.trim()) return { dossier: path.resolve(r.stdout.trim()), git: true };
  const empreinte = crypto.createHash("sha1").update(path.resolve(racine)).digest("hex").slice(0, 10);
  return { dossier: path.join(os.tmpdir(), `pulse-overview-${empreinte}`), git: false };
}

function ecrireAtomique(fichier, contenu) {
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const temporaire = `${fichier}.${process.pid}.tmp`;
  fs.writeFileSync(temporaire, contenu);
  fs.renameSync(temporaire, fichier);
}

/** Recopie la page du plugin ; retire les fichiers de page qui n'y sont plus (donnees/ est gardé). */
function copierPage(dossier) {
  const attendus = new Set();
  const copier = (source, cible, rel) => {
    for (const e of fs.readdirSync(source, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) copier(path.join(source, e.name), path.join(cible, e.name), r);
      else {
        attendus.add(r);
        ecrireAtomique(path.join(cible, e.name), fs.readFileSync(path.join(source, e.name)));
      }
    }
  };
  copier(PAGE, dossier, "");
  const nettoyer = (cible, rel) => {
    for (const e of fs.readdirSync(cible, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (!rel && e.name === "donnees") continue;
      if (e.isDirectory()) nettoyer(path.join(cible, e.name), r);
      else if (!attendus.has(r)) fs.rmSync(path.join(cible, e.name), { force: true });
    }
  };
  nettoyer(dossier, "");
}

/** Écrit donnees/inventaire.json. */
function ecrireInventaire(dossier, inventaire) {
  ecrireAtomique(path.join(dossier, "donnees", "inventaire.json"), `${JSON.stringify(inventaire, null, 1)}\n`);
}

const lireJson = (f, defaut) => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return defaut;
  }
};

/** Le texte de donnees.js : un JSON sûr dans une balise <script> (« < », U+2028 et U+2029 échappés). */
function texteDonnees(donnees) {
  const json = JSON.stringify(donnees).replace(/</g, "\\u003c").replace(new RegExp(String.fromCharCode(0x2028), "g"), "\\u2028").replace(new RegExp(String.fromCharCode(0x2029), "g"), "\\u2029");
  return `window.PULSE_OVERVIEW = ${json};\n`;
}

/** Recopie la page et écrit donnees.js à partir des JSON du dossier. Rend { dossier, page, git, inventaire }. */
function construire(racine, { fini = true, ouvrir = "" } = {}) {
  const { dossier, git } = dossierVisite(racine);
  fs.mkdirSync(dossier, { recursive: true });
  copierPage(dossier);
  const inventaire = lireJson(path.join(dossier, "donnees", "inventaire.json"), { meta: {}, elements: [] });
  const fichierVues = path.join(dossier, "donnees", "vues.json");
  if (!fs.existsSync(fichierVues)) ecrireAtomique(fichierVues, '{ "vues": [] }\n');
  const vues = lireJson(fichierVues, { vues: [] });
  inventaire.meta = { ...(inventaire.meta || {}), etat: fini ? "fini" : "redaction" };
  if (ouvrir) inventaire.meta.ouvrir = ouvrir;
  else delete inventaire.meta.ouvrir;
  ecrireAtomique(path.join(dossier, "donnees", "donnees.js"), texteDonnees({ meta: inventaire.meta, inventaire: inventaire.elements || [], vues: vues.vues || [] }));
  return { dossier, page: path.join(dossier, "index.html"), git, inventaire };
}

module.exports = { dossierVisite, ecrireInventaire, ecrireAtomique, lireJson, construire, texteDonnees, PAGE };
