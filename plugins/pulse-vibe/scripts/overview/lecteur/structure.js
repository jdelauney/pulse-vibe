// Pulse – fonctions, complexité, classes et contrats (interfaces, traits, protocoles) d'un fichier, pour le lecteur
// commun de la visite. Lu sur le code nettoyé (nettoyer.js) : commentaires et chaînes n'y comptent jamais.
//
// Fonctions : une expression par langage trouve leur nom ; leur corps va jusqu'à l'accolade fermante (langages à
// accolades), jusqu'à la ligne moins indentée (Python, Ruby, Elixir, Lua…) ou jusqu'à la fonction suivante.
// Complexité (cyclomatique) : 1, plus un par mot de décision du langage (if, for, while, case, catch… ; « else if »
// compte par son if), par opérateur logique (&&, ||, ??, and, or…), par « ? » de ternaire entouré d'espaces et, en
// Rust, par branche de match (=>). Une décision compte pour la fonction la plus intérieure qui la contient.
// Classes : classes, structures et enregistrements, avec la classe qu'elles étendent, les contrats qu'elles remplissent,
// leurs méthodes publiques et les paramètres de leur constructeur. Contrats (« port ») : interfaces, traits, protocoles
// et classes de base abstraites qui déclarent au moins une méthode. Rust : les méthodes viennent des blocs impl
// (« impl Trait for Type » remplit le contrat) ; Go : des fonctions à récepteur. Les modules de test Rust
// (#[cfg(test)]) sont écartés.
//
// Module : structure(code, langage) → { fonctions: [{ nom, ligne, valeur }], classes: [{ sorte, nom, ligne, etend,
// implemente, methodes, constructeur }] } ; parametres(texte, style) → [{ nom, type }] ; fermante(code, i).
"use strict";

const { lignes } = require("./nettoyer");

const RESERVES = new Set(["if", "for", "while", "switch", "catch", "function", "return", "typeof", "await", "do", "else", "sizeof", "using", "lock", "fixed", "foreach", "elif", "when", "match", "guard", "with", "synchronized", "throw", "delete", "case", "in", "of", "is", "as", "not", "and", "or", "super", "this", "base", "self", "defined", "until", "unless", "loop", "select", "try"]);

/** L'accolade (ou parenthèse, crochet) qui ferme celle ouverte en i ; la fin du code si elle manque. */
function fermante(code, i) {
  const ouvre = code[i];
  const ferme = { "{": "}", "(": ")", "[": "]" }[ouvre];
  let n = 0;
  for (let k = i; k < code.length; k++) {
    if (code[k] === ouvre) n++;
    else if (code[k] === ferme && --n === 0) return k;
  }
  return code.length - 1;
}

/** Le corps d'une déclaration qui finit en k : la première accolade au premier niveau, avant un « ; » ; null sinon. */
function corps(code, k, { egal = false, finDeLigne = false } = {}) {
  let n = 0;
  for (let i = k; i < code.length && i < k + 2000; i++) {
    const c = code[i];
    // Kotlin, Scala : une déclaration sans « { » sur sa ligne (ni sur la suivante) n'a pas de corps.
    if (finDeLigne && n === 0 && c === "\n" && !/^\s*\{/.test(code.slice(i, i + 200))) return null;
    if (c === "(" || c === "[" || c === "<") n++;
    else if (c === ")" || c === "]" || (c === ">" && code[i - 1] !== "=" && code[i - 1] !== "-")) n = Math.max(0, n - 1);
    else if (n === 0 && c === "{") return { debut: i, fin: fermante(code, i) };
    else if (n === 0 && c === ";") return null;
    else if (n === 0 && egal && c === "=" && code[i + 1] !== ">" && code[i + 1] !== "=") {
      // Corps en une expression (Kotlin, Scala, C# =>) : jusqu'à la fin de la ligne.
      const fin = code.indexOf("\n", i);
      return { debut: i, fin: fin < 0 ? code.length : fin };
    }
  }
  return null;
}

/** L'étendue d'un bloc indenté qui commence à la ligne de la position p : jusqu'à la première ligne non vide moins indentée. */
function blocIndente(code, p) {
  const debutLigne = code.lastIndexOf("\n", p - 1) + 1;
  const retrait = /^[ \t]*/.exec(code.slice(debutLigne))[0].replace(/\t/g, "    ").length;
  let i = code.indexOf("\n", p);
  if (i < 0) return { debut: p, fin: code.length };
  let fin = i;
  while (i < code.length) {
    const j = code.indexOf("\n", i + 1);
    const ligne = code.slice(i + 1, j < 0 ? code.length : j);
    if (ligne.trim()) {
      if (/^[ \t]*/.exec(ligne)[0].replace(/\t/g, "    ").length <= retrait && !/^\s*(end\b|\)|\]|\})/.test(ligne)) break;
      fin = j < 0 ? code.length : j;
    }
    if (j < 0) break;
    i = j;
  }
  return { debut: p, fin };
}

// Les fonctions de chaque langage : expression (drapeaux gm) dont le groupe « nom » donne le nom.
const ID_JS = "[A-Za-z_$][\\w$]*";
const FONCTIONS = {
  js: [
    new RegExp(`\\bfunction\\s*\\*?\\s*(?<nom>${ID_JS})\\s*(?:<[^>()]*>)?\\s*\\(`, "gm"),
    new RegExp(`(?<![\\w$.])(?<nom>${ID_JS})\\s*(?::[^=;\\n(]+?)?=\\s*(?:async\\s+)?(?:function\\b|(?:\\([^()]*(?:\\([^()]*\\)[^()]*)*\\)|${ID_JS})\\s*(?::\\s*[^=;\\n]+?)?=>)`, "gm"),
    new RegExp(`(?<=[{,]\\s*)(?<nom>${ID_JS})\\s*:\\s*(?:async\\s+)?(?:function\\b|\\([^()]*\\)\\s*=>)`, "gm"),
    // Méthode : « nom(…) {» en début de ligne ou après « { ; } » ; la parenthèse est suivie jusqu'à sa fermante.
    Object.assign(new RegExp(`(?:^|(?<=[{;}]))[ \\t]*(?:(?:public|private|protected|static|async|override|readonly|get|set|abstract)\\s+)*(?<nom>#?${ID_JS})\\s*(?:<[^>()]*>)?\\s*(?=\\()`, "gm"), { parenthese: /^\s*(?::\s*[^{;=()]+?)?\s*\{/ }),
  ],
  rust: [/\bfn\s+(?<nom>\w+)/gm],
  go: [/\bfunc\s+(?:\((?<recepteur>[^)]*)\)\s*)?(?<nom>\w+)/gm],
  kotlin: [/\bfun\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?(?<nom>\w+)\s*\(/gm],
  scala: [/\bdef\s+(?<nom>\w+)/gm],
  swift: [/\bfunc\s+(?<nom>\w+)/gm, /(?<![\w.])(?<nom>init)\s*[?!]?\s*\(/gm],
  php: [/\bfunction\s+&?(?<nom>\w+)\s*\(/gm],
  // Java, C#, C, C++, Dart, Groovy : « type nom(…) {» ; au moins un mot avant le nom (pas un appel).
  famille_c: [
    /(?:^|(?<=[{;}]))[ \t]*(?:[\w<>[\],.?*&:~@]+[ \t]+)+(?:(?<classe>\w+)(?:<[^>()]*>)?::)?(?<nom>~?\w+)\s*\([^;{()]*(?:\([^()]*\)[^;{()]*)*\)\s*(?:const\s*|noexcept\s*|override\s*|final\s*|async\s*\*?\s*|throws\s+[\w.,\s]+)*(?::[^{;]*)?(?=\{|=>)/gm,
    // C++ : constructeur ou destructeur défini hors de la classe (« Caisse::Caisse(…) : x(y) {»).
    /^[ \t]*(?<classe>\w+)::(?<nom>~?\w+)\s*\([^;{()]*(?:\([^()]*\)[^;{()]*)*\)\s*(?:noexcept\s*)?(?::[^{;]*)?(?=\{)/gm,
  ],
  python: [/^(?<ind>[ \t]*)(?:async\s+)?def\s+(?<nom>\w+)\s*\(/gm],
  ruby: [/^(?<ind>[ \t]*)def\s+(?:self\.)?(?<nom>[\w?!=]+)/gm],
  elixir: [/^(?<ind>[ \t]*)defp?\s+(?<nom>[\w?!]+)/gm],
  lua: [/^(?<ind>[ \t]*)(?:local\s+)?function\s+(?<nom>[\w.:]+)/gm, /^(?<ind>[ \t]*)(?:local\s+)?(?<nom>[\w.]+)\s*=\s*function\b/gm],
  shell: [/^[ \t]*(?:function\s+)?(?<nom>[\w-]+)\s*\(\)\s*\{/gm, /^[ \t]*function\s+(?<nom>[\w-]+)\s*\{/gm],
  powershell: [/\bfunction\s+(?<nom>[\w-]+)/gm],
  autre: [/\b(?:function|func|fn|def|defn|proc|sub|fun|procedure)\s+(?<nom>[\w!?-]+)/gm],
};
const FAMILLE = { typescript: "js", javascript: "js", vue: "js", svelte: "js", astro: "js", java: "famille_c", csharp: "famille_c", c: "famille_c", objc: "famille_c", dart: "famille_c", groovy: "famille_c" };
const familleDe = (l) => FAMILLE[l.id] || l.id;
/** La même expression, avec la position de chaque groupe (drapeau d). */
const avecIndices = (re) => (re.flags.includes("d") ? re : Object.assign(new RegExp(re.source, `${re.flags}d`), { parenthese: re.parenthese }));

/** Les paramètres d'une liste « a: T, b = 1 » (style nom-type) ou « T a, U b » (style type-nom). */
function parametres(texte, style) {
  const res = [];
  let n = 0;
  let courant = "";
  const morceaux = [];
  for (const c of texte) {
    if ("<([{".includes(c)) n++;
    else if (">)]}".includes(c)) n--;
    if (c === "," && n === 0) (morceaux.push(courant), (courant = ""));
    else courant += c;
  }
  morceaux.push(courant);
  for (const brut of morceaux) {
    let p = brut.replace(/@\w+(\([^)]*\))?/g, " ").split(/=(?!>)/)[0].trim();
    p = p.replace(/^(?:(?:final|val|var|private|public|protected|internal|readonly|mut|ref|out|in|params|override|required|const|let|inout|\.\.\.|\*\*?)\s+)+/, "").trim();
    if (!p || /^&?\s*(mut\s+)?self$|^(self|cls|this|_)$/.test(p)) continue;
    let nom;
    let type;
    if (style === "type-nom") {
      const m = /^(.*?)([$\w]+)\s*$/.exec(p.replace(/^this\./, ""));
      if (!m) continue;
      nom = m[2].replace(/^\$/, "");
      type = m[1].trim() || undefined;
    } else if (p.includes(":")) {
      [nom, type] = [p.slice(0, p.indexOf(":")).trim(), p.slice(p.indexOf(":") + 1).trim()];
      nom = nom.replace(/[?!]$/, "").split(/\s+/).pop();
    } else {
      const m = /^([$\w]+)(?:\s+(.+))?$/.exec(p);
      if (!m) continue;
      nom = m[1].replace(/^\$/, "");
      type = m[2];
    }
    if (/^[A-Za-z_]\w*$/.test(nom)) res.push(type ? { nom, type } : { nom });
  }
  return res;
}

/** Le texte des paramètres d'une déclaration : entre la première parenthèse après p et sa fermante. */
function texteParametres(code, p) {
  const i = code.indexOf("(", p);
  if (i < 0 || i - p > 300) return "";
  return code.slice(i + 1, fermante(code, i));
}

/** Les décisions d'un langage : leurs positions dans le code nettoyé. */
function decisions(code, l) {
  const pos = [];
  const mots = (l.decisions || []).filter((m) => /^\w+$/.test(m));
  if (mots.length) for (const m of code.matchAll(new RegExp(`(?<![\\w.$-])(?:${mots.join("|")})(?![\\w$])`, "g"))) pos.push(m.index);
  const signes = [...(l.decisions || []).filter((m) => !/^\w+$/.test(m)), ...(l.operateurs || [])];
  for (const s of signes) {
    const re = /^[\w-]+$/.test(s) ? new RegExp(`(?<![\\w-])${s.replace(/-/g, "\\-")}(?![\\w])`, "g") : new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    for (const m of code.matchAll(re)) pos.push(m.index);
  }
  if (l.ternaire) for (const m of code.matchAll(/\s\?\s/g)) pos.push(m.index + 1);
  return pos;
}

/** Rust : les modules de test (#[cfg(test)] mod … { … }) effacés du code. */
function sansTestsRust(code) {
  let res = code;
  for (const m of code.matchAll(/#\[cfg\(test\)\]\s*(?:pub\s+)?mod\s+\w+\s*\{/g)) {
    const debut = m.index;
    const fin = fermante(code, m.index + m[0].length - 1);
    res = res.slice(0, debut) + res.slice(debut, fin + 1).replace(/[^\n]/g, " ") + res.slice(fin + 1);
  }
  return res;
}

function lesFonctions(code, l) {
  const famille = familleDe(l);
  const motifs = FONCTIONS[famille] || (l.blocs === "aucun" ? [] : FONCTIONS.autre);
  const trouvees = new Map();
  for (const motif of motifs) {
    for (const m of code.matchAll(avecIndices(motif))) {
      const nom = m.groups.nom;
      if (!nom || RESERVES.has(nom.replace(/^#/, ""))) continue;
      let fin = m.index + m[0].length;
      let corpsParenthese = null;
      if (motif.parenthese) {
        const ferme = fermante(code, fin);
        const suite = motif.parenthese.exec(code.slice(ferme + 1, ferme + 300));
        if (!suite) continue;
        const ouvre = ferme + suite[0].length;
        corpsParenthese = { debut: ouvre, fin: fermante(code, ouvre) };
        fin = ouvre + 1;
      }
      const debutNom = m.indices.groups.nom[0];
      if (trouvees.has(debutNom)) continue;
      let etendue;
      if (corpsParenthese) etendue = corpsParenthese;
      else if (l.blocs === "indentation" || famille === "elixir" || famille === "lua") etendue = blocIndente(code, m.index + (m.groups.ind || "").length);
      else if (l.blocs === "aucun") etendue = { debut: fin, fin: -1 };
      else if (famille === "js" && /=>\s*$/.test(m[0])) {
        const suite = /^\s*/.exec(code.slice(fin))[0].length + fin;
        etendue = code[suite] === "{" ? { debut: suite, fin: fermante(code, suite) } : { debut: suite, fin: Math.max(suite, (code.indexOf("\n", suite) + 1 || code.length + 1) - 1) };
      } else etendue = corps(code, famille === "js" || famille === "famille_c" ? fin - 1 : fin, { egal: ["kotlin", "scala", "famille_c"].includes(famille), finDeLigne: ["kotlin", "scala"].includes(famille) });
      if (!etendue) continue;
      trouvees.set(debutNom, { nom: nom.replace(/^#/, ""), position: debutNom, prive: nom.startsWith("#") || nom.startsWith("_"), entete: code.slice(Math.max(code.lastIndexOf("\n", m.index), code.lastIndexOf("{", m.index), code.lastIndexOf("}", m.index), code.lastIndexOf(";", m.index)) + 1, fin), recepteur: m.groups.recepteur, classe: m.groups.classe, ...etendue });
    }
  }
  const liste = [...trouvees.values()].sort((a, b) => a.position - b.position);
  // Langages sans blocs : une fonction va jusqu'à la suivante.
  liste.forEach((f, i) => {
    if (f.fin < 0) f.fin = i + 1 < liste.length ? liste[i + 1].position - 1 : code.length;
  });
  return liste;
}

// Classes et contrats : { re, sorte, groupes : etend (une classe), impl (liste de contrats), bases (liste mêlée) }.
const CLASSES = {
  js: [
    { re: /\bclass\s+(?<nom>[A-Za-z_$][\w$]*)(?:\s*<[^{]*?>)?(?:\s+extends\s+(?<etend>[\w$.]+)(?:<[^{]*?>)?(?:\([^)]*\))?)?(?:\s+implements\s+(?<impl>[^{]+))?\s*\{/g, sorte: "classe" },
    { re: /\binterface\s+(?<nom>[A-Za-z_$][\w$]*)(?:\s*<[^{]*?>)?(?:\s+extends\s+[^{]+)?\s*\{/g, sorte: "port" },
  ],
  famille_c: [
    { re: /\b(?:class|record|struct)\s+(?<nom>\w+)(?:\s*<[^{;]*?>)?(?:\s*\([^)]*\))?(?:\s+extends\s+(?<etend>[\w.]+)(?:<[^{]*?>)?)?(?:\s+with\s+[^{]+?)?(?:\s+implements\s+(?<impl>[^{]+?))?(?:\s*:\s*(?<bases>[^{;]+?))?\s*(?:where[^{]+)?\{/g, sorte: "classe" },
    { re: /\binterface\s+(?<nom>\w+)(?:\s*<[^{]*?>)?[^{;]*\{/g, sorte: "port" },
    { re: /@interface\s+(?<nom>\w+)\s*:\s*(?<etend>\w+)/g, sorte: "classe" },
    { re: /@protocol\s+(?<nom>\w+)/g, sorte: "port" },
  ],
  kotlin: [
    { re: /\b(?:(?:data|sealed|abstract|open|enum|inner|value)\s+)*class\s+(?<nom>\w+)(?:<[^>]*>)?(?<ctor>\s*(?:(?:private|internal|protected|public)\s+)?(?:constructor\s*)?\([^)]*\))?(?:\s*:\s*(?<bases>[^{\n]+))?/g, sorte: "classe" },
    { re: /\binterface\s+(?<nom>\w+)/g, sorte: "port" },
  ],
  scala: [
    { re: /\b(?:case\s+)?class\s+(?<nom>\w+)(?:\[[^\]]*\])?(?<ctor>\s*\([^)]*\))?(?:\s+extends\s+(?<etend>[\w.]+)(?:\[[^\]]*\])?(?:\([^)]*\))?)?(?<impl>(?:\s+with\s+[\w.]+)*)/g, sorte: "classe" },
    { re: /\btrait\s+(?<nom>\w+)/g, sorte: "port" },
  ],
  swift: [
    { re: /\b(?:class|struct|actor)\s+(?<nom>\w+)(?:<[^>{]*>)?(?:\s*:\s*(?<bases>[^{]+))?\{/g, sorte: "classe" },
    { re: /\bprotocol\s+(?<nom>\w+)/g, sorte: "port" },
  ],
  php: [
    { re: /\bclass\s+(?<nom>\w+)(?:\s+extends\s+(?<etend>[\w\\]+))?(?:\s+implements\s+(?<impl>[^{]+))?\s*\{/g, sorte: "classe" },
    { re: /\binterface\s+(?<nom>\w+)[^{]*\{/g, sorte: "port" },
  ],
  python: [{ re: /^(?<ind>[ \t]*)class\s+(?<nom>\w+)\s*(?:\((?<bases>[^)]*)\))?\s*:/gm, sorte: "classe" }],
  ruby: [{ re: /^(?<ind>[ \t]*)class\s+(?<nom>[\w:]+)(?:\s*<\s*(?<etend>[\w:]+))?/gm, sorte: "classe" }],
  elixir: [{ re: /^(?<ind>[ \t]*)defmodule\s+(?<nom>[\w.]+)/gm, sorte: "classe" }],
  rust: [
    { re: /\bstruct\s+(?<nom>\w+)/g, sorte: "classe" },
    { re: /\btrait\s+(?<nom>\w+)(?:<[^{]*?>)?[^{;]*\{/g, sorte: "port" },
  ],
  go: [
    { re: /\btype\s+(?<nom>\w+)\s+struct\s*\{/g, sorte: "classe" },
    { re: /\btype\s+(?<nom>\w+)\s+interface\s*\{/g, sorte: "port" },
  ],
};
const famille = (l) => (["typescript", "javascript", "vue", "svelte", "astro"].includes(l.id) ? "js" : ["java", "csharp", "c", "objc", "dart", "groovy"].includes(l.id) ? "famille_c" : l.id);

const liste = (s) => (s || "").split(",").map((x) => x.replace(/<.*$|\[.*$|\(.*$/s, "").replace(/^\s*(?:public|private|protected|virtual)\s+/, "").trim()).filter((x) => /^[\w$.\\:]+$/.test(x)).map((x) => x.split(/[.\\:]+/).pop());

function lesClasses(code, l, fonctions) {
  const f = famille(l);
  const res = [];
  const ligneDe = lignes(code);
  for (const { re, sorte } of CLASSES[f] || []) {
    for (const m of code.matchAll(avecIndices(re))) {
      const g = m.groups;
      const nom = g.nom.split(/[.:]+/).pop();
      if (res.some((c) => c.nom === nom)) continue;
      let etendue;
      if (l.blocs === "indentation" || f === "elixir") etendue = blocIndente(code, m.index + (g.ind || "").length);
      else if (m[0].endsWith("{")) etendue = { debut: m.index + m[0].length - 1, fin: fermante(code, m.index + m[0].length - 1) };
      else etendue = corps(code, m.index + m[0].length, { finDeLigne: ["kotlin", "scala"].includes(f) }) || { debut: m.index + m[0].length, fin: m.index + m[0].length };
      let etend = g.etend ? g.etend.split(/[.\\:]+/).pop() : undefined;
      let implemente = f === "scala" ? (g.impl || "").split(/\s+with\s+/).map((x) => x.trim()).filter(Boolean) : liste(g.impl);
      let sorteFinale = sorte;
      if (g.bases) {
        const bases = liste(g.bases);
        if (f === "python") {
          if (bases.some((b) => /^(Protocol|ABC)$/.test(b))) sorteFinale = "port";
          etend = bases.find((b) => !/^(Protocol|ABC|object|Generic|metaclass)$/.test(b));
        } else if (f === "kotlin") {
          const avecAppel = (g.bases.match(/[\w.]+\s*(?:<[^>]*>)?\s*\(/g) || []).map((x) => x.replace(/[<(].*$/s, "").trim().split(".").pop());
          etend = avecAppel[0];
          implemente = bases.filter((b) => b !== etend);
        } else if (l.id === "csharp") {
          etend = bases.find((b) => !/^I[A-Z]/.test(b));
          implemente = bases.filter((b) => b !== etend);
        } else {
          // Swift, C++ : la première base peut être une classe ou un contrat ; on garde les deux, à trier par nom plus tard.
          etend = undefined;
          implemente = bases;
        }
      }
      const methodesF = fonctions.filter((x) => x.position > etendue.debut && x.position <= etendue.fin && !fonctions.some((y) => y !== x && y.debut < x.position && x.position <= y.fin && y.position > etendue.debut));
      if (sorteFinale === "port" && !methodesF.length && f !== "go" && f !== "rust") {
        // Contrat sans corps de méthode : ses signatures « nom( » au premier niveau.
        const corpsTexte = code.slice(etendue.debut + 1, etendue.fin);
        if (!/[\w$]+\s*[?]?\s*(?:<[^>]*>)?\s*\(|[\w$]+\s*:\s*\([^)]*\)\s*=>/.test(corpsTexte)) continue;
      }
      res.push({ sorte: sorteFinale, nom, position: m.index, ligne: ligneDe(m.indices.groups.nom[0]), etend, implemente, ctor: g.ctor, etendue, methodesF });
    }
  }
  return res;
}

/** Les signatures déclarées au premier niveau du corps d'un contrat : « fn nom(…); », « nom(…): T; », « Type Nom(…); » ;
 *  garder(i) : la position compte (sections publiques d'une classe C++). → [{ nom, parametres }] */
function signaturesDuContrat(code, etendue, style, garder = () => true) {
  const res = [];
  let n = 0;
  for (let i = etendue.debut + 1; i < etendue.fin; i++) {
    const c = code[i];
    if (c === "{" || c === "(" || c === "[") n++;
    else if (c === "}" || c === ")" || c === "]") n--;
    if (n !== 0 || !(i === etendue.debut + 1 || /[\n;{}:]/.test(code[i - 1])) || !garder(i)) continue;
    const m = /^\s*(?:@\w+\s+|(?:pub|public|abstract|async|static|override|readonly|virtual|suspend|mutating|func|fun|fn|def|function|unsafe)\s+|[\w<>[\],.?*&]+\s+(?=[\w$]+\s*[?!]?\s*(?:<[^>()]*>)?\s*\())*([\w$]+)\s*[?!]?\s*(?:<[^>()]*>)?\s*\(/.exec(code.slice(i, i + 300));
    if (!m || RESERVES.has(m[1]) || res.some((x) => x.debut === i + m.index)) continue;
    res.push({ nom: m[1], parametres: parametres(texteParametres(code, i + m[0].length - 1), style), debut: i + m.index });
  }
  return res;
}
const enTexte = (sig) => `${sig.nom}(${sig.parametres.map((p) => p.nom).join(", ")})`;

/** C++ : les positions publiques du corps d'une classe (sections « public: » ; une struct commence publique). */
function sectionsPubliques(code, etendue, struct) {
  const corpsTexte = code.slice(etendue.debut + 1, etendue.fin);
  const etiquettes = [...corpsTexte.matchAll(/(?:^|[\n;{}])\s*(public|private|protected)\s*(?:slots|Q_SLOTS)?\s*:(?!:)/g)].map((m) => ({ pos: etendue.debut + 1 + m.index, publique: m[1] === "public" }));
  return (i) => {
    let publique = struct;
    for (const e of etiquettes) if (e.pos < i) publique = e.publique;
    return publique;
  };
}

/** Signature courte d'une méthode : « inserer(utilisateurId, donnees) ». */
const signature = (code, fn, style) => `${fn.nom}(${parametres(texteParametres(code, fn.position), style).map((p) => p.nom).join(", ")})`;

function structure(codeBrut, l) {
  const code = l.id === "rust" ? sansTestsRust(codeBrut) : codeBrut;
  const ligneDe = lignes(code);
  const fonctions = lesFonctions(code, l);
  // Complexité : chaque décision va à la fonction la plus intérieure qui la contient.
  const valeurs = fonctions.map(() => 1);
  for (const p of decisions(code, l)) {
    let meilleure = -1;
    for (let i = 0; i < fonctions.length; i++) {
      const fn = fonctions[i];
      if (fn.debut <= p && p <= fn.fin && (meilleure < 0 || fn.fin - fn.debut < fonctions[meilleure].fin - fonctions[meilleure].debut)) meilleure = i;
    }
    if (meilleure >= 0) valeurs[meilleure]++;
  }
  const style = l.parametres || "nom-type";
  const classes = lesClasses(code, l, fonctions);
  const f = famille(l);
  const publique = (fn) => !fn.prive && !/\b(private|fileprivate|protected)\b/.test(fn.entete) && !(f === "rust" && !/\bpub\b/.test(fn.entete)) && !(f === "go" && !/^[A-Z]/.test(fn.nom)) && !/^(constructor|__init__|__construct|initialize|init|new)$/.test(fn.nom) && !/^__\w+__$/.test(fn.nom);
  const constructeurDe = (c, fns) => {
    if (c.ctor) return parametres(c.ctor.replace(/^[^(]*\(/, "").replace(/\)\s*$/, ""), style);
    const fn = fns.find((x) => ["constructor", "__init__", "__construct", "initialize", "init", "new", c.nom].includes(x.nom));
    return fn ? parametres(texteParametres(code, fn.position), style) : [];
  };
  // Rust : méthodes et contrats des blocs impl ; Go : fonctions à récepteur et New<Type>.
  if (f === "rust") {
    for (const m of code.matchAll(/\bimpl(?:<[^{]*?>)?\s+(?:(?<trait>[\w:]+)(?:<[^{]*?>)?\s+for\s+)?(?<type>[\w:]+)(?:<[^{]*?>)?\s*(?:where[^{]*)?\{/g)) {
      const type = m.groups.type.split("::").pop();
      const c = classes.find((x) => x.nom === type && x.sorte === "classe");
      if (!c) continue;
      const debut = m.index + m[0].length - 1;
      const fin = fermante(code, debut);
      const fns = fonctions.filter((x) => x.position > debut && x.position < fin);
      if (m.groups.trait) c.implemente.push(m.groups.trait.split("::").pop());
      c.methodesImpl = [...(c.methodesImpl || []), ...fns.filter((x) => m.groups.trait || publique(x))];
      if (!c.ctorTrouve && fns.some((x) => x.nom === "new")) c.ctorTrouve = parametres(texteParametres(code, fns.find((x) => x.nom === "new").position), style);
    }
  }
  if (f === "go") {
    for (const fn of fonctions) {
      const recepteur = fn.recepteur && /(\w+)\s*$/.exec(fn.recepteur.replace(/[*\[\]]/g, " "));
      const c = recepteur && classes.find((x) => x.nom === recepteur[1] && x.sorte === "classe");
      if (c && publique(fn)) c.methodesImpl = [...(c.methodesImpl || []), fn];
      const nouveau = /^New(\w+)$/.exec(fn.nom);
      const cn = nouveau && classes.find((x) => x.nom === nouveau[1]);
      if (cn && !cn.ctorTrouve) cn.ctorTrouve = parametres(texteParametres(code, fn.position), style);
    }
  }
  // C++ : méthodes déclarées dans les sections publiques de la classe (en-tête), classe abstraite pure = contrat.
  if (l.id === "c") {
    for (const c of classes) {
      if (c.sorte !== "classe" || c.etendue.fin <= c.etendue.debut) continue;
      const struct = /^struct\b/.test(code.slice(c.position, c.position + 7));
      c.signatures = signaturesDuContrat(code, c.etendue, style, sectionsPubliques(code, c.etendue, struct));
      const corpsTexte = code.slice(c.etendue.debut + 1, c.etendue.fin);
      if (/\bvirtual\b[^;{}]*\)\s*(?:const\s*)?(?:noexcept\s*)?=\s*0\s*;/.test(corpsTexte) && !/\)\s*(?:const\s*)?\{/.test(corpsTexte.replace(/~\w+\s*\(\s*\)\s*(?:=\s*default\s*;|\{\s*\})/g, ""))) c.sorte = "port";
    }
  }
  return {
    fonctions: fonctions.map((fn, i) => ({ nom: fn.nom, ligne: ligneDe(fn.position), valeur: valeurs[i] })),
    classes: classes.map((c) => {
      const methodes = (c.methodesImpl || c.methodesF.filter(publique)).filter((fn) => fn.nom !== c.nom);
      const ctorDeclare = c.signatures && c.signatures.find((x) => x.nom === c.nom && x.parametres.length);
      const ctor = c.ctorTrouve || (ctorDeclare ? ctorDeclare.parametres : constructeurDe(c, c.methodesF));
      return {
        sorte: c.sorte,
        nom: c.nom,
        ligne: c.ligne,
        etend: c.etend,
        implemente: [...new Set(c.implemente)],
        methodes: [...new Set([...methodes.map((fn) => signature(code, fn, style)), ...(c.sorte === "port" && l.blocs === "accolades" && !c.signatures ? signaturesDuContrat(code, c.etendue, style).map(enTexte) : []), ...(c.signatures || []).filter((x) => x.nom !== c.nom && !x.nom.startsWith("~")).map(enTexte)])].slice(0, 40),
        constructeur: ctor.map((p) => (p.type ? `${p.nom}: ${p.type.replace(/\s+/g, " ").slice(0, 80)}` : p.nom)),
        typesConstructeur: ctor.flatMap((p) => (p.type ? p.type.match(/[A-Z][\w]*/g) || [] : [])),
      };
    }),
  };
}

module.exports = { structure, parametres, fermante, RESERVES };
