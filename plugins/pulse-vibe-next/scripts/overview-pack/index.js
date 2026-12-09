// Pulse Next.js – module de visite du pack (contrat des packs : ligne « overview: » de `pulse-pile-next info`), lancé
// par `pulse-aidd overview` du cœur dans un processus à part (scripts/overview/pack.js du cœur).
//
// collecter({ racine, fichiers }) → { elements, fichiers, illisibles } : la base de données lue dans le dernier
// instantané de Drizzle (schema.js), puis ce que le code dit (code.js) et le graphe de ses imports (imports.js).
// Lecture seule ; aucun fichier exécuté, aucune connexion. Plafonds : 2 000 fichiers de code lus, 200 Ko par fichier ;
// au-delà, le fichier est compté dans « illisibles » sans être lu. Chemins rendus relatifs au projet.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { lireSchema, tablesDuCode } = require("./schema");
const { lireCode } = require("./code");
const { Resolveur, lireTsconfig } = require("./imports");

const FICHIERS_MAX = 2000;
const TAILLE_MAX = 200 * 1024;

/** La date d'un fichier : son dernier commit, ou maintenant s'il est modifié et pas encore enregistré. */
function datesGit(racine) {
  const modifies = new Set();
  const r = spawnSync("git", ["status", "--porcelain", "-z", "--untracked-files=all"], { cwd: racine, encoding: "utf8", windowsHide: true });
  if (!r.error && r.status === 0) for (const l of r.stdout.split("\0")) if (l.length > 3) modifies.add(l.slice(3));
  const cache = new Map();
  return (f) => {
    if (cache.has(f)) return cache.get(f);
    let d;
    if (modifies.has(f)) {
      try {
        d = fs.statSync(path.join(racine, f)).mtimeMs / 1000;
      } catch {
        d = Date.now() / 1000;
      }
    } else {
      const g = spawnSync("git", ["log", "-1", "--format=%ct", "--", f], { cwd: racine, encoding: "utf8", windowsHide: true });
      d = Number((g.stdout || "").trim()) || 0;
    }
    cache.set(f, d);
    return d;
  };
}

function collecter({ racine, fichiers = [] }) {
  const illisibles = [];
  let lus = 0;
  const lire = (f) => {
    const p = path.join(racine, f);
    try {
      const taille = fs.statSync(p).size;
      if (taille > TAILLE_MAX) {
        illisibles.push(`${f} (plus de 200 Ko)`);
        return null;
      }
      if (/\.(ts|tsx|js|jsx|mjs|mts)$/.test(f) && ++lus > FICHIERS_MAX) {
        if (lus === FICHIERS_MAX + 1) illisibles.push(`code au-delà de ${FICHIERS_MAX} fichiers, non lu`);
        return null;
      }
      return fs.readFileSync(p, "utf8");
    } catch {
      return null;
    }
  };
  const schema = lireSchema(racine, fichiers, { lire, dateDe: datesGit(racine) });
  const variables = new Map([...tablesDuCode(fichiers, lire)].filter(([, t]) => t.variable).map(([nom, t]) => [t.variable, nom]));
  const resolveur = new Resolveur(fichiers, lireTsconfig(fichiers.includes("tsconfig.json") ? lire("tsconfig.json") : null));
  const code = lireCode(fichiers, { lire, resolveur, tables: variables });
  return { elements: [...schema.elements, ...code.elements], fichiers: code.fichiers, illisibles: [...new Set([...schema.illisibles, ...illisibles, ...code.illisibles])] };
}

module.exports = { collecter };
