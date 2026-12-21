// Pulse Next.js – module de visite du pack (contrat des packs : ligne « overview: » de `pulse-pile-next info`), lancé
// par `pulse-aidd overview` du cœur dans un processus à part (scripts/overview/pack.js du cœur).
//
// collecter({ racine, fichiers }) → { elements, fichiers, illisibles, dependances, complexite } : la base de données lue
// dans le dernier instantané de Drizzle (schema.js), puis ce que le code dit (code.js) et le graphe de ses imports
// (imports.js) ; au lot K, les dépendances (imports, paquets, groupes, code fourni par Pulse, règles du sens tirées de
// references/architecture.md par sens.js, écrans enveloppés par un layout ou proxy.ts pour `pulse-aidd impact`) et les fonctions les plus complexes ; les réglages (noms des variables
// d'environnement déclarées ou lues, jamais leurs valeurs : reglages.js).
// Lecture seule ; aucun fichier exécuté, aucune connexion. Plafonds : 2 000 fichiers de code lus, 200 Ko par fichier ;
// au-delà, le fichier est compté dans « illisibles » sans être lu. Chemins rendus relatifs au projet.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { lireSchema, tablesDuCode } = require("./schema");
const { lireCode } = require("./code");
const { Resolveur, lireTsconfig } = require("./imports");
const { estFourni, reglesDuPack } = require("./sens");
const { lireReglages } = require("./reglages");

const RECETTES = path.join(__dirname, "..", "..", "references", "recettes");
const SQUELETTES = [path.join(__dirname, "..", "..", "templates", "squelette"), path.join(__dirname, "..", "..", "templates", "squelette-variantes")];

/** Vrai si le fichier vient du squelette du pack sans changement (même chemin, même contenu, fins de ligne mises à part). */
function duSquelette(f, texte) {
  if (texte === null) return false;
  const net = (s) => s.replace(/\r\n/g, "\n").trim();
  const candidats = [path.join(SQUELETTES[0], f)];
  try {
    for (const axe of fs.readdirSync(SQUELETTES[1])) for (const v of fs.readdirSync(path.join(SQUELETTES[1], axe))) candidats.push(path.join(SQUELETTES[1], axe, v, f));
  } catch {}
  for (const c of candidats) {
    try {
      if (net(fs.readFileSync(c, "utf8")) === net(texte)) return true;
    } catch {}
  }
  return false;
}

let parRecette = null;
/** Les fichiers entiers des recettes (balise « <!-- fichier: <chemin> … --> » suivie d'un bloc), toutes variantes : chemin → contenus. */
function fichiersDesRecettes() {
  if (parRecette) return parRecette;
  parRecette = new Map();
  let dossiers = [];
  try {
    dossiers = fs.readdirSync(RECETTES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {}
  const motif = /<!--\s*fichier:\s*(\S+)[^\n]*-->\s*\n(`{3,})[^\n]*\n([\s\S]*?)\n\2[ \t]*(?:\n|$)/g;
  for (const d of dossiers) {
    for (const md of fs.readdirSync(path.join(RECETTES, d)).filter((x) => x.endsWith(".md"))) {
      const texte = fs.readFileSync(path.join(RECETTES, d, md), "utf8").replace(/\r\n/g, "\n");
      for (const m of texte.matchAll(motif)) parRecette.set(m[1], [...(parRecette.get(m[1]) || []), m[3].trim()]);
    }
  }
  return parRecette;
}

/** Vrai si le fichier a été posé tel quel par une recette du pack (même chemin, même contenu, fins de ligne mises à part). */
function deRecette(f, texte) {
  if (texte === null) return false;
  const net = texte.replace(/\r\n/g, "\n").trim();
  return (fichiersDesRecettes().get(f) || []).includes(net);
}

/** Ce que Next.js affiche dans un gabarit (layout, template) ou fait passer par proxy.ts, sans aucun import : { fichier: [fichiers] }. */
function enveloppes(fichiers) {
  const de = (noms) => fichiers.filter((f) => new RegExp(`^(src/)?app/(.*/)?(${noms})\\.[jt]sx?$`).test(f));
  const affiches = de("page|default|error|loading|not-found|layout|template");
  const adresses = de("page|route");
  const res = {};
  for (const f of fichiers) {
    const gabarit = /^((?:src\/)?app\/(?:.*\/)?)(?:layout|template)\.[jt]sx?$/.exec(f);
    const dessous = gabarit ? affiches.filter((p) => p !== f && p.startsWith(gabarit[1])) : /^(src\/)?proxy\.[jt]s$/.test(f) ? adresses : [];
    if (dessous.length) res[f] = dessous;
  }
  return res;
}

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
  const deja = new Map();
  const lire = (f) => {
    if (deja.has(f)) return deja.get(f);
    const texte = lireFichier(f);
    deja.set(f, texte);
    return texte;
  };
  const lireFichier = (f) => {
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
  const fourni = (f) => estFourni(f) || duSquelette(f, lire(f)) || deRecette(f, lire(f));
  const code = lireCode(fichiers, { lire, resolveur, tables: variables, fourni });
  return {
    elements: [...schema.elements, ...code.elements, ...lireReglages(fichiers, { lire })],
    fichiers: code.fichiers,
    illisibles: [...new Set([...schema.illisibles, ...illisibles, ...code.illisibles])],
    dependances: { ...code.dependances, sens: reglesDuPack(), enveloppes: enveloppes(fichiers) },
    complexite: code.complexite,
  };
}

module.exports = { collecter, deRecette, enveloppes };
