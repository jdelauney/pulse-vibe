#!/usr/bin/env node
// Pulse – défauts « IA » détectables à coup sûr dans le code de l'application (`pulse-aidd defauts`).
//
//   pulse-aidd defauts [<fichier|dossier>…]   sans chemin : les fichiers suivis par Git (git ls-files)
//
// Les pages de /pulse:ui ont `maquettes verifier` ; ce contrôle lit le code écrit pendant la réalisation (.tsx, .css…).
// Chaque règle cite son entrée (seules sources) : un anti-pattern de skills/ui/references/anti-patterns.md, avec sa
// gravité et sa colonne « À la place », ou une ligne de references/qualite/clean-code.md (§ 6). Un motif n'est retenu
// que s'il ne peut pas viser du code légitime : « rien à signaler plutôt qu'une fausse alerte ». Un anti-pattern que
// docs/design.md cite (le choix volontaire y est justifié, comme anti-patterns.md le prévoit) n'est pas signalé.
// fin-de-tour.js bloque sur les 🔴 des fichiers écrits pendant le tour ; les 🟠 vont au reviewer.
// `pulse-aidd defauts` ajoute les contrôles du pack de pile déclaré (controles-pack.js), 🔴 et 🟠.
// Laissés de côté : tests, docs/, aidd_docs/, dépendances et dossiers construits.
// Codes de sortie : 0 aucun 🔴 ; 1 au moins un 🔴 ; 2 chemin introuvable.
// Module : constats(racine, fichier, contenu, { graves }) → [{ gravite, ligne, message }], REGLES, ECARTES.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ANTI_PATTERNS = path.join(__dirname, "..", "skills", "ui", "references", "anti-patterns.md");
const INTERFACE = /\.(tsx|jsx|html|vue|svelte|astro|css|scss)$/i;
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|astro|py)$/i;
const ECARTES = /(^|\/)(node_modules|\.next|dist|build|out|coverage|docs|aidd_docs|tests?|__tests__|e2e|drizzle)\/|\.(test|spec)\.[a-z]+$/i;

// Les chaînes du fichier (entre guillemets ou accents graves) : les listes de classes y sont.
const CHAINES = /"([^"\n]*)"|'([^'\n]*)'|`([^`]*)`/g;
function chaines(contenu) {
  const res = [];
  for (const m of contenu.matchAll(CHAINES)) res.push({ texte: m[1] ?? m[2] ?? m[3] ?? "", index: m.index });
  return res;
}
// Blocs CSS « sélecteur { corps } » sans imbrication, dans les fichiers de styles ou de gabarits seulement.
const AVEC_CSS = /\.(css|scss|html|vue|svelte|astro)$/i;
function blocsCss(contenu, fichier) {
  const res = [];
  if (!AVEC_CSS.test(fichier)) return res;
  for (const m of contenu.matchAll(/([^{}]+)\{([^{}]*)\}/g)) res.push({ selecteur: m[1].trim(), corps: m[2], index: m.index + m[1].length - m[1].trimStart().length });
  return res;
}
const classes = (texte) => texte.split(/\s+/);

// Balise JSX ou HTML qui porte la chaîne : nom, et l'attribut tabIndex={-1} (cible de focus programmatique).
function baliseDe(contenu, index) {
  const debut = contenu.lastIndexOf("<", index);
  if (debut < 0) return null;
  const m = /^<([A-Za-z][\w.]*)/.exec(contenu.slice(debut, index));
  // Un « > » hors flèche « => » ferme la balise avant la chaîne : elle n'en est pas un attribut.
  if (!m || /[^=]>/.test(contenu.slice(debut, index))) return null;
  const fin = contenu.indexOf(">", index);
  const attributs = contenu.slice(debut, fin < 0 ? undefined : fin);
  return { nom: m[1], programmatique: /tabIndex=\{?\s*["']?-1/.test(attributs) };
}
const INTERACTIFS = new Set(["button", "a", "input", "select", "textarea", "summary"]);

const REGLES = [
  {
    entree: "Texte en dégradé de couleur",
    source: "anti-patterns",
    fichiers: INTERFACE,
    trouver: (c, f) => [
      ...chaines(c).filter((s) => /(^|\s)bg-clip-text(\s|$)/.test(s.texte) && /(^|\s)text-transparent(\s|$)/.test(s.texte)).map((s) => s.index),
      ...blocsCss(c, f).filter((b) => /background-clip\s*:\s*text/i.test(b.corps) && /(-webkit-text-fill-color|(^|[;\s])color)\s*:\s*transparent/i.test(b.corps)).map((b) => b.index),
    ],
  },
  {
    entree: "Focus clavier invisible",
    source: "anti-patterns",
    fichiers: INTERFACE,
    trouver: (c, f) => {
      const jsx = chaines(c)
        .filter((s) => classes(s.texte).some((k) => k === "outline-none" || k === "outline-hidden") && !/(^|\s)(focus-visible|focus|focus-within|has-focus-visible)[:\w-]*:/.test(s.texte))
        .filter((s) => {
          const b = baliseDe(c, s.index);
          return b && INTERACTIFS.has(b.nom) && !b.programmatique;
        })
        .map((s) => s.index);
      const aFocusVisible = /:focus-visible/.test(c);
      const css = blocsCss(c, f)
        .filter((b) => /outline\s*:\s*(none|0)\b/i.test(b.corps) && !/box-shadow|border(-color)?\s*:|outline-(color|style|width)\s*:/i.test(b.corps))
        .filter((b) => /:focus-visible/.test(b.selecteur) || (/:focus(?![-\w(])/.test(b.selecteur) && !/:focus:not\(/.test(b.selecteur) && !aFocusVisible))
        .map((b) => b.index);
      return [...jsx, ...css];
    },
  },
  {
    entree: "écrit en entier",
    gravite: "🔴",
    message: "du code a été remplacé par un commentaire « … le reste ne change pas » : écrivez le fichier en entier",
    source: "clean-code",
    fichiers: CODE,
    trouver: (c) =>
      [...c.matchAll(/^[ \t]*(?:\/\/|\/\*|\{\/\*|#|<!--)[ \t]*(?:\.\.\.|…)[ \t]*\(?[ \t]*(?:the[ \t]+)?(?:rest|reste|existing|remaining|unchanged|inchangé|same|le[ \t]+reste|code[ \t]+existant|previous|other)(?![\p{L}])/gimu)].map((m) => m.index),
  },
  {
    entree: "Halos flous décoratifs",
    source: "anti-patterns",
    fichiers: INTERFACE,
    trouver: (c) => chaines(c).filter((s) => /(^|\s)blur-(2xl|3xl)(\s|$)/.test(s.texte) && /(^|\s)rounded-full(\s|$)/.test(s.texte) && /(^|\s)(absolute|fixed)(\s|$)/.test(s.texte)).map((s) => s.index),
  },
  {
    entree: "Dégradé violet ou bleu-violet décoratif",
    source: "anti-patterns",
    fichiers: INTERFACE,
    trouver: (c) => chaines(c).filter((s) => /(^|\s)bg-(gradient|linear)-/.test(s.texte) && /(^|\s)(from|via|to)-(indigo|violet|purple|fuchsia)-\d/.test(s.texte)).map((s) => s.index),
  },
  {
    entree: "Texte de remplissage générique au lieu de contenus réalistes",
    source: "anti-patterns",
    fichiers: INTERFACE,
    trouver: (c) => [...c.matchAll(/\b(lorem ipsum|john doe|jane doe|acme (corp|inc)|titre ici|texte ici)\b/gi)].map((m) => m.index),
  },
  {
    entree: "plutôt que des bandeaux",
    gravite: "🟠",
    message: "bandeau de séparation dans un commentaire : séparez par des fonctions ou des fichiers",
    source: "clean-code",
    fichiers: CODE,
    trouver: (c) => [...c.matchAll(/^[ \t]*(?:\/\/|\/\*|#)[ \t]*[=*#~]{8,}/gm)].map((m) => m.index),
  },
  {
    entree: "l'historique des changements reste dans Git",
    gravite: "🟠",
    message: "commentaire d'historique : l'historique des changements reste dans Git",
    source: "clean-code",
    fichiers: CODE,
    trouver: (c) =>
      // \b ignore les lettres accentuées : les limites de mots passent par \p{L}.
      [...c.matchAll(/(?:\/\/|\/\*)[ \t]*(?:added|updated|fixed|changed|modified|ajouté|modifié|corrigé|mis à jour)(?![\p{L}])[^\n]{0,40}?(?<![\p{L}])(?:per|as requested|on request|à la demande|selon la demande|user request|demande de)(?![\p{L}])/giu)].map((m) => m.index),
  },
];

let tableau = null;
/** Les lignes d'anti-patterns.md : nom → { gravite, place }. */
function antiPatterns() {
  if (tableau) return tableau;
  tableau = new Map();
  for (const ligne of fs.readFileSync(ANTI_PATTERNS, "utf8").split(/\r?\n/)) {
    const m = /^\|\s*([^|]+?)\s*\|\s*(🔴|🟠|🟢)\s*\|[^|]*\|\s*([^|]+?)\s*\|$/.exec(ligne);
    if (m) tableau.set(m[1], { gravite: m[2], place: m[3] });
  }
  return tableau;
}

function citeesParDesign(racine) {
  try {
    return fs.readFileSync(path.join(racine, "docs", "design.md"), "utf8");
  } catch {
    return "";
  }
}

const ligneDe = (contenu, index) => contenu.slice(0, index).split("\n").length;

/** Les défauts d'un fichier ; { graves: true } : les 🔴 seulement. */
function constats(racine, fichier, contenu, { graves = false } = {}) {
  const f = String(fichier).replace(/\\/g, "/");
  if (ECARTES.test(f)) return [];
  const design = citeesParDesign(racine);
  const res = [];
  for (const r of REGLES) {
    if (!r.fichiers.test(f)) continue;
    const ap = r.source === "anti-patterns" ? antiPatterns().get(r.entree) : null;
    const gravite = ap ? ap.gravite : r.gravite;
    if (graves && gravite !== "🔴") continue;
    if (ap && design.includes(r.entree)) continue;
    const texte = ap ? `${r.entree} (anti-patterns d'interface) ; à la place : ${ap.place}` : `${r.message} (clean-code § 6)`;
    for (const index of [...new Set(r.trouver(contenu, f))].sort((a, b) => a - b)) res.push({ gravite, ligne: ligneDe(contenu, index), message: `${f}, ligne ${ligneDe(contenu, index)} : ${texte}.` });
  }
  return res;
}

function fichiersDe(racine, chemins) {
  if (!chemins.length) {
    const r = spawnSync("git", ["ls-files"], { cwd: racine, encoding: "utf8" });
    return r.status === 0 ? r.stdout.split("\n").filter(Boolean) : [];
  }
  const res = [];
  const parcourir = (p) => {
    const abs = path.resolve(racine, p);
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      for (const e of fs.readdirSync(abs)) if (!/^(node_modules|\.git|\.next)$/.test(e)) parcourir(path.join(p, e));
    } else res.push(path.relative(racine, abs));
  };
  for (const p of chemins) parcourir(p);
  return res;
}

function principal(args) {
  const racine = process.cwd();
  if (args.some((p) => !fs.existsSync(path.resolve(racine, p)))) {
    console.error(`Chemin introuvable : ${args.find((p) => !fs.existsSync(path.resolve(racine, p)))}`);
    return 2;
  }
  const tous = [];
  for (const f of fichiersDe(racine, args)) {
    let contenu;
    try {
      contenu = fs.readFileSync(path.join(racine, f), "utf8");
    } catch {
      continue;
    }
    tous.push(...constats(racine, f, contenu));
    // Contrôles du pack de pile déclaré (ligne « controles: » de son info), toutes gravités.
    tous.push(...require("./controles-pack").constatsDuPack(racine, f, contenu));
  }
  if (!tous.length) {
    console.log("Aucun défaut détecté.");
    return 0;
  }
  for (const c of tous) console.log(`${c.gravite} ${c.message}`);
  return tous.some((c) => c.gravite === "🔴") ? 1 : 0;
}

if (require.main === module) process.exitCode = principal(process.argv.slice(2));

module.exports = { constats, REGLES, ECARTES, antiPatterns };
