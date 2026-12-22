// Pulse – le lecteur commun de la visite (/pulse:overview, pulse-aidd impact et carte) : il lit le code de
// l'application dans n'importe quel langage reconnu (langages.js), seul ou à côté d'un pack de pile. Même contrat
// que le module « overview: » d'un pack (scripts/overview/pack.js), lancé de la même façon dans un processus à part.
//
// collecter({ racine, fichiers, ignorer }) (ignorer : identifiants des langages qu'un pack a déjà lus) → { elements,
// fichiers (graphe), illisibles, dependances: { imports, paquets, groupes, fourni, mesures, enveloppes }, complexite,
// langages } :
//   - chaque fichier de code est nettoyé (commentaires, chaînes : nettoyer.js), puis lu en deux passages : ce qu'il
//     déclare (paquets, espaces de noms, modules), puis ses imports (imports.js), ses fonctions et leur complexité,
//     ses classes et contrats (structure.js), ses écrans, actions, adresses et champs (cadres.js), ses tables et les
//     tables qu'il écrit ou lit (tables.js), les réglages qu'il lit (reglages.js) ;
//   - le graphe relie aussi l'appel d'une commande ou d'une adresse (invoke("x"), fetch("/x"), client.post("/x")) au
//     fichier qui la déclare, un type nommé à son fichier dans les langages sans import de fichier (C#, Java, Kotlin,
//     Swift, Go), et un en-tête C ou C++ à son implémentation (enveloppes : changer l'implémentation touche ceux qui
//     incluent l'en-tête, sans boucle d'imports) ;
//   - cadres.finir reçoit de quoi résoudre une route : le fichier qu'un nom importé désigne (préfixe d'un routeur
//     monté) et la fonction ou la méthode qui la traite (gestionnaire, cherché par son module ou sa classe, sinon parmi
//     les fichiers atteints en quatre pas ou du même dossier) ;
//   - liens entre éléments : écran → actions atteintes en trois fichiers, et adresses HTTP qu'un de ces fichiers
//     appelle (méthode comprise) ; action → tables écrites ou lues, classes et contrats atteints en deux fichiers (le
//     sien compris ; un contrat mène aux classes qui le remplissent, un en-tête à son implémentation ; une classe de
//     modèle reste représentée par sa table) ; classe → contrat rempli (implemente), classe étendue (herite), type d'un
//     paramètre du constructeur (utilise) ;
//   - groupes : le dossier qui porte le sens, après les dossiers de rangement (src, lib, app, main, java…) et les
//     dossiers de paquet Java, Kotlin, Scala qui ne contiennent qu'un dossier (com/societe/projet), puis leurs
//     sous-paquets ; un sous-projet (Cargo.toml, package.json, go.mod…) garde son nom en tête ; un groupe de plus de 60
//     fichiers se partage selon ses sous-dossiers.
// Les fichiers de test entrent dans le graphe (pour rattacher le code aux US) mais pas dans les éléments, les
// dépendances ni la complexité. Jamais lus : dépendances embarquées (vendor, third_party, .venv, target…), fichiers
// produits (*.min.js, *.d.ts, *.g.dart, *_pb2.py…), migrations Python, documents (docs/, aidd_docs/, .github/).
// Plafonds : 5 000 fichiers de code, 300 Ko par fichier ; au-delà, le fichier est compté dans « illisibles ».
"use strict";

const fs = require("fs");
const path = require("path");
const { langageDe } = require("./langages");
const { nettoyer } = require("./nettoyer");
const { structure } = require("./structure");
const { Imports } = require("./imports");
const { Cadres, humaniser } = require("./cadres");
const { Tables } = require("./tables");
const { lireReglages, elementsReglages } = require("./reglages");

const P = path.posix;
const FICHIERS_MAX = 5000;
const TAILLE_MAX = 300 * 1024;
const SEUIL_COMPLEXITE = 10;
const COMPLEXITES_MAX = 50;
const GROUPE_MAX = 60;
const IGNORES = /^(docs|aidd_docs|\.github|\.claude|\.pulse)\/|(^|\/)(vendor|third_party|third-party|\.venv|venv|env|target|Pods|\.gradle|obj|__pycache__|\.dart_tool|\.mypy_cache|\.pytest_cache|bower_components|jspm_packages|\.svelte-kit|\.nuxt|\.output|\.astro|out|gen)\//;
const PRODUITS = /\.min\.[jc]ss?$|\.bundle\.js$|\.d\.ts$|\.g\.dart$|\.freezed\.dart$|\.pb\.go$|_pb2(_grpc)?\.py$|\.generated\.\w+$|\.designer\.cs$|(^|\/)migrations\/[^/]+\.py$|(^|\/)(package-lock|yarn\.lock|pnpm-lock)/;
const TEST = /(^|\/)(tests?|__tests__|spec|specs|e2e|androidTest|testFixtures|Tests)\/|\.(test|spec)\.[^/]+$|[_-](test|spec)\.[^/]+$|(^|\/)test_[^/]*\.py$|Tests?\.(cs|java|kt|swift|scala)$|_test\.go$/;
const RANGEMENT = new Set(["src", "lib", "app", "source", "sources", "Sources", "main", "java", "kotlin", "scala", "groovy", "internal", "pkg", "cmd", "crates", "packages", "apps", "modules", "include", "server", "client", "frontend", "backend", "features", "domains", "contexts"]);
const MANIFESTES = /(^|\/)(Cargo\.toml|package\.json|go\.mod|pyproject\.toml|setup\.py|composer\.json|Gemfile|pom\.xml|build\.gradle(\.kts)?|[^/]+\.csproj|pubspec\.yaml|mix\.exs|Package\.swift)$/;

/** Le groupe d'un fichier (partie de l'atlas), d'après l'arbre des dossiers du code. */
function groupeur(fichiers, tous) {
  const sousProjets = new Set(tous.filter((f) => MANIFESTES.test(f)).map((f) => P.dirname(f)).filter((d) => d !== "."));
  const enfants = new Map(); // dossier → Set(sous-dossiers)
  const directs = new Map(); // dossier → nombre de fichiers de code
  const totaux = new Map(); // dossier → nombre de fichiers de code en dessous
  for (const f of fichiers) {
    const parties = f.split("/");
    for (let i = 1; i < parties.length; i++) totaux.set(parties.slice(0, i).join("/"), (totaux.get(parties.slice(0, i).join("/")) || 0) + 1);
    for (let i = 0; i < parties.length - 1; i++) {
      const parent = parties.slice(0, i).join("/");
      if (!enfants.has(parent)) enfants.set(parent, new Set());
      enfants.get(parent).add(parties.slice(0, i + 1).join("/"));
    }
    const d = parties.slice(0, -1).join("/");
    directs.set(d, (directs.get(d) || 0) + 1);
  }
  return (f) => {
    const parties = f.split("/").slice(0, -1);
    if (!parties.length) return "(racine)";
    let i = 0;
    // Sous-projet en tête (src-tauri/, backend/…), puis dossiers de rangement et dossiers de passage.
    if (sousProjets.has(parties[0])) i = 1;
    // Les dossiers de paquet Java, Kotlin, Scala (com/societe/projet) se traversent tant qu'ils ne contiennent qu'un dossier.
    let paquetJvm = false;
    while (i < parties.length) {
      const d = parties.slice(0, i + 1).join("/");
      const passage = paquetJvm && !directs.get(d) && (enfants.get(d) || new Set()).size === 1;
      if (["java", "kotlin", "scala", "groovy"].includes(parties[i])) paquetJvm = true;
      if (RANGEMENT.has(parties[i]) || passage) i++;
      else break;
    }
    // Un groupe de plus de GROUPE_MAX fichiers qui a des sous-dossiers se partage un niveau plus bas.
    // Paquet Java, Kotlin, Scala : la racine du projet (com/societe/projet) se partage selon ses sous-paquets.
    let n = Math.min(parties.length, i + 1 + (paquetJvm && i + 1 < parties.length ? 1 : 0));
    while (n < parties.length && (totaux.get(parties.slice(0, n).join("/")) || 0) > GROUPE_MAX) n++;
    return parties.slice(0, n).join("/") || "(racine)";
  };
}

function collecter({ racine, fichiers = [], ignorer = [] }) {
  const illisibles = [];
  const code = [];
  for (const f of fichiers) {
    const l = langageDe(f);
    if (!l || ignorer.includes(l.id) || IGNORES.test(f) || PRODUITS.test(f)) continue;
    code.push({ f, l });
  }
  if (code.length > FICHIERS_MAX) illisibles.push(`code au-delà de ${FICHIERS_MAX} fichiers, non lu`);
  const lus = [];
  for (const { f, l } of code.slice(0, FICHIERS_MAX)) {
    let texte;
    try {
      const p = path.join(racine, f);
      if (fs.statSync(p).size > TAILLE_MAX) {
        illisibles.push(`${f} (plus de 300 Ko)`);
        continue;
      }
      texte = fs.readFileSync(p, "utf8");
    } catch {
      continue;
    }
    if (texte.includes("\u0000")) continue;
    lus.push({ f, l, texte, n: nettoyer(texte, l) });
  }
  const lire = (f) => {
    const deja = lus.find((x) => x.f === f);
    if (deja) return deja.texte;
    try {
      return fs.readFileSync(path.join(racine, f), "utf8");
    } catch {
      return null;
    }
  };
  const imports = new Imports(fichiers, { lire });
  for (const x of lus) imports.preparer(x.f, x.l, x.texte, x.n);

  const graphe = {};
  const importsReels = {};
  const paquets = {};
  const mesures = {};
  const complexite = [];
  // Les paquets JavaScript du projet : le routage par fichiers ne s'applique qu'au cadre présent (Next, Nuxt…).
  const paquetsJs = new Set();
  for (const f of fichiers.filter((x) => /(^|\/)package\.json$/.test(x) && !IGNORES.test(x))) {
    try {
      const j = JSON.parse(lire(f) || "{}");
      for (const cle of ["dependencies", "devDependencies", "peerDependencies"]) for (const nom of Object.keys(j[cle] || {})) paquetsJs.add(nom);
    } catch {
      // package.json illisible : ignoré
    }
  }
  const cadres = new Cadres({ paquets: paquetsJs });
  const tables = new Tables();
  const reglagesTrouves = [];
  const classes = [];
  const composants = new Map();
  const fonctionsParNom = new Map(); // nom → [{ chemin, ligne }]
  const codes = []; // { f, code, ligneDe } hors tests (usages des tables par leurs classes de modèle)
  const langages = {};
  const lier = (de, vers, ligne, types) => {
    if (!vers || vers === de) return;
    if (!graphe[de]) graphe[de] = [];
    if (!graphe[de].includes(vers)) graphe[de].push(vers);
    if (!importsReels[de]) importsReels[de] = [];
    if (!importsReels[de].some((x) => x.vers === vers)) importsReels[de].push(types ? { vers, ligne, types: true } : { vers, ligne });
  };
  for (const x of lus) {
    const test = TEST.test(x.f);
    const r = imports.lire(x.f, x.l, x.texte, x.n);
    for (const i of r.liens) lier(x.f, i.vers, i.ligne, i.types);
    if (!test && r.paquets.length) paquets[x.f] = r.paquets.filter((p, k, t) => t.findIndex((q) => q.nom === p.nom) === k);
    if (!test) langages[x.l.nom] = (langages[x.l.nom] || 0) + 1;
    if (x.l.blocs !== "aucun" && !test) {
      const s = structure(x.n.code, x.l);
      for (const fn of s.fonctions) (fonctionsParNom.get(fn.nom) || fonctionsParNom.set(fn.nom, []).get(fn.nom)).push({ chemin: x.f, ligne: fn.ligne });
      codes.push({ f: x.f, code: x.n.code, ligneDe: x.n.ligneDe });
      if (s.fonctions.length) mesures[x.f] = s.fonctions.map((fn) => [fn.valeur, fn.nom, fn.ligne]);
      for (const fn of s.fonctions) if (fn.valeur > SEUIL_COMPLEXITE) complexite.push({ chemin: x.f, nom: fn.nom, ligne: fn.ligne, valeur: fn.valeur });
      for (const c of s.classes) classes.push({ ...c, chemin: x.f });
    } else if (x.l.id === "autre" && !test) {
      const s = structure(x.n.code, x.l);
      if (s.fonctions.length) mesures[x.f] = s.fonctions.map((fn) => [fn.valeur, fn.nom, fn.ligne]);
    }
    if (["typescript", "javascript", "vue", "svelte", "astro"].includes(x.l.id)) {
      for (const m of x.n.code.matchAll(/\b(?:export\s+)?(?:default\s+)?(?:function|class|const)\s+([A-Z]\w+)/g)) if (!composants.has(m[1])) composants.set(m[1], x.f);
      if (/\.(vue|svelte)$/.test(x.f)) composants.set(P.basename(x.f).replace(/\.\w+$/, ""), x.f);
    }
    if (!test) {
      cadres.lire(x.f, x.l, x.texte, x.n);
      tables.lire(x.f, x.l, x.texte, x.n);
      for (const g of lireReglages(x.f, x.l, x.texte, x.n)) reglagesTrouves.push({ ...g, chemin: x.f });
    }
  }
  for (const f of fichiers.filter((x) => /\.xaml$/i.test(x) && !IGNORES.test(x))) cadres.xaml(f, lire(f) || "");
  for (const f of fichiers.filter((x) => /\.(cshtml|razor)$/i.test(x) && !IGNORES.test(x) && !TEST.test(x) && !/(^|\/)_[^/]*$/.test(x))) cadres.razor(f, lire(f) || "");
  for (const [de, liens] of Object.entries(imports.parNom())) for (const i of liens) lier(de, i.vers, i.ligne);
  // C, C++ : un en-tête mène à son fichier d'implémentation (même dossier, même nom) ; changer l'implémentation
  // touche ceux qui incluent l'en-tête (enveloppes, pour pulse-aidd impact), sans compter de boucle d'imports.
  const enveloppes = {};
  const ensemble = new Set(fichiers);
  for (const x of lus) {
    if (x.l.id !== "c" || !/\.(h|hh|hpp|hxx)$/.test(x.f)) continue;
    const base = x.f.replace(/\.\w+$/, "");
    const impl = [".cpp", ".cc", ".cxx", ".c", ".m", ".mm"].map((e) => base + e).find((g) => ensemble.has(g));
    if (!impl) continue;
    if (!graphe[x.f]) graphe[x.f] = [];
    if (!graphe[x.f].includes(impl)) graphe[x.f].push(impl);
    (enveloppes[impl] = enveloppes[impl] || []).push(x.f);
  }

  /** Le candidat atteint depuis « depuis » en quelques pas du graphe (ou dans son dossier) ; null sinon. */
  const proche = (candidats, depuis) => {
    const vus = new Set([depuis]);
    let front = [depuis];
    for (let i = 0; i < 4 && front.length; i++) {
      const trouve = candidats.find((c) => front.includes(c.chemin));
      if (trouve) return trouve;
      const suivant = [];
      for (const f of front) for (const g of graphe[f] || []) if (!vus.has(g)) vus.add(g), suivant.push(g);
      front = suivant;
    }
    return candidats.find((c) => c.chemin === depuis || P.dirname(c.chemin) === P.dirname(depuis)) || null;
  };
  const classesParNom = new Map();
  for (const c of classes) if (!classesParNom.has(c.nom)) classesParNom.set(c.nom, c);
  /** Le gestionnaire nommé d'une route : la méthode d'une classe, ou une fonction (la plus proche si le nom se répète). */
  const trouver = ({ nom, classe, module }, depuis) => {
    if (classe) {
      const c = classesParNom.get(classe);
      if (!c) return null;
      const fn = nom && (fonctionsParNom.get(nom) || []).find((x) => x.chemin === c.chemin);
      return { chemin: c.chemin, ligne: fn ? fn.ligne : c.ligne };
    }
    const candidats = fonctionsParNom.get(nom) || [];
    // « routes::lister », « views.liste » : le module (ou l'objet) qui qualifie le nom départage les homonymes.
    const parModule = module && candidats.filter((c) => P.basename(c.chemin).replace(/\.\w+$/, "") === module || P.basename(P.dirname(c.chemin)) === module);
    return nom ? proche(parModule && parModule.length ? parModule : candidats, depuis) : null;
  };
  /** Le fichier qu'un nom importé désigne dans f (import, require, from … import, use), ou un module écrit (a.b.urls). */
  const cible = (f, nom, ligne) => {
    const liens = importsReels[f] || [];
    if (/[/]|^\./.test(nom)) return (liens.find((i) => i.ligne === ligne) || {}).vers || null;
    if (/\./.test(nom)) {
      const fin = `${nom.replace(/\./g, "/")}.py`;
      return fichiers.find((x) => x === fin || x.endsWith(`/${fin}`)) || null;
    }
    const x = lus.find((y) => y.f === f);
    if (!x) return null;
    const e = nom.replace(/[$]/g, "\\$");
    const declaration = new RegExp(`\\bimport\\s+(?:type\\s+)?(?:${e}\\b|\\{[^}]*\\b${e}\\b[^}]*\\}|\\*\\s+as\\s+${e}\\b)|\\b${e}\\s*=\\s*require\\s*\\(|^\\s*from\\s+[\\w.]+\\s+import\\s+[^\\n]*\\b${e}\\b|^\\s*import\\s+[\\w.]*\\b${e}\\b|\\buse\\s+[^;]*\\b${e}\\b`, "m").exec(x.n.code);
    if (declaration) {
      const debut = x.n.ligneDe(declaration.index);
      const finLigne = x.n.ligneDe(declaration.index + declaration[0].length) + 3;
      const candidats = liens.filter((i) => i.ligne >= debut && i.ligne <= finLigne);
      const parNom = candidats.find((i) => P.basename(i.vers).replace(/\.\w+$/, "") === nom);
      if (parNom || candidats.length) return (parNom || candidats[0]).vers;
    }
    return (graphe[f] || []).find((g) => P.basename(g).replace(/\.\w+$/, "") === nom) || null;
  };
  const { elements: elementsCadres, appels, atteints: appelsHttp } = cadres.finir({ composantsDe: (nom) => composants.get(nom) || null, trouver, cible });
  for (const a of appels) lier(a.de, a.vers, a.ligne);
  const { elements: elementsTables, usages, modeles } = tables.finir(codes);
  const classesDeModele = new Set(modeles);

  // Éléments : classes et contrats, reliés par leur nom.
  const elements = new Map();
  const ajouter = (e) => {
    const ancien = elements.get(e.id);
    if (ancien) {
      for (const s of e.sources) if (!ancien.sources.some((x) => x.chemin === s.chemin)) ancien.sources.push(s);
      return ancien;
    }
    const el = { niveau: "repere", liens: [], relations: [], ...e };
    elements.set(e.id, el);
    return el;
  };
  for (const e of [...elementsCadres, ...elementsTables]) ajouter(e);
  const parNom = new Map();
  for (const c of classes) {
    const id = `${c.sorte}:${c.nom}`;
    const details = c.sorte === "port"
      ? { interface: c.nom, methodes: c.methodes.length ? c.methodes : undefined }
      : { classe: c.nom, etend: c.etend || undefined, implemente: c.implemente.length ? c.implemente : undefined, methodes: c.methodes.length ? c.methodes : undefined, constructeur: c.constructeur.length ? c.constructeur : undefined };
    const el = ajouter({ id, type: c.sorte, titre: humaniser(c.nom), sources: [{ chemin: c.chemin, ligne: c.ligne }], details });
    if (!parNom.has(c.nom)) parNom.set(c.nom, el);
  }
  const relier = (el, vers, nature) => {
    if (vers && vers !== el.id && !el.relations.some((r) => r.vers === vers && r.nature === nature)) el.relations.push({ vers, nature });
  };
  for (const c of classes) {
    const el = elements.get(`${c.sorte}:${c.nom}`);
    if (!el || c.sorte !== "classe") continue;
    for (const i of c.implemente) {
      const cible = parNom.get(i);
      if (cible) relier(el, cible.id, cible.type === "port" ? "implemente" : "herite");
    }
    if (c.etend && parNom.get(c.etend)) relier(el, parNom.get(c.etend).id, "herite");
    for (const t of c.typesConstructeur) if (parNom.get(t)) relier(el, parNom.get(t).id, "utilise");
  }

  // Liens par le graphe : écran → actions et adresses ; action → tables, classes et contrats.
  // C, C++ : un en-tête et son implémentation comptent pour un seul pas. Un contrat (interface, trait) mène aussi aux
  // classes qui le remplissent : l'injection de dépendances relie l'appelant à l'implémentation sans import.
  const implDe = new Map(Object.entries(enveloppes).flatMap(([impl, entetes]) => entetes.map((h) => [h, impl])));
  const remplissent = new Map(); // fichier d'un contrat → fichiers des classes qui le remplissent
  for (const c of classes) {
    if (c.sorte !== "classe") continue;
    for (const nom of [...c.implemente, c.etend].filter(Boolean)) {
      const contrat = parNom.get(nom);
      if (!contrat || contrat.type !== "port") continue;
      const f = contrat.sources[0].chemin;
      if (!remplissent.has(f)) remplissent.set(f, new Set());
      remplissent.get(f).add(c.chemin);
    }
  }
  const atteints = (f, profondeur) => {
    const vus = new Set([f]);
    if (implDe.has(f)) vus.add(implDe.get(f));
    let front = [...vus];
    for (let i = 0; i < profondeur; i++) {
      const suivant = [];
      for (const x of front) for (const y of [...(graphe[x] || []), ...(remplissent.get(x) || [])]) for (const z of [y, implDe.get(y)]) if (z && !vus.has(z)) vus.add(z), suivant.push(z);
      front = suivant;
    }
    return vus;
  };
  const parFichier = new Map();
  for (const e of elements.values()) {
    const f = e.sources[0] && e.sources[0].chemin;
    if (!f) continue;
    if (!parFichier.has(f)) parFichier.set(f, []);
    parFichier.get(f).push(e);
  }
  for (const e of elements.values()) {
    if (e.type === "ecran") {
      // Une adresse HTTP n'est reliée que si un fichier atteint l'appelle (méthode comprise) ; les autres actions, par le graphe.
      const fichiersAtteints = atteints(e.sources[0].chemin, 3);
      const appelees = new Set(appelsHttp.filter((a) => fichiersAtteints.has(a.de)).map((a) => a.id));
      for (const f of fichiersAtteints) for (const cible of parFichier.get(f) || []) {
        if (cible.details && cible.details.adresse && cible.type !== "ecran" && !appelees.has(cible.id)) continue;
        if (cible.type === "action") relier(e, cible.id, "appelle");
        else if (cible.type === "entree") relier(e, cible.id, "lit");
      }
    }
    if (e.type === "action") {
      let classesLiees = 0;
      for (const f of atteints(e.sources[0].chemin, 2)) {
        for (const u of usages[f] || []) relier(e, `table:${u.table}`, u.nature);
        // Une classe de modèle (Article, Produit…) est déjà là par sa table.
        for (const cible of parFichier.get(f) || []) if ((cible.type === "classe" || cible.type === "port") && !classesDeModele.has(cible.details.classe) && classesLiees < 6) (relier(e, cible.id, "appelle"), classesLiees++);
      }
    }
  }
  for (const e of elementsReglages(reglagesTrouves)) ajouter(e);

  const groupe = groupeur(lus.filter((x) => !TEST.test(x.f)).map((x) => x.f), fichiers);
  const groupes = {};
  for (const x of lus) if (!TEST.test(x.f)) groupes[x.f] = groupe(x.f);
  const importsSansTests = {};
  for (const [f, liste] of Object.entries(importsReels)) if (!TEST.test(f)) importsSansTests[f] = liste.filter((i) => !TEST.test(i.vers));
  return {
    elements: [...elements.values()].map((e) => (e.relations.length ? e : { ...e, relations: undefined })),
    fichiers: graphe,
    illisibles,
    dependances: { imports: importsSansTests, paquets, groupes, fourni: [], mesures, enveloppes },
    complexite: complexite.sort((a, b) => b.valeur - a.valeur || a.chemin.localeCompare(b.chemin)).slice(0, COMPLEXITES_MAX),
    langages,
  };
}

module.exports = { collecter, groupeur, TEST };
