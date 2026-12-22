// Pulse – le graphe des imports pour le lecteur commun de la visite : pour chaque fichier, les fichiers du projet
// qu'il utilise, et les paquets extérieurs qu'il importe. Lu sur le code nettoyé (un import en commentaire ne compte
// pas). Chaque langage suit sa règle :
//   JavaScript, TypeScript, Vue, Svelte, Astro : chemins relatifs, alias de tsconfig.json / jsconfig.json (paths, à
//     tout niveau) et de vite.config, « @/ » et « ~/ » vers src/ ; extensions et index essayés ; import type noté ;
//   Python : imports relatifs (points) et absolus, cherchés par la fin de leur chemin (a.b.c → …/a/b/c.py ou
//     …/a/b/c/__init__.py) ;
//   Rust : « mod x; », « use crate::… / super:: / self:: » (groupes { } compris), chemins crate::… écrits dans le code,
//     crates du même espace de travail (Cargo.toml) ;
//   Go : paquets du module (go.mod) → les fichiers de leur dossier ;
//   Java, Kotlin, Scala, Groovy : « import a.b.C » → le fichier de la classe C du paquet a.b (a.b.* : les fichiers du
//     paquet dont le code nomme un type) ;
//   C# : « using A.B; » → les fichiers de l'espace de noms A.B qui déclarent un type que le code nomme ;
//   PHP : « use A\B\C » (autoload psr-4 de composer.json, sinon fin du chemin), require/include ;
//   Ruby : require_relative, require ; C, C++, Objective-C : #include "…" ; Dart : import, export, part (package:
//   du projet → lib/) ; Lua : require ; Elixir : alias, import, use, require (defmodule) ; Haskell : import ;
//   Shell, PowerShell : source et « . » ; CSS, SCSS, Less : @import, @use ; HTML : <script src>, <link href>.
// Les langages où un fichier voit ceux de son paquet sans import (C#, Java, Kotlin, Scala, Swift, Go) gagnent aussi
// un lien vers le fichier qui déclare un type (ou, en Go, une fonction du même dossier) que le code nomme, quand ce nom
// n'est déclaré qu'une fois.
//
// Module : new Imports(fichiers, { lire }) ; .preparer(f, langage, texte, nettoye) (premier passage : déclarations) ;
// .lire(f, langage, texte, nettoye) → { liens: [{ vers, ligne, types? }], paquets: [{ nom, ligne }] } ;
// .parNom(lus) (second passage, liens implicites) → { fichier: [{ vers, ligne }] }.
"use strict";

const path = require("path");
const { fermante } = require("./structure");

const P = path.posix;
const EXT_JS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".mts", ".cjs", ".vue", ".svelte", ".astro", ".json", "/index.ts", "/index.tsx", "/index.js", "/index.jsx", "/index.mjs"];
const IMPLICITES = { csharp: "dotnet", java: "jvm", kotlin: "jvm", scala: "jvm", groovy: "jvm", swift: "swift", go: "go" };

/** Le JSON d'un fichier de réglages qui tolère commentaires et virgules finales ; null s'il reste illisible. */
function jsonSouple(texte) {
  if (!texte) return null;
  let sans = "";
  let dansChaine = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (dansChaine) {
      sans += c;
      if (c === "\\") sans += texte[++i] || "";
      else if (c === '"') dansChaine = false;
    } else if (c === '"') (dansChaine = true), (sans += c);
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

/** « use a::{b, c::{d, e}, f as g} » → ["a::b", "a::c::d", "a::c::e", "a::f"]. */
function developperUse(texte, prefixe = "") {
  const res = [];
  let n = 0;
  let courant = "";
  const morceaux = [];
  for (const c of texte) {
    if (c === "{") n++;
    else if (c === "}") n--;
    if (c === "," && n === 0) (morceaux.push(courant), (courant = ""));
    else courant += c;
  }
  morceaux.push(courant);
  for (const brut of morceaux) {
    const m = brut.replace(/\s+as\s+\w+\s*$/, "").replace(/\s+/g, "");
    if (!m) continue;
    const accolade = m.indexOf("{");
    if (accolade >= 0) res.push(...developperUse(m.slice(accolade + 1, m.lastIndexOf("}")), prefixe + m.slice(0, accolade)));
    else res.push(prefixe + m);
  }
  return res;
}

class Imports {
  constructor(fichiers, { lire }) {
    this.fichiers = fichiers;
    this.ensemble = new Set(fichiers);
    this.lireFichier = lire;
    this.parBase = new Map();
    for (const f of fichiers) {
      const b = P.basename(f);
      if (!this.parBase.has(b)) this.parBase.set(b, []);
      this.parBase.get(b).push(f);
    }
    this.paquetsJvm = new Map(); // paquet → fichiers
    this.fqn = new Map(); // a.b.C → fichier
    this.espaces = new Map(); // espace de noms C# → fichiers
    this.modulesElixir = new Map(); // A.B → fichier
    this.declares = new Map(); // nom de type → Set(fichiers), par famille de langage
    this.utilises = new Map(); // fichier → { famille, code, ligneDe }
    this.nomsDe = new Map(); // fichier → Set(types qu'il déclare)
    this._alias = null;
    this._crates = null;
    this._goMods = null;
    this._psr4 = null;
    this._dart = null;
  }

  texteDe(f) {
    try {
      return this.lireFichier(f);
    } catch {
      return null;
    }
  }

  /** Le fichier du projet parmi « base + extension », ou null. */
  existe(base, extensions = [""]) {
    const net = P.normalize(base).replace(/^\.\//, "").replace(/^\/+/, "");
    if (net.startsWith("..")) return null;
    for (const e of extensions) if (this.ensemble.has(net + e)) return net + e;
    return null;
  }

  /** Le fichier dont le chemin finit par « cible » ; plusieurs : le plus proche de « depuis ». */
  parFin(cible, depuis) {
    const net = cible.replace(/^\/+/, "");
    const candidats = (this.parBase.get(P.basename(net)) || []).filter((f) => f === net || f.endsWith(`/${net}`));
    if (candidats.length <= 1) return candidats[0] || null;
    const commun = (f) => {
      const a = P.dirname(depuis).split("/");
      const b = f.split("/");
      let n = 0;
      while (n < a.length && a[n] === b[n]) n++;
      return n;
    };
    return candidats.sort((x, y) => commun(y) - commun(x) || x.length - y.length)[0];
  }

  // --- Réglages lus à la demande ---------------------------------------------------------------------------------

  /** Alias des imports JavaScript : [{ dossier, prefixe, joker, cibles }]. */
  alias() {
    if (this._alias) return this._alias;
    this._alias = [];
    for (const f of this.fichiers.filter((x) => /(^|\/)(tsconfig[\w.-]*|jsconfig)\.json$/.test(x))) {
      const o = (jsonSouple(this.texteDe(f)) || {}).compilerOptions || {};
      const dossier = P.dirname(f) === "." ? "" : P.dirname(f);
      const base = P.join(dossier, o.baseUrl || ".");
      for (const [motif, cibles] of Object.entries(o.paths || {})) {
        this._alias.push({ dossier, prefixe: motif.replace(/\*$/, ""), joker: motif.endsWith("*"), cibles: (cibles || []).map((c) => P.join(base, c).replace(/\*$/, "")) });
      }
      if (o.baseUrl) this._alias.push({ dossier, prefixe: "", joker: true, cibles: [base + "/"] });
    }
    for (const f of this.fichiers.filter((x) => /(^|\/)(vite|vitest|astro|svelte|nuxt)\.config\.[cm]?[jt]s$/.test(x))) {
      const dossier = P.dirname(f) === "." ? "" : P.dirname(f);
      for (const m of (this.texteDe(f) || "").matchAll(/["']?([@~#$][\w/-]*)["']?\s*:\s*(?:(?:path|url|nodePath)\.)?(?:resolve|join|fileURLToPath)?\(?[^"'\n]*["']\.?\/?([\w./-]+)["']/g)) {
        this._alias.push({ dossier, prefixe: m[1].endsWith("/") ? m[1] : `${m[1]}/`, joker: true, cibles: [`${P.join(dossier, m[2])}/`] });
      }
    }
    return this._alias;
  }

  /** Crates Rust de l'espace de travail : [{ nom, racine (dossier src/) }]. */
  crates() {
    if (this._crates) return this._crates;
    this._crates = [];
    for (const f of this.fichiers.filter((x) => /(^|\/)Cargo\.toml$/.test(x))) {
      const t = this.texteDe(f) || "";
      const nom = (/\[(?:package|lib)\][^[]*?\bname\s*=\s*"([^"]+)"/.exec(t) || [])[1];
      const dossier = P.dirname(f) === "." ? "" : P.dirname(f);
      const lib = (/\[lib\][^[]*?\bpath\s*=\s*"([^"]+)"/.exec(t) || [])[1];
      const racine = lib ? P.dirname(P.join(dossier, lib)) : P.join(dossier, "src");
      this._crates.push({ nom: nom ? nom.replace(/-/g, "_") : null, racine, dossier });
    }
    // Le plus profond d'abord : un fichier appartient à la crate la plus proche.
    this._crates.sort((a, b) => b.dossier.length - a.dossier.length);
    return this._crates;
  }

  goMods() {
    if (this._goMods) return this._goMods;
    this._goMods = this.fichiers.filter((x) => /(^|\/)go\.mod$/.test(x)).map((f) => ({ module: (/^module\s+(\S+)/m.exec(this.texteDe(f) || "") || [])[1], dossier: P.dirname(f) === "." ? "" : P.dirname(f) })).filter((m) => m.module);
    return this._goMods;
  }

  psr4() {
    if (this._psr4) return this._psr4;
    this._psr4 = [];
    for (const f of this.fichiers.filter((x) => /(^|\/)composer\.json$/.test(x))) {
      const j = jsonSouple(this.texteDe(f)) || {};
      const dossier = P.dirname(f) === "." ? "" : P.dirname(f);
      for (const bloc of [j.autoload, j["autoload-dev"]]) for (const [prefixe, cibles] of Object.entries((bloc || {})["psr-4"] || {})) for (const c of [].concat(cibles)) this._psr4.push({ prefixe, dossier: P.join(dossier, c) });
    }
    return this._psr4;
  }

  dart() {
    if (this._dart) return this._dart;
    this._dart = this.fichiers.filter((x) => /(^|\/)pubspec\.yaml$/.test(x)).map((f) => ({ nom: (/^name:\s*(\S+)/m.exec(this.texteDe(f) || "") || [])[1], dossier: P.dirname(f) === "." ? "" : P.dirname(f) })).filter((d) => d.nom);
    return this._dart;
  }

  // --- Premier passage : ce que chaque fichier déclare ----------------------------------------------------------

  preparer(f, l, texte, n) {
    const famille = IMPLICITES[l.id];
    if (["java", "kotlin", "scala", "groovy"].includes(l.id)) {
      const paquet = (/^\s*package\s+([\w.]+)/m.exec(n.code) || [])[1] || "";
      if (!this.paquetsJvm.has(paquet)) this.paquetsJvm.set(paquet, []);
      this.paquetsJvm.get(paquet).push(f);
      this.fqn.set(`${paquet ? `${paquet}.` : ""}${P.basename(f).replace(/\.\w+$/, "")}`, f);
    }
    if (l.id === "csharp") {
      for (const m of n.code.matchAll(/\bnamespace\s+([\w.]+)/g)) {
        if (!this.espaces.has(m[1])) this.espaces.set(m[1], []);
        this.espaces.get(m[1]).push(f);
      }
    }
    if (l.id === "elixir") for (const m of n.code.matchAll(/\bdefmodule\s+([\w.]+)/g)) this.modulesElixir.set(m[1], f);
    if (famille) {
      const noms = new Set();
      for (const m of n.code.matchAll(/\b(?:class|struct|interface|enum|record|protocol|actor|object|trait|typealias)\s+([A-Z]\w{2,})/g)) noms.add(m[1]);
      if (l.id === "go") for (const m of n.code.matchAll(/^(?:type\s+(\w{3,})|func\s+(?:\([^)]*\)\s*)?(\w{3,}))/gm)) noms.add(m[1] || m[2]);
      this.nomsDe.set(f, noms);
      for (const nom of noms) {
        const cle = `${famille}:${nom}`;
        if (!this.declares.has(cle)) this.declares.set(cle, new Set());
        this.declares.get(cle).add(f);
      }
      this.utilises.set(f, { famille, code: n.code, ligneDe: n.ligneDe });
    }
  }

  // --- Second passage : les imports écrits ----------------------------------------------------------------------

  lire(f, l, texte, n) {
    const liens = [];
    const paquets = [];
    const lier = (vers, pos, types) => {
      if (vers && vers !== f) liens.push(types ? { vers, ligne: n.ligneDe(pos), types: true } : { vers, ligne: n.ligneDe(pos) });
    };
    const paquet = (nom, pos) => nom && paquets.push({ nom, ligne: n.ligneDe(pos) });
    // Une expression sur le texte d'origine, gardée seulement si son début est du code (ni commentaire ni chaîne).
    const dansLeCode = (re) => [...texte.matchAll(re)].filter((m) => {
      const k = m.index + (m[0].length - m[0].trimStart().length);
      return n.code[k] === texte[k];
    });
    const dir = P.dirname(f) === "." ? "" : P.dirname(f);
    const id = l.id;
    if (["typescript", "javascript", "vue", "svelte", "astro"].includes(id)) {
      for (const m of dansLeCode(/\b(import|export)\s+(type\s+)?(?:[\w*{}\s,$]+?\s+from\s+)?["']([^"'\n]+)["']/g)) this.js(f, m[3], m.index, lier, paquet, !!m[2]);
      for (const m of dansLeCode(/\b(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*\)/g)) this.js(f, m[1], m.index, lier, paquet, false);
    } else if (id === "python") {
      for (const m of n.code.matchAll(/^[ \t]*from\s+(\.*)([\w.]*)\s+import\s+(\([^)]*\)|[^\n]+)/gm)) {
        const noms = m[3].replace(/[()]/g, "").split(",").map((x) => x.trim().split(/\s+/)[0]).filter((x) => /^\w+$/.test(x));
        const trouve = this.python(f, m[1], m[2], noms);
        if (trouve.length) for (const v of trouve) lier(v, m.index);
        else if (!m[1]) paquet(m[2].split(".")[0], m.index);
      }
      for (const m of n.code.matchAll(/^[ \t]*import\s+([\w.]+(?:\s+as\s+\w+)?(?:\s*,\s*[\w.]+(?:\s+as\s+\w+)?)*)/gm)) {
        for (const mod of m[1].split(",").map((x) => x.trim().split(/\s+/)[0])) {
          const trouve = this.python(f, "", mod, []);
          if (trouve.length) for (const v of trouve) lier(v, m.index);
          else paquet(mod.split(".")[0], m.index);
        }
      }
    } else if (id === "rust") {
      for (const m of n.code.matchAll(/(?<![\w:])mod\s+(\w+)\s*;/g)) lier(this.rustModule(f, [...this.rustChemin(f), m[1]], false), m.index);
      for (const m of n.code.matchAll(/\buse\s+([^;]+);/g)) {
        for (const chemin of developperUse(m[1])) {
          const r = this.rust(f, chemin);
          if (r.fichier) lier(r.fichier, m.index);
          else if (r.paquet) paquet(r.paquet, m.index);
        }
      }
      for (const m of n.code.matchAll(/(?<![\w:])(?:crate|super|self)(?:::\w+)+/g)) lier(this.rust(f, m[0]).fichier, m.index);
    } else if (id === "go") {
      for (const m of n.code.matchAll(/\bimport\s*(\(|\w+\s*"|"|_\s*"|\.\s*")/g)) {
        const debut = m.index;
        const fin = m[1] === "(" ? fermante(n.code, m.index + m[0].length - 1) : texte.indexOf("\n", debut);
        for (const s of texte.slice(debut, fin < 0 ? texte.length : fin).matchAll(/"([^"]+)"/g)) {
          const vers = this.go(s[1]);
          if (vers.length) for (const v of vers) lier(v, debut + s.index);
          else paquet(s[1], debut + s.index);
        }
      }
    } else if (["java", "kotlin", "scala", "groovy"].includes(id)) {
      for (const m of n.code.matchAll(/^[ \t]*import\s+(?:static\s+)?([\w.]+?)(?:\.(\*|_|\{([^}]*)\}))?\s*(?:;|$| as )/gm)) {
        const base = m[1];
        if (m[2] === "*" || m[2] === "_") for (const v of (this.paquetsJvm.get(base) || []).filter((x) => this.nomme(x, n.code))) lier(v, m.index);
        else if (m[3]) for (const nom of m[3].split(",").map((x) => x.trim().split(/\s/)[0])) lier(this.fqn.get(`${base}.${nom}`), m.index);
        else {
          const v = this.fqn.get(base) || this.fqn.get(base.replace(/\.\w+$/, ""));
          if (v) lier(v, m.index);
          else if (!this.paquetsJvm.has(base.replace(/\.\w+$/, ""))) paquet(base.split(".").slice(0, 2).join("."), m.index);
        }
      }
    } else if (id === "csharp") {
      for (const m of n.code.matchAll(/^[ \t]*(?:global\s+)?using\s+(?:static\s+)?(?:\w+\s*=\s*)?([\w.]+)\s*;/gm)) {
        const fs_ = this.espaces.get(m[1]) || (this.fqn.get(m[1]) ? [this.fqn.get(m[1])] : null);
        if (fs_) for (const v of fs_.filter((x) => this.nomme(x, n.code))) lier(v, m.index);
        else paquet(m[1].split(".").slice(0, 2).join("."), m.index);
      }
    } else if (id === "php") {
      for (const m of n.code.matchAll(/^[ \t]*use\s+(?:function\s+|const\s+)?([\w\\]+)(?:\\\{([^}]*)\})?(?:\s+as\s+\w+)?\s*;/gm)) {
        const noms = m[2] ? m[2].split(",").map((x) => `${m[1]}\\${x.trim().split(/\s/)[0]}`) : [m[1]];
        for (const nom of noms) {
          const v = this.php(f, nom);
          if (v) lier(v, m.index);
          else paquet(nom.split("\\").slice(0, 2).join("\\"), m.index);
        }
      }
      for (const m of dansLeCode(/\b(?:require|include)(?:_once)?\s*\(?\s*(?:__DIR__\s*\.\s*|dirname\(__FILE__\)\s*\.\s*)?["']([^"'\n]+\.php)["']/g)) lier(this.existe(P.join(dir, m[1])) || this.parFin(m[1].replace(/^\.?\//, ""), f), m.index);
    } else if (id === "ruby") {
      for (const m of dansLeCode(/\brequire_relative\s*\(?\s*["']([^"'\n]+)["']/g)) lier(this.existe(P.join(dir, m[1]), ["", ".rb"]), m.index);
      for (const m of dansLeCode(/\brequire\s*\(?\s*["']([^"'\n]+)["']/g)) {
        const v = this.existe(P.join("lib", m[1]), [".rb"]) || this.parFin(`${m[1]}.rb`, f);
        if (v) lier(v, m.index);
        else paquet(m[1].split("/")[0], m.index);
      }
    } else if (["c", "objc"].includes(id)) {
      for (const m of dansLeCode(/^[ \t]*#\s*(?:include|import)\s*(?:"([^"\n]+)"|<([^>\n]+)>)/gm)) {
        const cible = m[1] || m[2];
        const v = (m[1] && this.existe(P.join(dir, cible))) || this.parFin(cible, f);
        if (v) lier(v, m.index);
        else paquet(cible.split("/")[0], m.index);
      }
    } else if (id === "swift") {
      for (const m of n.code.matchAll(/^[ \t]*(?:@\w+\s+)?import\s+(?:\w+\s+)?(\w+)/gm)) paquet(m[1], m.index);
    } else if (id === "dart") {
      for (const m of dansLeCode(/^[ \t]*(?:import|export|part)\s+["']([^"'\n]+)["']/gm)) {
        const s = m[1];
        if (s.startsWith("dart:")) continue;
        const pk = /^package:([\w]+)\/(.+)$/.exec(s);
        if (pk) {
          const projet = this.dart().find((d) => d.nom === pk[1]);
          if (projet) lier(this.existe(P.join(projet.dossier, "lib", pk[2])), m.index);
          else paquet(pk[1], m.index);
        } else lier(this.existe(P.join(dir, s)), m.index);
      }
    } else if (id === "lua") {
      for (const m of dansLeCode(/\brequire\s*\(?\s*["']([^"'\n]+)["']/g)) {
        const base = m[1].replace(/\./g, "/");
        const v = this.parFin(`${base}.lua`, f) || this.parFin(`${base}/init.lua`, f);
        if (v) lier(v, m.index);
        else paquet(m[1].split(".")[0], m.index);
      }
    } else if (id === "elixir") {
      for (const m of n.code.matchAll(/^[ \t]*(?:alias|import|use|require)\s+([\w.]+?)(?:\.\{([^}]*)\})?(?=[\s,]|$)/gm)) {
        const noms = m[2] ? m[2].split(",").map((x) => `${m[1]}.${x.trim()}`) : [m[1]];
        for (const nom of noms) lier(this.modulesElixir.get(nom), m.index);
      }
    } else if (id === "haskell") {
      for (const m of n.code.matchAll(/^import\s+(?:qualified\s+)?([\w.]+)/gm)) {
        const v = this.parFin(`${m[1].replace(/\./g, "/")}.hs`, f);
        if (v) lier(v, m.index);
        else paquet(m[1], m.index);
      }
    } else if (id === "shell" || id === "powershell") {
      const re = id === "shell" ? /^[ \t]*(?:source|\.)\s+["']?([^\s"';]+)/gm : /^[ \t]*(?:\.\s+|Import-Module\s+)["']?([^\s"';]+)/gm;
      for (const m of dansLeCode(re)) {
        const cible = m[1].replace(/^(\$PSScriptRoot|\$\(dirname\s+"?\$0"?\)|\$\{BASH_SOURCE%\/\*\}|\$SCRIPT_DIR|\$DIR)[\\/]/, "").replace(/\\/g, "/");
        lier(this.existe(P.join(dir, cible), ["", ".sh", ".ps1", ".psm1"]), m.index);
      }
    } else if (id === "css") {
      for (const m of dansLeCode(/@(?:import|use|forward)\s+(?:url\()?["']([^"'\n]+)["']/g)) {
        const s = m[1];
        if (/^(https?:)?\/\//.test(s) || /^sass:/.test(s)) continue;
        const b = P.join(dir, s.replace(/^~/, ""));
        const v = s.startsWith("~") ? null : this.existe(b, ["", ".css", ".scss", ".sass", ".less", "/_index.scss", "/index.css"]) || this.existe(P.join(P.dirname(b), `_${P.basename(b)}`), ["", ".scss", ".sass"]);
        if (v) lier(v, m.index);
        else if (!s.startsWith(".")) paquet(s.replace(/^~/, "").split("/")[0], m.index);
      }
    } else if (id === "html") {
      for (const m of texte.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"'#?]+)["']/gi)) {
        const s = m[1];
        if (/^(https?:|\/\/|data:)/.test(s) || n.code[m.index] !== "<") continue;
        lier(s.startsWith("/") ? this.existe(s) || this.existe(P.join("public", s)) : this.existe(P.join(dir, s)), m.index);
      }
    }
    return { liens, paquets };
  }

  js(f, source, pos, lier, paquet, types) {
    const dir = P.dirname(f) === "." ? "" : P.dirname(f);
    if (source.startsWith(".")) {
      let v = this.existe(P.join(dir, source), EXT_JS);
      if (!v && /\.js$/.test(source)) v = this.existe(P.join(dir, source.replace(/\.js$/, "")), [".ts", ".tsx"]);
      return lier(v, pos, types);
    }
    if (source.startsWith("/")) return lier(this.existe(source, EXT_JS), pos, types);
    const alias = this.alias().filter((a) => !a.dossier || f.startsWith(`${a.dossier}/`)).sort((a, b) => b.prefixe.length - a.prefixe.length);
    for (const a of alias) {
      if (a.joker ? !source.startsWith(a.prefixe) : source !== a.prefixe) continue;
      const reste = a.joker ? source.slice(a.prefixe.length) : "";
      for (const c of a.cibles) {
        const v = this.existe(c + reste, EXT_JS);
        if (v) return lier(v, pos, types);
      }
    }
    // « @/x » et « ~/x » : src/ du sous-projet le plus proche, puis celui du dépôt.
    const court = /^[@~]\/(.*)$/.exec(source);
    if (court) {
      const parties = dir.split("/");
      for (let i = parties.length; i >= 0; i--) {
        const racine = parties.slice(0, i).join("/");
        const v = this.existe(P.join(racine, "src", court[1]), EXT_JS) || (i === 0 ? this.existe(court[1], EXT_JS) : null);
        if (v) return lier(v, pos, types);
      }
      return undefined;
    }
    const parties = source.split("/");
    return paquet(source.startsWith("@") ? parties.slice(0, 2).join("/") : parties[0], pos);
  }

  /** Python : les fichiers d'un « from <points><module> import <noms> » ou d'un « import <module> ». */
  python(f, points, module, noms) {
    const chemin = module.replace(/\./g, "/");
    const trouver = (base) => this.existe(base, [".py", "/__init__.py", ".pyi"]);
    const res = [];
    if (points) {
      let dossier = P.dirname(f);
      for (let i = 1; i < points.length; i++) dossier = P.dirname(dossier);
      const base = P.join(dossier === "." ? "" : dossier, chemin);
      for (const nom of noms) {
        const v = trouver(P.join(base, nom));
        if (v) res.push(v);
      }
      const v = trouver(base);
      if (v && (!res.length || !/__init__\.py$/.test(v))) res.push(v);
      return res;
    }
    for (const nom of noms) {
      const v = this.parFinPython(`${chemin}/${nom}`, f);
      if (v) res.push(v);
    }
    if (!res.length) {
      const v = this.parFinPython(chemin, f);
      if (v) res.push(v);
    }
    return res;
  }

  parFinPython(chemin, f) {
    const v = this.parFin(`${chemin}.py`, f) || this.parFin(`${chemin}/__init__.py`, f);
    if (!v) return null;
    // Un module d'un seul nom (« import utils ») : seulement à côté du fichier ou à la racine d'un dossier de code.
    if (!chemin.includes("/") && P.dirname(v) !== P.dirname(f) && !/^(src\/)?[^/]+(\/__init__)?\.py$/.test(v)) return null;
    return v;
  }

  /** La crate d'un fichier Rust et son chemin de module : src/a/b.rs → [a, b] ; mod.rs, lib.rs, main.rs → leur dossier. */
  crateDe(f) {
    return this.crates().find((c) => f.startsWith(`${c.racine}/`)) || null;
  }

  rustChemin(f) {
    const c = this.crateDe(f);
    if (!c) return P.dirname(f).split("/");
    const rel = f.slice(c.racine.length + 1).replace(/\.rs$/, "").split("/");
    if (["mod", "lib", "main"].includes(rel[rel.length - 1])) rel.pop();
    if (rel[0] === "bin") return [];
    return rel;
  }

  /** Le fichier d'un chemin de module Rust ; prefixe : accepter le plus long préfixe qui existe (use a::b::Type). */
  rustModule(f, segments, prefixe = true, crate = this.crateDe(f)) {
    const racine = crate ? crate.racine : P.dirname(f);
    for (let n = segments.length; n >= (prefixe ? 1 : segments.length); n--) {
      const base = P.join(racine, ...segments.slice(0, n));
      const v = this.existe(base, [".rs", "/mod.rs"]);
      if (v) return v;
    }
    if (prefixe && !segments.length && crate) return this.existe(P.join(racine, "lib.rs")) || this.existe(P.join(racine, "main.rs"));
    return null;
  }

  rust(f, chemin) {
    const s = chemin.split("::").filter(Boolean);
    if (!s.length) return {};
    const ici = this.rustChemin(f);
    if (s[0] === "crate") return { fichier: this.rustModule(f, s.slice(1)) };
    if (s[0] === "self") return { fichier: this.rustModule(f, [...ici, ...s.slice(1)]) };
    if (s[0] === "super") {
      let base = ici.slice();
      let k = 0;
      while (s[k] === "super") (base = base.slice(0, -1)), k++;
      return { fichier: this.rustModule(f, [...base, ...s.slice(k)]) };
    }
    if (["std", "core", "alloc"].includes(s[0])) return {};
    const autre = this.crates().find((c) => c.nom === s[0]);
    if (autre) return { fichier: this.rustModule(f, s.slice(1), true, autre) };
    // Module voisin déclaré par « mod » (édition 2015) ou paquet extérieur.
    const voisin = this.rustModule(f, [...ici, s[0]], false);
    return voisin ? { fichier: voisin } : { paquet: s[0] };
  }

  go(chemin) {
    for (const m of this.goMods()) {
      if (chemin !== m.module && !chemin.startsWith(`${m.module}/`)) continue;
      const dossier = P.join(m.dossier, chemin.slice(m.module.length + 1));
      return this.fichiers.filter((x) => P.dirname(x) === (dossier === "." ? "." : dossier) && x.endsWith(".go") && !x.endsWith("_test.go"));
    }
    return [];
  }

  php(f, nom) {
    for (const r of this.psr4().sort((a, b) => b.prefixe.length - a.prefixe.length)) {
      if (!nom.startsWith(r.prefixe)) continue;
      const v = this.existe(P.join(r.dossier, nom.slice(r.prefixe.length).replace(/\\/g, "/")), [".php"]);
      if (v) return v;
    }
    const parties = nom.split("\\");
    for (let i = 0; i < parties.length - 1; i++) {
      const v = this.parFin(`${parties.slice(i).join("/")}.php`, f);
      if (v) return v;
    }
    return null;
  }

  /** Liens implicites : un type (ou, en Go, une fonction du même dossier) déclaré une seule fois et nommé ailleurs. */
  /** Le code nomme-t-il un type que déclare le fichier v ? (using d'un espace de noms, import a.b.*) */
  nomme(v, code) {
    const noms = this.nomsDe.get(v);
    if (!noms || !noms.size) return false;
    if (!this._identifiants || this._identifiants.code !== code) this._identifiants = { code, ids: new Set(code.match(/\b[A-Z]\w*/g) || []) };
    for (const nom of noms) if (this._identifiants.ids.has(nom)) return true;
    return false;
  }

  parNom() {
    const res = {};
    const uniques = new Map();
    for (const [cle, fichiers] of this.declares) if (fichiers.size === 1) uniques.set(cle, [...fichiers][0]);
    if (!uniques.size) return res;
    for (const [f, { famille, code, ligneDe }] of this.utilises) {
      const vus = new Map();
      for (const m of code.matchAll(/(?<![\w.$])([A-Za-z_]\w{2,})\b/g)) {
        const v = uniques.get(`${famille}:${m[1]}`);
        if (!v || v === f || vus.has(v)) continue;
        if (famille === "go" && P.dirname(v) !== P.dirname(f)) continue;
        vus.set(v, ligneDe(m.index));
      }
      if (vus.size) res[f] = [...vus].map(([vers, ligne]) => ({ vers, ligne }));
    }
    return res;
  }
}

module.exports = { Imports, developperUse, jsonSouple };
