// Pulse – les langages que le lecteur commun de la visite reconnaît (/pulse:overview sans pack de pile, ou pour le
// code qu'aucun pack ne lit) : extensions, commentaires, chaînes, forme des blocs, mots de décision.
//
// Un langage : { id, nom, ext (extensions sans point), ligne: [marques de commentaire de ligne], bloc: [[ouvre, ferme]],
// imbrique (commentaires de bloc imbriqués), chaines: [délimiteurs, les plus longs d'abord], caractere (« ' » ouvre un
// caractère seulement s'il se ferme dans les 4 signes : Rust, C, Java…), blocs: "accolades" | "indentation",
// decisions: [mots], operateurs: [signes], ternaire (« ? » entouré d'espaces compte), parametres: "nom-type" | "type-nom" }.
// Un fichier d'une extension inconnue n'est pas du code ; LANGAGE_SIMPLE sert aux langages de CODE_SIMPLE, lus pour
// l'atlas et la complexité seulement.
//
// Module : LANGAGES, langageDe(chemin) → langage ou null, CODE (expression des fichiers de code, pour impact.js).
"use strict";

const C_LIGNE = ["//"];
const C_BLOC = [["/*", "*/"]];
const DECISIONS_C = ["if", "for", "while", "case", "catch"];

const LANGAGES = [
  { id: "typescript", nom: "TypeScript", ext: ["ts", "tsx", "mts", "cts"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ["`", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "??"], ternaire: true, parametres: "nom-type" },
  { id: "javascript", nom: "JavaScript", ext: ["js", "jsx", "mjs", "cjs"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ["`", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "??"], ternaire: true, parametres: "nom-type" },
  { id: "vue", nom: "Vue", ext: ["vue"], script: true, ligne: C_LIGNE, bloc: C_BLOC, chaines: ["`", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "??"], ternaire: true, parametres: "nom-type" },
  { id: "svelte", nom: "Svelte", ext: ["svelte"], script: true, ligne: C_LIGNE, bloc: C_BLOC, chaines: ["`", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "??"], ternaire: true, parametres: "nom-type" },
  { id: "astro", nom: "Astro", ext: ["astro"], script: true, ligne: C_LIGNE, bloc: C_BLOC, chaines: ["`", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "??"], ternaire: true, parametres: "nom-type" },
  { id: "python", nom: "Python", ext: ["py", "pyi"], ligne: ["#"], bloc: [], chaines: ['"""', "'''", '"', "'"], blocs: "indentation", decisions: ["if", "elif", "for", "while", "except", "case"], operateurs: ["and", "or"], parametres: "nom-type" },
  { id: "rust", nom: "Rust", ext: ["rs"], ligne: C_LIGNE, bloc: C_BLOC, imbrique: true, chaines: ['"'], caractere: true, brut: true, blocs: "accolades", decisions: ["if", "for", "while", "loop"], operateurs: ["&&", "||", "=>"], parametres: "nom-type" },
  { id: "go", nom: "Go", ext: ["go"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ["`", '"'], caractere: true, blocs: "accolades", decisions: ["if", "for", "case"], operateurs: ["&&", "||"], parametres: "nom-type" },
  { id: "java", nom: "Java", ext: ["java"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ['"""', '"'], caractere: true, blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||"], ternaire: true, parametres: "type-nom" },
  { id: "kotlin", nom: "Kotlin", ext: ["kt", "kts"], ligne: C_LIGNE, bloc: C_BLOC, imbrique: true, chaines: ['"""', '"'], caractere: true, blocs: "accolades", decisions: ["if", "for", "while", "when", "catch"], operateurs: ["&&", "||", "?:"], parametres: "nom-type" },
  { id: "scala", nom: "Scala", ext: ["scala", "sc"], ligne: C_LIGNE, bloc: C_BLOC, imbrique: true, chaines: ['"""', '"'], caractere: true, blocs: "accolades", decisions: ["if", "for", "while", "case", "catch"], operateurs: ["&&", "||"], parametres: "nom-type" },
  { id: "groovy", nom: "Groovy", ext: ["groovy", "gradle"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ['"""', "'''", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "?:"], ternaire: true, parametres: "type-nom" },
  { id: "csharp", nom: "C#", ext: ["cs"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ['"""', '"'], caractere: true, blocs: "accolades", decisions: ["if", "for", "foreach", "while", "case", "catch"], operateurs: ["&&", "||", "??"], ternaire: true, parametres: "type-nom" },
  { id: "c", nom: "C ou C++", ext: ["c", "h", "cc", "cpp", "cxx", "hpp", "hh", "hxx", "ino"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ['"'], caractere: true, blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||"], ternaire: true, parametres: "type-nom" },
  { id: "objc", nom: "Objective-C", ext: ["m", "mm"], ligne: C_LIGNE, bloc: C_BLOC, chaines: ['"'], caractere: true, blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||"], ternaire: true, parametres: "type-nom" },
  { id: "swift", nom: "Swift", ext: ["swift"], ligne: C_LIGNE, bloc: C_BLOC, imbrique: true, chaines: ['"""', '"'], blocs: "accolades", decisions: ["if", "guard", "for", "while", "case", "catch"], operateurs: ["&&", "||", "??"], ternaire: true, parametres: "nom-type" },
  { id: "dart", nom: "Dart", ext: ["dart"], ligne: C_LIGNE, bloc: C_BLOC, imbrique: true, chaines: ['"""', "'''", '"', "'"], blocs: "accolades", decisions: DECISIONS_C, operateurs: ["&&", "||", "??"], ternaire: true, parametres: "type-nom" },
  { id: "php", nom: "PHP", ext: ["php"], ligne: ["//", "#"], bloc: C_BLOC, chaines: ['"', "'"], blocs: "accolades", decisions: ["if", "elseif", "for", "foreach", "while", "case", "catch"], operateurs: ["&&", "||", "??", "and", "or"], ternaire: true, parametres: "type-nom" },
  { id: "ruby", nom: "Ruby", ext: ["rb", "rake", "gemspec"], ligne: ["#"], bloc: [["=begin", "=end"]], chaines: ['"', "'"], blocs: "indentation", decisions: ["if", "elsif", "unless", "while", "until", "for", "when", "rescue"], operateurs: ["&&", "||", "and", "or"], ternaire: true, parametres: "nom-type" },
  { id: "elixir", nom: "Elixir", ext: ["ex", "exs"], ligne: ["#"], bloc: [], chaines: ['"""', '"'], blocs: "indentation", decisions: ["if", "unless", "cond", "case", "with", "rescue"], operateurs: ["&&", "||", "and", "or", "->"], parametres: "nom-type" },
  { id: "lua", nom: "Lua", ext: ["lua"], ligne: ["--"], bloc: [["--[[", "]]"]], chaines: ['"', "'"], blocs: "indentation", decisions: ["if", "elseif", "for", "while", "repeat"], operateurs: ["and", "or"], parametres: "nom-type" },
  { id: "haskell", nom: "Haskell", ext: ["hs"], ligne: ["--"], bloc: [["{-", "-}"]], imbrique: true, chaines: ['"'], blocs: "indentation", decisions: ["if", "case"], operateurs: ["&&", "||"], parametres: "nom-type" },
  { id: "shell", nom: "Shell", ext: ["sh", "bash", "zsh"], ligne: ["#"], bloc: [], chaines: ['"', "'"], blocs: "accolades", decisions: ["if", "elif", "for", "while", "until", ";;"], operateurs: ["&&", "||"], parametres: "nom-type" },
  { id: "powershell", nom: "PowerShell", ext: ["ps1", "psm1"], ligne: ["#"], bloc: [["<#", "#>"]], chaines: ['"', "'"], blocs: "accolades", decisions: ["if", "elseif", "for", "foreach", "while", "switch", "catch"], operateurs: ["-and", "-or"], parametres: "nom-type" },
  { id: "sql", nom: "SQL", ext: ["sql"], ligne: ["--"], bloc: C_BLOC, chaines: ["'"], blocs: "aucun", decisions: [], operateurs: [] },
  { id: "prisma", nom: "Prisma", ext: ["prisma"], ligne: ["//"], bloc: [], chaines: ['"'], blocs: "aucun", decisions: [], operateurs: [] },
  { id: "html", nom: "HTML", ext: ["html", "htm"], ligne: [], bloc: [["<!--", "-->"]], chaines: [], blocs: "aucun", decisions: [], operateurs: [], balisage: true },
  { id: "css", nom: "CSS", ext: ["css", "scss", "sass", "less"], ligne: [], bloc: C_BLOC, chaines: ['"', "'"], blocs: "aucun", decisions: [], operateurs: [] },
];

// Les autres langages de programmation : lus pour l'atlas (fichiers, lignes) et la complexité, sans imports ni classes.
const CODE_SIMPLE = ["zig", "nim", "cr", "jl", "r", "pl", "pm", "ml", "mli", "fs", "fsx", "clj", "cljs", "erl", "hrl", "v", "sol", "f90", "f95", "pas", "pp", "d", "adb", "ads", "vb", "bas", "hx", "gd", "tcl", "elm", "rkt", "scm", "lisp", "el", "purs", "nix", "odin", "mojo", "res", "re", "vala", "cob", "cbl"];
const LANGAGE_SIMPLE = { id: "autre", nom: "autre langage", ext: CODE_SIMPLE, ligne: ["//", "#"], bloc: C_BLOC, chaines: ['"'], blocs: "aucun", decisions: ["if", "elif", "elsif", "elseif", "for", "while", "case", "when", "catch", "except", "match"], operateurs: ["&&", "||", "and", "or"] };

const PAR_EXTENSION = new Map();
for (const l of [...LANGAGES, LANGAGE_SIMPLE]) for (const e of l.ext) PAR_EXTENSION.set(e, l);

/** Le langage d'un fichier d'après son extension, ou null : ce n'est pas du code. */
function langageDe(chemin) {
  const m = /\.([A-Za-z0-9]+)$/.exec(chemin);
  return (m && PAR_EXTENSION.get(m[1].toLowerCase())) || null;
}

// Les fichiers de programmation : ceux dont un changement peut toucher le reste de l'application.
const CODE = new RegExp(`\\.(${[...PAR_EXTENSION.keys()].filter((e) => !["sql", "prisma", "html", "htm", "css", "scss", "sass", "less"].includes(e)).join("|")})$`, "i");

module.exports = { LANGAGES, LANGAGE_SIMPLE, langageDe, CODE };
