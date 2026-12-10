// Pulse Next.js – le graphe des imports de la visite (/pulse:overview) : chaque fichier du code et les fichiers du
// projet qu'il importe, alias de tsconfig.json compris (@app/*, @src/* ; commentaires JSONC tolérés).
// Chemins relatifs résolus avec leurs extensions (.ts, .tsx, .js, .jsx, .mjs) et index ; un paquet (react, zod…) ou un
// chemin introuvable est compté, sans erreur.
//
// Module : Resolveur (new Resolveur(fichiers, tsconfig).resoudre(depuis, source) → chemin ou null ; .paquet(source) → nom
// du paquet ou null), lireTsconfig(texte).
"use strict";

const path = require("path");

const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".mts", "/index.ts", "/index.tsx", "/index.js"];

/** tsconfig.json lu malgré ses commentaires et ses virgules finales ; null s'il reste illisible. */
function lireTsconfig(texte) {
  if (!texte) return null;
  let sans = "";
  let dansChaine = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (dansChaine) {
      sans += c;
      if (c === "\\") sans += texte[++i] || "";
      else if (c === '"') dansChaine = false;
      continue;
    }
    if (c === '"') (dansChaine = true), (sans += c);
    else if (c === "/" && texte[i + 1] === "/") while (i < texte.length && texte[i] !== "\n") i++;
    else if (c === "/" && texte[i + 1] === "*") {
      const j = texte.indexOf("*/", i + 2);
      i = j < 0 ? texte.length : j + 1;
    } else sans += c;
  }
  try {
    return JSON.parse(sans.replace(/,(\s*[}\]])/g, "$1"));
  } catch {
    return null;
  }
}

class Resolveur {
  constructor(fichiers, tsconfig) {
    this.fichiers = new Set(fichiers);
    const o = (tsconfig && tsconfig.compilerOptions) || {};
    const base = o.baseUrl ? path.posix.normalize(o.baseUrl) : ".";
    this.alias = Object.entries(o.paths || {}).map(([motif, cibles]) => ({
      prefixe: motif.replace(/\*$/, ""),
      joker: motif.endsWith("*"),
      cibles: (cibles || []).map((c) => path.posix.join(base, c).replace(/\*$/, "")),
    }));
  }

  existe(chemin) {
    const net = path.posix.normalize(chemin).replace(/^\.\//, "");
    for (const e of EXTENSIONS) if (this.fichiers.has(net + e)) return net + e;
    // Import « .js » d'un fichier TypeScript.
    if (/\.js$/.test(net)) for (const e of [".ts", ".tsx"]) if (this.fichiers.has(net.replace(/\.js$/, e))) return net.replace(/\.js$/, e);
    return null;
  }

  /** Le fichier du projet importé par « source » depuis « depuis », ou null (paquet, introuvable). */
  resoudre(depuis, source) {
    if (source.startsWith(".")) return this.existe(path.posix.join(path.posix.dirname(depuis), source));
    for (const a of this.alias) {
      if (a.joker ? !source.startsWith(a.prefixe) : source !== a.prefixe) continue;
      const reste = a.joker ? source.slice(a.prefixe.length) : "";
      for (const c of a.cibles) {
        const f = this.existe(c + reste);
        if (f) return f;
      }
    }
    return null;
  }

  /** Le nom du paquet importé par « source » (« next/cache » → « next », « @x/y/z » → « @x/y »), ou null : chemin
   * relatif ou alias du projet. */
  paquet(source) {
    if (!source || source.startsWith(".") || source.startsWith("/")) return null;
    if (this.alias.some((a) => (a.joker ? source.startsWith(a.prefixe) : source === a.prefixe))) return null;
    const parties = source.split("/");
    return source.startsWith("@") ? parties.slice(0, 2).join("/") : parties[0];
  }
}

module.exports = { Resolveur, lireTsconfig };
