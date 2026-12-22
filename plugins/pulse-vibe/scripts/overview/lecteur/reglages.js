// Pulse – les réglages lus dans l'environnement par le code, pour le lecteur commun de la visite : le nom de chaque
// variable, jamais sa valeur (les fichiers .env ne sont pas lus). Une écriture par langage :
//   JavaScript, TypeScript : process.env.X, process.env["X"], import.meta.env.X, Deno.env.get("X"), Bun.env.X ;
//   Python : os.environ["X"], os.environ.get("X"), os.getenv("X"), env("X") ;
//   Rust : env::var("X"), env::var_os("X"), env!("X"), option_env!("X") ; Go : os.Getenv("X"), os.LookupEnv("X") ;
//   Java, Kotlin, Scala : System.getenv("X") ; C# : Environment.GetEnvironmentVariable("X"), Configuration["X"] ;
//   PHP : getenv('X'), $_ENV['X'], $_SERVER['X'] en majuscules, env('X') ; Ruby : ENV["X"], ENV.fetch("X") ;
//   Elixir : System.get_env("X") ; Dart : Platform.environment['X'], String.fromEnvironment('X') ;
//   Swift : ProcessInfo.processInfo.environment["X"] ; C, C++ : getenv("X") ; Shell : ${X:-…}, $X en majuscules
//   (hors variables du système) ; PowerShell : $env:X.
// Un nom qui ressemble à un secret (SECRET, TOKEN, KEY, PASSWORD…) est marqué « secret ».
//
// Module : lireReglages(f, langage, texte, nettoye) → [{ nom, ligne, extrait }] ; elementsReglages(trouves) → éléments.
"use strict";

const NOM = "([A-Z][A-Z0-9_]{1,80})";
const MOTIFS = {
  js: [new RegExp(`\\bprocess\\.env\\.${NOM}\\b`, "g"), new RegExp(`\\bprocess\\.env\\[\\s*["'\`]${NOM}["'\`]\\s*\\]`, "g"), new RegExp(`\\bimport\\.meta\\.env\\.${NOM}\\b`, "g"), new RegExp(`\\bDeno\\.env\\.get\\(\\s*["'\`]${NOM}["'\`]`, "g"), new RegExp(`\\bBun\\.env\\.${NOM}\\b`, "g")],
  python: [new RegExp(`\\bos\\.environ\\s*\\[\\s*["']${NOM}["']`, "g"), new RegExp(`\\bos\\.(?:environ\\.get|getenv)\\(\\s*["']${NOM}["']`, "g"), new RegExp(`\\benv(?:\\.\\w+)?\\(\\s*["']${NOM}["']`, "g")],
  rust: [new RegExp(`\\benv::var(?:_os)?\\(\\s*"${NOM}"`, "g"), new RegExp(`\\b(?:option_)?env!\\(\\s*"${NOM}"`, "g")],
  go: [new RegExp(`\\bos\\.(?:Getenv|LookupEnv)\\(\\s*"${NOM}"`, "g")],
  jvm: [new RegExp(`\\bSystem\\.getenv\\(\\s*"${NOM}"`, "g"), new RegExp(`\\bsys\\.env(?:\\.get)?\\(\\s*"${NOM}"`, "g")],
  csharp: [new RegExp(`\\bEnvironment\\.GetEnvironmentVariable\\(\\s*"${NOM}"`, "g"), new RegExp(`\\bConfiguration\\s*\\[\\s*"${NOM}"`, "g")],
  php: [new RegExp(`\\bgetenv\\(\\s*['"]${NOM}['"]`, "g"), new RegExp(`\\$_(?:ENV|SERVER)\\s*\\[\\s*['"]${NOM}['"]`, "g"), new RegExp(`\\benv\\(\\s*['"]${NOM}['"]`, "g")],
  ruby: [new RegExp(`\\bENV\\s*\\[\\s*["']${NOM}["']`, "g"), new RegExp(`\\bENV\\.fetch\\(\\s*["']${NOM}["']`, "g")],
  elixir: [new RegExp(`\\bSystem\\.(?:get_env|fetch_env!?)\\(\\s*"${NOM}"`, "g")],
  dart: [new RegExp(`\\bPlatform\\.environment\\s*\\[\\s*['"]${NOM}['"]`, "g"), new RegExp(`\\b(?:String|int|bool)\\.fromEnvironment\\(\\s*['"]${NOM}['"]`, "g")],
  swift: [new RegExp(`\\bProcessInfo\\.processInfo\\.environment\\s*\\[\\s*"${NOM}"`, "g")],
  c: [new RegExp(`\\b(?:getenv|secure_getenv|_wgetenv)\\(\\s*L?"${NOM}"`, "g")],
  shell: [new RegExp(`\\$\\{${NOM}(?:[:?\\-=+][^}]*)?\\}`, "g"), new RegExp(`\\$${NOM}\\b`, "g")],
  powershell: [new RegExp(`\\$env:${NOM}\\b`, "gi")],
};
const FAMILLE = { typescript: "js", javascript: "js", vue: "js", svelte: "js", astro: "js", java: "jvm", kotlin: "jvm", scala: "jvm", groovy: "jvm", objc: "c" };
// Variables du système, lues partout, sans intérêt pour la personne.
const SYSTEME = new Set(["HOME", "PATH", "USER", "USERNAME", "PWD", "SHELL", "TMPDIR", "TEMP", "TMP", "APPDATA", "LOCALAPPDATA", "USERPROFILE", "PROGRAMFILES", "SYSTEMROOT", "WINDIR", "LANG", "LC_ALL", "TERM", "CI", "NODE_ENV", "OSTYPE", "HOSTNAME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME", "COMSPEC", "PATHEXT", "PROCESSOR_ARCHITECTURE", "OS", "DISPLAY", "EDITOR", "PS1", "IFS", "RANDOM", "LINENO", "BASH_SOURCE", "SECONDS", "OLDPWD", "CARGO_MANIFEST_DIR", "CARGO_PKG_VERSION", "CARGO_PKG_NAME", "OUT_DIR", "TARGET", "PROFILE"]);
const SECRET = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE|CREDENTIAL|API_?KEY|_KEY$|^KEY_|DSN|DATABASE_URL|CONNECTION_STRING|AUTH/;

function lireReglages(f, l, texte, n) {
  const motifs = MOTIFS[FAMILLE[l.id] || l.id];
  if (!motifs) return [];
  const res = [];
  // Les chaînes sont effacées du code nettoyé : on cherche dans le texte, en gardant les écritures dont le début est du code.
  for (const re of motifs) {
    for (const m of texte.matchAll(re)) {
      const k = m.index;
      if (n.code[k] !== texte[k] && !(l.id === "shell" && texte[k] === "$")) continue;
      if (SYSTEME.has(m[1].toUpperCase())) continue;
      res.push({ nom: l.id === "powershell" ? m[1].toUpperCase() : m[1], ligne: n.ligneDe(k), extrait: m[0].slice(0, 120) });
    }
  }
  return res;
}

function elementsReglages(trouves) {
  const parNom = new Map();
  for (const t of trouves) {
    if (!parNom.has(t.nom)) parNom.set(t.nom, []);
    const s = parNom.get(t.nom);
    if (s.length < 10 && !s.some((x) => x.chemin === t.chemin && x.ligne === t.ligne)) s.push({ chemin: t.chemin, ligne: t.ligne, extrait: t.extrait });
  }
  return [...parNom].sort(([a], [b]) => a.localeCompare(b)).map(([nom, sources]) => ({
    id: `reglage:${nom}`,
    type: "reglage",
    titre: nom,
    niveau: "repere",
    sources,
    details: { secret: (SECRET.test(nom) && !/^(NEXT_PUBLIC_|VITE_|PUBLIC_|EXPO_PUBLIC_|REACT_APP_)/.test(nom)) || undefined, public: /^(NEXT_PUBLIC_|VITE_|PUBLIC_|EXPO_PUBLIC_|REACT_APP_)/.test(nom) || undefined },
  }));
}

module.exports = { lireReglages, elementsReglages };
