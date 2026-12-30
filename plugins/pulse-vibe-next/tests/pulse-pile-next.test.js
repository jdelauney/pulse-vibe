// Tests de l'outil du pack (bin/pulse-pile-next) et de la forme de ses références.
// Lancer : node --test plugins/pulse-vibe-next/tests/pulse-pile-next.test.js (nécessite bash dans le PATH)
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const REF = path.join(RACINE, "references");
// Chemin relatif et cwd = racine du plugin : fonctionne avec Git Bash, macOS et Linux.
const lancer = (...args) => spawnSync("bash", ["bin/pulse-pile-next", ...args], { cwd: RACINE, encoding: "utf8" });
const lire = (...p) => fs.readFileSync(path.join(...p), "utf8");
const { texteRecette } = require("../scripts/decouper-recette.js");

const SECTIONS_RECETTE = [
  "## Prerequisites",
  "## Environment variables",
  "## Created or modified files",
  "## Steps",
  "## Gherkin scenarios to add to the spec",
  "## Ready plan tasks",
  "## Tests",
  "## Security points",
  "## Known pitfalls",
];
const RECETTES = ["connexion", "liste", "envoi-email", "email", "double-authentification", "fichiers", "paiement", "langues", "limite", "formulaire-public", "seo", "mesure-reelle", "partage-par-lien", "routes-de-service", "adresse-externe", "csp-stricte", "admin"];

test("info : les quatre lignes du contrat, avec la version du manifeste", () => {
  const r = lancer("info");
  assert.strictEqual(r.status, 0, r.stderr);
  const { version } = JSON.parse(lire(RACINE, ".claude-plugin", "plugin.json"));
  assert.match(r.stdout, /^id: next$/m);
  assert.match(r.stdout, /^nom: Pulse Next\.js$/m);
  assert.match(r.stdout, /^resume: .+$/m);
  assert.match(r.stdout, new RegExp(`^version: ${version.replace(/\./g, "\\.")}$`, "m"));
});

test("contexte : chaque commande concernée reçoit ses consignes, les autres rien, toujours le code 0", () => {
  const attendus = {
    tech: ["For /pulse:tech", "Values of docs/technical.md"],
    ui: ["For /pulse:ui", "To write code"],
    nouveau: ["For /pulse:nouveau"],
    spec: ["For /pulse:spec", "Available recipes"],
    plan: ["For /pulse:plan", "Code architecture", "Available recipes"],
    refine: ["For /pulse:plan", "Available recipes"],
    implement: ["To implement and fix", "Stack sheet", "Available recipes"],
    fix: ["To implement and fix", "Stack sheet"],
    review: ["To review", "Stack sheet"],
    security: ["To review", "For security"],
    test: ["For tests"],
    deploy: ["To go live"],
    cicd: ["For automatic checks"],
    secrets: ["For /pulse:secrets"],
    seo: ["For /pulse:seo", "To write code"],
    perf: ["For /pulse:perf", "To write code"],
    "search-console": ["For Search Console"],
    rediger: ["For /pulse:rediger", "To write code"],
  };
  for (const [commande, titres] of Object.entries(attendus)) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, commande);
    for (const titre of titres) assert.ok(r.stdout.includes(`----- ${titre}`), `${commande} : ${titre}`);
  }
  for (const commande of ["learn", "spirc", "auto-fix", "inconnue", ""]) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0);
    assert.strictEqual(r.stdout.trim(), "", commande);
  }
});

test("contexte piles : ce qu'il faut vérifier et dire avant de choisir la pile ; un libellé inconnu ne renvoie rien", () => {
  const r = lancer("contexte", "piles");
  assert.strictEqual(r.status, 0, r.stderr);
  for (const mot of ["non-commercial", "Neon", "Frankfurt"]) assert.ok(r.stdout.includes(mot), mot);
  const inconnu = lancer("contexte", "libelle-inconnu");
  assert.strictEqual(inconnu.status, 0);
  assert.strictEqual(inconnu.stdout, "");
});

test("contexte cicd : les étapes de la CI seules, audit des dépendances compris, sans les consignes de mise en ligne", () => {
  const r = lancer("contexte", "cicd");
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(r.stdout.includes("npm audit --omit=dev --audit-level=high"), "audit des dépendances, valeur de technical.md");
  assert.ok(r.stdout.length < 2000, `${r.stdout.length} caractères`);
  assert.ok(!r.stdout.includes("To go live"));
  const etapes = ["npm ci", "node scripts/verifier.js", "npm audit", "npm run check", "npm test", "npm run build"].map((e) => r.stdout.indexOf(e));
  assert.deepStrictEqual([...etapes].sort((a, b) => a - b), etapes, "ordre du wiki : installer, secrets, audit, règles du code, tests, construction");
  assert.ok(!lire(REF, "contexte", "deploy.md").includes("**CI (GitHub Actions)**"), "un fait, un seul endroit");
});

test("contexte deploy-<mode> : chaque mode reçoit ses consignes, la partie commune reste courte ; un mode inconnu ne renvoie rien", () => {
  const attendus = {
    "deploy-premiere": ["For the first go-live", "Link Neon to Vercel"],
    "deploy-production": ["For production mode", "Uptime probe", "buildCommand"],
    "deploy-variables": ["Environment variables on Vercel", "test SMTP"],
  };
  for (const [libelle, morceaux] of Object.entries(attendus)) {
    const r = lancer("contexte", libelle);
    assert.strictEqual(r.status, 0, libelle);
    for (const m of morceaux) assert.ok(r.stdout.includes(m), `${libelle} : ${m}`);
    assert.ok(!r.stdout.includes("----- To go live"), `${libelle} : sans la partie commune`);
  }
  const commun = lancer("contexte", "deploy").stdout;
  assert.ok(commun.length < 2000, `contexte deploy : ${commun.length} caractères`);
  for (const m of ["in two go-lives", "the live version stays the previous one", "pulse-aidd sonder"]) assert.ok(commun.includes(m), `contexte deploy : ${m}`);
  for (const absent of ["Link Neon to Vercel", "Uptime probe", "test SMTP"]) assert.ok(!commun.includes(absent), `contexte deploy sans « ${absent} »`);
  assert.strictEqual(lancer("contexte", "deploy-inconnu").stdout, "");
});

test("contexte secrets : l'index des variables (une ligne chacune) et les variables chez Vercel, sans les fiches", () => {
  const { VARIABLES } = require("../scripts/sondes-secrets.js");
  const r = lancer("contexte", "secrets");
  assert.strictEqual(r.status, 0);
  const sortie = r.stdout;
  assert.ok(sortie.includes("| NOM | rôle | fournisseur | page de renouvellement |"), "en-tête de l'index");
  const lignes = sortie.split("\n").filter((l) => l.startsWith("| `"));
  const premiers = new Set(lignes.flatMap((l) => [...l.split("|")[1].matchAll(/`([A-Z][A-Z0-9_]*)`/g)].map((m) => m[1])));
  const index = lignes.join("\n");
  for (const [nom, regle] of Object.entries(VARIABLES)) {
    if (regle.secret) assert.ok(premiers.has(nom), `index : une ligne pour ${nom}`);
    else assert.ok(index.includes(`\`${nom}\``), `index : ${nom} cité`);
  }
  const fiches = lire(REF, "contexte", "secrets-fiches.md");
  for (const titre of fiches.split("\n").filter((l) => l.startsWith("### ")))
    for (const m of titre.matchAll(/`([A-Z][A-Z0-9_]*)`/g)) assert.ok(premiers.has(m[1]), `index : une ligne pour ${m[1]} (fiche)`);
  for (const absent of ["### `", "Restart compute", "Expire key"]) assert.ok(!sortie.includes(absent), `contexte secrets sans la fiche (${absent})`);
  assert.ok(sortie.includes("----- Environment variables on Vercel"), "secrets : les variables chez Vercel");
  assert.ok(sortie.includes("pulse-pile-next secrets fiche") || sortie.includes("pulse-aidd pile secrets fiche"), "secrets : la fiche à la demande");
});

test("variables chez Vercel : un seul fichier, affiché pour /pulse:secrets et pour la mise en ligne", () => {
  const vercel = lire(REF, "contexte", "variables-vercel.md");
  for (const libelle of ["secrets", "deploy-variables"]) assert.ok(lancer("contexte", libelle).stdout.includes(vercel.trim()), `${libelle} : variables-vercel.md en entier`);
  const autres = fs.readdirSync(path.join(REF, "contexte"), { recursive: true }).filter((f) => f.endsWith(".md") && f !== "variables-vercel.md");
  for (const fait of ["vercel env add", "type Config is deleted", "Deployment Protection", "Two sends for what acts on the real world", "A changed variable applies to the next deployment"]) {
    assert.ok(vercel.includes(fait), `variables-vercel.md : ${fait}`);
    for (const f of autres) assert.ok(!lire(REF, "contexte", f).includes(fait), `un fait, un seul endroit : « ${fait} » aussi dans contexte/${f}`);
  }
});

test("contexte/tech.md : le choix de la pile est dans piles.md, plus dans tech.md", () => {
  assert.ok(!lire(REF, "contexte", "tech.md").includes("non-commercial"));
});

test("contexte/code.md : la fiche de la pile, et l'architecture pour un fichier ou un dossier nouveau", () => {
  const code = lire(REF, "contexte", "code.md");
  assert.match(code, /pulse-aidd pile reference fiche\.md/);
  assert.match(code, /pulse-aidd pile reference architecture\.md/);
  assert.match(code, /for a new file or folder, the architecture/);
});

test("secrets et hebergeur : relais vers les scripts du pack", () => {
  const fiche = lancer("secrets", "fiche", "STRIPE_SECRET_KEY");
  assert.strictEqual(fiche.status, 0);
  assert.match(fiche.stdout, /^### `STRIPE_SECRET_KEY`/);
  const regles = lancer("secrets", "regles");
  assert.ok(JSON.parse(regles.stdout).variables.DATABASE_URL);
  assert.strictEqual(lancer("hebergeur").status, 1);
});

test("l'aide reste complète jusqu'à sa dernière ligne", () => {
  const r = lancer();
  assert.match(r.stdout, /seo-code/);
  assert.match(r.stdout, /hebergeur ls/);
  assert.match(r.stdout, /Ne sort jamais en erreur/);
});

test("recettes et recette : liste, lecture, nom inconnu ou chemin refusé", () => {
  const liste = lancer("recettes");
  assert.strictEqual(liste.status, 0);
  for (const nom of RECETTES) assert.match(liste.stdout, new RegExp(`^- ${nom} : .+$`, "m"), nom);
  const connexion = lancer("recette", "connexion");
  assert.strictEqual(connexion.status, 0);
  assert.match(connexion.stdout, /^# Recipe: connexion$/m);
  for (const args of [["recette", "inexistante"], ["recette", "../fiche"], ["recette"]]) {
    const r = lancer(...args);
    assert.strictEqual(r.status, 1, args.join(" "));
    assert.match(r.stdout, /connexion/);
  }
});

test("reference : affiche un fichier du pack, refuse une sortie du dossier", () => {
  const r = lancer("reference", "fiche.md");
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /^# Pulse Next\.js stack sheet$/m);
  assert.strictEqual(lancer("reference", "../.claude-plugin/plugin.json").status, 1);
  assert.strictEqual(lancer("reference", "absente.md").status, 1);
});

test("chaque recette suit le format commun", () => {
  for (const nom of RECETTES) {
    const texte = texteRecette(nom);
    assert.match(texte, new RegExp(`^# Recipe: ${nom}$`, "m"), nom);
    assert.match(texte, /^> When to use: .+$/m, `${nom} : « When to use »`);
    for (const section of SECTIONS_RECETTE) assert.ok(texte.includes(`\n${section}\n`), `${nom} : ${section}`);
    assert.match(texte, /# language: fr/, `${nom} : scénarios en français`);
  }
});

test("chaque recette, étape ou référence citée existe", () => {
  const textes = [...fs.readdirSync(path.join(REF, "contexte"), { recursive: true }).filter((f) => f.endsWith(".md")).map((f) => path.join(REF, "contexte", f)), ...["fiche.md", "technical.md", "theme.md", "hebergement-docker.md", "hebergement-serveur.md"].map((f) => path.join(REF, f))];
  (function parcourir(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const chemin = path.join(d, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (e.name.endsWith(".md")) textes.push(chemin);
    }
  })(path.join(REF, "recettes"));
  const existe = (nom) => fs.existsSync(path.join(REF, "recettes", nom, "index.md"));
  const manquantes = [];
  for (const f of textes) {
    const texte = lire(f);
    for (const [, nom] of texte.matchAll(/pulse-aidd pile recette ([a-z][a-z-]*)/g)) if (!existe(nom)) manquantes.push(`${path.relative(REF, f)} : ${nom}`);
    for (const [, nom, id] of texte.matchAll(/pulse-aidd pile recette ([a-z][a-z-]*) etape ([a-z0-9-]+)/g))
      if (!fs.existsSync(path.join(REF, "recettes", nom, `etape-${id}.md`))) manquantes.push(`${path.relative(REF, f)} : ${nom} etape ${id}`);
    for (const [, chemin] of texte.matchAll(/pulse-aidd pile reference ([\w./-]+\.md)/g))
      if (!fs.existsSync(path.join(REF, chemin))) manquantes.push(`${path.relative(REF, f)} : ${chemin}`);
  }
  assert.deepStrictEqual(manquantes, []);
});

test("recette connexion : vue d'ensemble, une étape, les tests ; étape ou argument inconnus refusés", () => {
  const index = lancer("recette", "connexion");
  assert.strictEqual(index.status, 0, index.stderr);
  assert.match(index.stdout, /^# Recipe: connexion$/m);
  assert.match(index.stdout, /^- Step 1 – .+: `pulse-aidd pile recette connexion etape 1`$/m);
  assert.ok(index.stdout.length <= 30000, `vue d'ensemble : ${index.stdout.length}`);
  const etape = lancer("recette", "connexion", "etape", "3");
  assert.strictEqual(etape.status, 0);
  assert.match(etape.stdout, /^### 3\. /);
  const tests = lancer("recette", "connexion", "tests");
  assert.strictEqual(tests.status, 0);
  assert.match(tests.stdout, /### Integration/);
  for (const args of [["recette", "connexion", "etape", "99"], ["recette", "connexion", "etape", "../index"], ["recette", "connexion", "etape"], ["recette", "connexion", "autre"]]) {
    const r = lancer(...args);
    assert.strictEqual(r.status, 1, args.join(" "));
    assert.match(r.stdout, /etape 1|Usage/, args.join(" "));
  }
});

test("le pack reste générique : aucune mention d'une formation, d'un formateur ou de stagiaires", () => {
  const trouves = [];
  (function parcourir(dossier) {
    for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (!/\.(ico|png)$/.test(e.name) && e.name !== path.basename(__filename)) {
        const lignes = fs.readFileSync(chemin, "utf8").split("\n");
        lignes.forEach((ligne, i) => {
          // Mots entiers ; « atelier » en minuscules seulement (une séance), pas un nom propre (« Atelier Dupont »).
          if (/\b[Ff]ormat(eur|rice)s?\b|\b[Ss]tagiaires?\b|\b[Ee]n formation\b|\bsalle de formation\b|(?<![-\w])ateliers?(?![-\w])|\b[Tt]rain(?:er|ee)s?\b|\b[Tt]raining (?:room|session|course)s?\b|(?<![-\w])workshops?(?![-\w])/.test(ligne))
            trouves.push(`${path.relative(RACINE, chemin)}:${i + 1}`);
        });
      }
    }
  })(RACINE);
  assert.deepStrictEqual(trouves, []);
});

test("aucune clé ressemblant à une vraie dans les références et le squelette", () => {
  const { trouverSecrets } = require(path.join(RACINE, "..", "pulse-vibe", "scripts", "motifs.js"));
  const trouves = [];
  (function parcourir(dossier) {
    for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (!/\.ico$/.test(e.name)) {
        const s = trouverSecrets(fs.readFileSync(chemin, "utf8"));
        if (s.length) trouves.push(`${path.relative(RACINE, chemin)} : ${s.join(", ")}`);
      }
    }
  })(RACINE);
  assert.deepStrictEqual(trouves, []);
});

test("l'architecture du code accompagne plan ; à la demande pour tech, relire, réaliser et corriger", () => {
  const plan = lancer("contexte", "plan");
  assert.strictEqual(plan.status, 0);
  assert.match(plan.stdout, /----- Code architecture/);
  for (const commande of ["tech", "review", "security", "implement", "fix"]) {
    const r = lancer("contexte", commande);
    assert.doesNotMatch(r.stdout, /----- Code architecture/, commande);
  }
  for (const commande of ["implement", "fix"]) assert.match(lancer("contexte", commande).stdout, /pulse-aidd pile reference architecture.md/, commande);
});

test("seo, perf, ui, rediger : les consignes pour écrire du code à la place de la fiche et de l'architecture", () => {
  const code = lire(REF, "contexte", "code.md").trim();
  for (const commande of ["seo", "perf", "ui", "rediger"]) {
    const r = lancer("contexte", commande);
    assert.strictEqual(r.status, 0, commande);
    assert.doesNotMatch(r.stdout, /----- (Stack sheet|Code architecture)/, commande);
    assert.ok(r.stdout.includes(code), `${commande} : texte de code.md`);
  }
  assert.doesNotMatch(lancer("contexte", "seo").stdout, /----- Available recipes/);
  const ui = lancer("contexte", "ui").stdout;
  assert.doesNotMatch(ui, /----- The theme/);
  assert.match(ui, /corresponds to `--primary`/);
  assert.match(ui, /pulse-aidd pile reference theme.md/);
  // polish : un composant ajouté par shadcn reprend ses couleurs et ses tailles d'origine, « Le thème » les recadre.
  assert.match(ui.split("**polish**")[1].split("\n- **")[0], /reread "The theme" \(`pulse-aidd pile reference theme\.md`\), rules 5 and 8/);
  for (const commande of ["seo", "rediger"]) assert.match(lancer("contexte", commande).stdout, /pulse-aidd pile reference fiche.md`, rule (41|47)/, commande);
});

test("contexte review : sous le seuil de lecture, avec la fiche et sans l'architecture", () => {
  const r = lancer("contexte", "review");
  assert.ok(r.stdout.length < 30000, `${r.stdout.length} caractères : une sortie plus longue est enregistrée dans un fichier`);
  assert.match(r.stdout, /----- Stack sheet/);
  assert.doesNotMatch(r.stdout, /----- Code architecture/);
});

test("contexte tech : ni la fiche, ni l'architecture, ni le thème ; le thème se lit à la demande", () => {
  const r = lancer("contexte", "tech");
  assert.doesNotMatch(r.stdout, /----- (Stack sheet|Code architecture|The theme)/);
  assert.match(r.stdout, /pulse-aidd pile reference theme.md/);
  assert.match(lire(REF, "technical.md"), /pulse-aidd pile reference theme.md/);
});

test("contexte security : ni la fiche ni l'architecture, des renvois pour les situer", () => {
  const r = lancer("contexte", "security");
  assert.ok(r.stdout.length < 30000, `${r.stdout.length} caractères`);
  assert.doesNotMatch(r.stdout, /----- (Stack sheet|Code architecture)/);
  assert.match(r.stdout, /pulse-aidd pile reference fiche.md/);
  assert.match(r.stdout, /pulse-aidd pile reference architecture.md/);
});

test("contexte plan et refine : plan garde l'architecture ; refine la lit à la demande ; le n° 36 de la fiche est reporté", () => {
  const plan = lancer("contexte", "plan");
  const refine = lancer("contexte", "refine");
  for (const r of [plan, refine]) {
    assert.doesNotMatch(r.stdout, /----- Stack sheet/);
    assert.match(r.stdout, /----- Available recipes/);
    assert.match(r.stdout, /the `limite` recipe[^\n]*the `formulaire-public` recipe/);
  }
  assert.match(plan.stdout, /----- Code architecture/);
  assert.doesNotMatch(refine.stdout, /----- Code architecture/);
  assert.match(refine.stdout, /pulse-aidd pile reference architecture\.md/);
  // Découpage mixte : écrit une seule fois, dans les règles de découpage du cœur (contexte de plan et de refine) ; le pack fournit les tâches prêtes.
  assert.match(lire(RACINE, "..", "pulse-vibe", "skills", "plan", "references", "decoupage.md"), /\*\*With a stack pack\*\*, a task taken from a recipe[^\n]*keeps its recipe's verified split; every other task follows rules 1, 2 and 4/);
  for (const r of [plan, refine]) assert.match(r.stdout, /A recipe brings its ready tasks \(section "Ready plan tasks"\): reuse them[^\n]*« Recette : <nom> »/);
});

test("recette fichiers : la CSP autorise l'envoi direct vers le service S3, valeur connue à la construction", () => {
  const texte = texteRecette("fichiers");
  assert.match(texte, /\| `next\.config\.ts` \(modified\) \|/);
  assert.ok(texte.includes('"connect-src": ['), "bloc connect-src");
  // Le SDK signe « <bucket>.<hôte> », ou « <hôte>/<bucket> » avec S3_FORCE_PATH_STYLE : la CSP vise ces deux hôtes.
  assert.ok(texte.includes("new URL(process.env.S3_ENDPOINT).origin"), "hôte du service dans la CSP");
  assert.ok(texte.includes("`https://${process.env.S3_BUCKET}.${new URL(process.env.S3_ENDPOINT).host}`"), "hôte du bucket dans la CSP");
  assert.match(texte, /pulse-next 0.9.0/, "version du squelette qui porte l'objet sources");
  assert.match(texte, /### \d+\. The CSP allows the S3 service/);
  assert.match(texte, /Refused to connect/);
  assert.doesNotMatch(texte, /\bR2\b|[Cc]loudflare/, "aucun fournisseur nommé");
});

test("contexte security : en-têtes dans next.config.ts, sans nonce, preload décidé par la personne", () => {
  const texte = lire(REF, "contexte", "security.md");
  for (const attendu of ["next.config.ts", "`sources`", "nonce", "cacheComponents", "preload", "proxy.ts", "pulse-aidd sonder http://localhost:3000 --entetes", "Keep a single `headers()`"])
    assert.ok(texte.includes(attendu), attendu);
});

test("recette mesure-reelle : en développement, la CSP autorise le script de diagnostic de Speed Insights", () => {
  const texte = texteRecette("mesure-reelle");
  assert.ok(texte.includes("| `next.config.ts` (modified) | A |"), "ligne du tableau des fichiers");
  // Le bloc suit la mise en forme de Biome (sur plusieurs lignes) : espaces et retours à la ligne ignorés.
  assert.ok(texte.replace(/\s+/g, " ").includes(`...(enDeveloppement ? ["'unsafe-eval'", "https://va.vercel-scripts.com"] : [])`), "source de développement");
});

test("contexte security : sources de toutes les recettes qui touchent la CSP", () => {
  const texte = lire(REF, "contexte", "security.md");
  for (const attendu of ["mesure-reelle", "va.vercel-scripts.com", "vercel.live", "add the `frame-src` key if missing"]) assert.ok(texte.includes(attendu), attendu);
});

test("recette limite : trois stratégies, la base par défaut, la garde dans src/lib/limite.ts", () => {
  const texte = texteRecette("limite");
  for (const attendu of ["LIMITE_STOCKAGE", "DrizzleLimiteurRepository", "UpstashLimiteurAdapter", "LimiteurMemoire", "src/core/shared/limiteur.port.ts", "src/lib/limite.ts", "onConflictDoUpdate", "verifierContratLimiteur"])
    assert.ok(texte.includes(attendu), attendu);
  assert.match(texte, /z\.enum\(\["base", "redis", "memoire"\]\)\.default\("base"\)/);
});

test("le chemin de la garde de limite est le même partout", () => {
  const anciens = [];
  for (const nom of ["mesure-reelle", "email", "connexion"]) if (texteRecette(nom).includes("@src/adapters/limite/limite.adapter")) anciens.push(`recettes/${nom}`);
  for (const f of ["architecture.md", "fiche.md"]) if (lire(REF, f).includes("@src/adapters/limite/limite.adapter")) anciens.push(f);
  assert.deepStrictEqual(anciens, []);
});

test("recette formulaire-public : champ piège, jeton signé, limite, Turnstile en option avec sa CSP", () => {
  const texte = texteRecette("formulaire-public");
  for (const attendu of ["champ_verification", "FORMULAIRE_SECRET", "actionFormulairePublic", "useProtectionFormulaire", "app/api/jeton-formulaire/route.ts", "pulse-aidd pile recette limite", "timingSafeEqual", "Rechargez la page et réessayez.", "Envoi trop rapide. Patientez quelques secondes, puis réessayez."])
    assert.ok(texte.includes(attendu), attendu);
  assert.match(texte, /### Option: Turnstile/);
  assert.match(texte, /### \d+\. The CSP allows Turnstile/);
  assert.ok(texte.includes('"frame-src": ["https://challenges.cloudflare.com"]'), "frame-src Turnstile");
  assert.match(texte, /\n## CSRF\n/);
  assert.match(texte, /\| `next\.config\.ts` \(modified, Turnstile option\) \|/);
});

test("contexte security : Turnstile parmi les sources ajoutées par les recettes", () => {
  const texte = lire(REF, "contexte", "security.md");
  assert.ok(texte.includes("challenges.cloudflare.com"), "hôte Turnstile");
});

test("recette limite : les étapes de base n'utilisent pas Upstash, l'option Redis l'ajoute", () => {
  const texte = texteRecette("limite");
  const [base, option] = texte.split("### Option: Redis");
  assert.ok(option, "section de l'option Redis");
  assert.ok(!base.includes("@src/adapters/limite/upstash.adapter"), "aucun import d'Upstash avant l'option");
  assert.ok(!base.includes("npm install @upstash"), "aucune installation d'Upstash avant l'option");
  assert.ok(base.includes('z.enum(["base", "memoire"]).default("base")'), "variables de base sans redis");
  assert.ok(option.includes('import { UpstashLimiteurAdapter } from "@src/adapters/limite/upstash.adapter";'), "la garde complète dans l'option");
  assert.ok(option.includes("verificationsCroisees.push("), "la vérification Upstash s'ajoute à verificationsCroisees");
  assert.doesNotMatch(texte, /createFinalSchema/, "plus de second createFinalSchema");
});

test("recette formulaire-public : correctifs de revue (champ neutre, clés Turnstile ensemble, échec du widget)", () => {
  const texte = texteRecette("formulaire-public");
  assert.ok(!texte.includes("site_web_societe"), "ancien nom du champ piège");
  for (const attendu of ["data-1p-ignore", "n'a pas pu se charger", "NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional()", "les deux clés Turnstile vont ensemble", "VARIABLES_VALIDES", "e2e/turnstile.spec.ts", "verificationsCroisees.push("])
    assert.ok(texte.includes(attendu), attendu);
  assert.doesNotMatch(texte, /createFinalSchema/, "la vérification des clés s'ajoute à verificationsCroisees");
  assert.ok(!/@e2e\b/.test(texte), "étiquette @bout-en-bout, comme les autres recettes");
});

test("nouveau et spec orientent vers formulaire-public", () => {
  assert.match(lire(REF, "contexte", "nouveau.md"), /public forms → `formulaire-public`/);
  assert.match(lire(REF, "contexte", "spec.md"), /the protection of a public form/);
});

test("la référence sécurité du cœur accepte le jeton signé et le refus neutre de la recette", () => {
  const texte = lire(RACINE, "..", "pulse-vibe", "references", "qualite", "securite-code.md");
  assert.match(texte, /token signed by the server/);
  assert.match(texte, /Rechargez la page et réessayez/);
});

test("contexte ui du pack : chaque motif a son composant shadcn", () => {
  const t = lire(REF, "contexte", "ui.md");
  for (const c of ["`combobox`", "`sheet`", "`alert-dialog`", "`empty`", "`chart`", "`sonner`", "`skeleton`", "`sidebar`"]) assert.ok(t.includes(c), c);
});

test("contexte ui du pack : les composants réalisent les motifs tels quels", () => {
  const t = lire(REF, "contexte", "ui.md");
  for (const attendu of ["duration: Infinity", "closeButton: true", "action: {", "sticky top-0", "overflow-y-auto", "useIsMobile", "accessibilityLayer", 'variant="destructive"'])
    assert.ok(t.includes(attendu), attendu);
});

// Contrastes mesurés par l'outil du cœur (pulse-aidd contraste), transparence comprise.
const { lireCouleur, poser, rapport } = require(path.join(RACINE, "..", "pulse-vibe", "skills", "ui", "scripts", "contraste.js"));

test("squelette : contrastes mesurés (texte secondaire, champs, focus, graphiques), en clair et en sombre", () => {
  const css = lire(RACINE, "templates", "squelette", "app", "globals.css");
  for (const bloc of [":root {", ".dark {"]) {
    const corps = css.slice(css.indexOf(bloc)).split("}")[0];
    const valeur = (nom, opacite) => {
      const m = corps.match(new RegExp(`--${nom}: oklch\\(([^)/]+)\\);`));
      assert.ok(m, `${bloc} --${nom} : couleur OKLCH opaque`);
      return lireCouleur(`oklch(${m[1]}${opacite === undefined ? "" : ` / ${opacite}`})`);
    };
    const fond = valeur("background");
    assert.ok(rapport(valeur("input"), fond) >= 3, `${bloc} --input`);
    for (const ring of ["ring", "sidebar-ring"]) assert.ok(rapport(valeur(ring, 0.5), fond) >= 3, `${bloc} halo ${ring}/50`);
    if (bloc === ".dark {") assert.ok(rapport(valeur("foreground"), poser(valeur("input", 0.3), fond)) >= 4.5, "texte sur bg-input/30");
    for (const surface of ["background", "muted"])
      assert.ok(rapport(valeur("muted-foreground"), valeur(surface)) >= 4.5, `${bloc} --muted-foreground sur --${surface}`);
    for (let n = 1; n <= 5; n++)
      for (const surface of ["background", "card"])
        assert.ok(rapport(valeur(`chart-${n}`), valeur(surface)) >= 3, `${bloc} --chart-${n} sur --${surface}`);
  }
});

test("le cœur et le pack mesurent les contrastes avec pulse-aidd contraste", () => {
  const coeur = path.join(RACINE, "..", "pulse-vibe");
  for (const f of [["skills", "ui", "references", "regles-ui.md"], ["agents", "designer.md"], ["agents", "ui-critic.md"], ["skills", "ui", "SKILL.md"]]) {
    const t = lire(coeur, ...f);
    assert.ok(t.includes("pulse-aidd contraste"), f.join("/"));
    assert.doesNotMatch(t, /calculer précisément|\(calculer\)|le calculer quand|(?:calculate|compute) (?:it )?precisely|\((?:calculate|compute)\)|(?:calculate|compute) it when/, f.join("/"));
  }
  assert.ok(lire(REF, "theme.md").includes("pulse-aidd contraste"), "theme.md");
});

test("theme.md : nuances hors de @theme inline, halo de focus à 50 %", () => {
  const t = lire(REF, "theme.md");
  for (const attendu of ["ring-ring/50", "outside `@theme inline`", "var(--", "`--muted-foreground` on `--muted`", "`--chart-1` to `--chart-5`"]) assert.ok(t.includes(attendu), attendu);
});

test("chaque action des recettes et de l'architecture porte un nom (.metadata), journalisé par safe-action", () => {
  const sansNom = [];
  const fichiers = [path.join(REF, "architecture.md"), path.join(REF, "modeles-code.md")];
  (function parcourir(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) (e.isDirectory() ? parcourir : (c) => fichiers.push(c))(path.join(d, e.name));
  })(path.join(REF, "recettes"));
  for (const f of fichiers) {
    const lignes = lire(f).split("\n");
    lignes.forEach((ligne, i) => {
      // Une action commence par « export const x = <client> » ; la ligne suivante la nomme.
      const m = /^export const (\w+) = (?:actionPublique|actionConnectee|actionAdmin|actionFormulairePublic\([^)]*\))(\.action\(.*)?$/.exec(ligne);
      if (m && (m[2] || !/^ {2}\.metadata\(\{ nom: "[^"]+" \}\)$/.test(lignes[i + 1] || ""))) sansNom.push(`${path.basename(f)} : ${m[1]}`);
    });
  }
  assert.deepStrictEqual(sansNom, []);
  const safeAction = texteRecette("connexion").split("// src/lib/safe-action.ts")[1].split("```")[0];
  for (const attendu of ["defineMetadataSchema()", "handleServerError(erreur, { metadata, ctx })", "identifiantDeRequete(", "export const actionConnectee"]) assert.ok(safeAction.includes(attendu), attendu);
  // Le client public de la recette est celui du squelette, à l'identique : un seul modèle à tenir.
  const squelette = lire(RACINE, "templates", "squelette", "src", "lib", "safe-action.ts");
  for (const t of [safeAction, squelette]) assert.ok(t.includes("export const actionPublique"), "actionPublique présent");
  const clientPublic = (t) => t.slice(t.indexOf("export const MESSAGE_ERREUR_ACTION"), t.indexOf("\n});\n", t.indexOf("export const actionPublique")) + 5);
  const commentaires = (t) => t.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.strictEqual(commentaires(clientPublic(safeAction)), commentaires(clientPublic(squelette)), "connexion etape-5 : actionPublique identique au squelette");
});

test("modèles de code : une facture se paie une seule fois, même avec deux demandes simultanées", () => {
  const t = lire(REF, "modeles-code.md");
  for (const attendu of ["marquerPayee(id: string, utilisateurId: string, le: Date): Promise<boolean>;", "isNull(factures.payeeLe)", ".returning({ id: factures.id })", 'return marquee ? ok(undefined) : echec("facture-deja-payee");'])
    assert.ok(t.includes(attendu), attendu);
});

// Les consignes de mise en ligne : la partie commune et celle de chaque mode (deploy-premiere, deploy-production, deploy-variables).
const consignesDeploy = () => ["deploy.md", "deploy-premiere.md", "deploy-production.md", "variables-vercel.md"].map((f) => lire(REF, "contexte", f)).join("\n");

test("production : base dev séparée, intégration Vercel–Neon, migrations sauvegardées, retour arrière", () => {
  const technique = lire(REF, "technical.md");
  for (const attendu of ["nom `dev`", "Automatically delete branch after", "\n## Retour arrière\n", "Instant Rollback", "Undo Rollback", "Restore from history", "DATABASE_URL_UNPOOLED", "NEON_API_KEY", "NEON_ENDPOINT_PRODUCTION", "package-lock.json"])
    assert.ok(technique.includes(attendu), `technical.md : ${attendu}`);
  const deploy = consignesDeploy();
  for (const attendu of ["Link Existing Neon Account", "preview/<branche Git>", "node scripts/migrer.mjs --vercel && npm run build", "sauvegarde-AAAAMMJJ-HHMM", "Project-scoped", "in two go-lives", "Failed to set environment variables", "/api/sante", "Level", "**1 hour**", "Erreur dans le navigateur", "100 CU-h", "Neon can go to sleep", "app/global-error.tsx", "NEON_ENDPOINT_PRODUCTION"])
    assert.ok(deploy.includes(attendu), `deploy.md : ${attendu}`);
  assert.ok(!deploy.includes("essai-surveillance"), "aucune page d'essai dans le site publié");
  assert.doesNotMatch(deploy, /(?:apply|run) `npm run db:migrate` (?:on|to|against|in) (?:the )?production/i, "plus de migration à la main en production");
  const secrets = lire(REF, "contexte", "secrets-fiches.md");
  assert.match(secrets, /^### `NEON_API_KEY`$/m);
  assert.ok(secrets.includes("One value per environment"), "DATABASE_URL : une valeur par environnement");
});

test("fiche : règles numérotées de 1 à N sans trou, sans note de migration", () => {
  const fiche = lire(REF, "fiche.md");
  const numeros = [...fiche.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
  assert.deepStrictEqual(numeros, numeros.map((_, i) => i + 1));
  assert.doesNotMatch(fiche, /(?:créé avant|created before) pulse-(?:vibe-)?next/);
});

test("renvois « fiche, règle N » : chaque numéro vise la règle annoncée", () => {
  const fiche = lire(REF, "fiche.md");
  const regle = (n) => (fiche.match(new RegExp(`^${n}\. (.*)$`, "m")) || [])[1] || "";
  const sujets = { 5: "use cache", 22: "src/lib/securite/", 25: "Changing the schema", 26: "Types", 32: "Images", 42: "Real 404", 41: "Metadata of a public page", 47: "Authentication pages" };
  const textes = [];
  (function parcourir(dossier) {
    for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.(md|js)$/.test(e.name) && chemin !== __filename) textes.push(chemin);
    }
  })(RACINE);
  for (const f of textes) {
    for (const m of lire(f).matchAll(/(?:fiche, règle|stack sheet, rule|`pulse-aidd pile reference fiche\.md`, rule) (\d+)|(?:règle (?=\d+ de la fiche)|rule (?=\d+ of the stack sheet))(\d+)/g)) {
      const n = m[1] || m[2];
      assert.ok(sujets[n], `${path.relative(RACINE, f)} cite la règle ${n} : ajouter son sujet à ce test`);
      assert.ok(regle(n).includes(sujets[n]), `${path.relative(RACINE, f)} : la règle ${n} n'est plus « ${sujets[n]} »`);
    }
  }
});

test("migrations.md : notes de mise à niveau, lues par /pulse:init seulement", () => {
  const notes = lire(REF, "migrations.md");
  for (const version of ["0.9.0", "0.11.0", "0.17.0"]) assert.match(notes, new RegExp(`Project created before pulse-next ${version.replace(/\./g, "\\.")}`));
  for (const commande of ["tech", "plan", "implement", "review", "security", "deploy", "seo"])
    assert.ok(!lancer("contexte", commande).stdout.includes("upgrade an older project"), commande);
  assert.strictEqual(lancer("reference", "migrations.md").status, 0);
  // /pulse:init, « Remettre les contrôles du projet à jour » (référence chargée à la demande).
  assert.match(lire(RACINE, "..", "pulse-vibe", "skills", "init", "references", "controles.md"), /pulse-aidd pile reference migrations\.md/);
  assert.match(notes, /"Bring the project checks up to date"/);
  assert.match(lire(REF, "contexte", "security.md"), /pulse-aidd pile reference migrations\.md/);
});

test("README de l'application : technologies, installation et utilisation fournies par le pack, lignes des recettes à outil", () => {
  const readme = lire(REF, "readme.md");
  for (const attendu of ["npm install", "npx playwright install chromium", "npm run dev", "http://localhost:3000", "npm run db:migrate", "DATABASE_URL_DIRECT", "mailpit", "http://localhost:8025"]) assert.ok(readme.includes(attendu), attendu);
  const ecoute = texteRecette("paiement").match(/^stripe listen .*$/m)[0];
  assert.ok(readme.includes(ecoute), "même commande stripe listen que la recette paiement");
  assert.match(lire(REF, "contexte", "tech.md"), /For `README\.md`, fill in badges, technologies, installation and usage from `pulse-aidd pile reference readme\.md`/);
  // Les commandes annoncées existent dans le squelette (db:up et db:down : variantes avec Docker), et rien ne renvoie à la méthode.
  const blocs = [...readme.matchAll(/^(`{3,4})markdown\n([\s\S]*?)^\1$/gm)].map((m) => m[2]).join("\n");
  const scripts = Object.keys(JSON.parse(lire(RACINE, "templates", "squelette", "package.json")).scripts);
  for (const [, nom] of blocs.matchAll(/npm run ([a-z:0-9]+)/g)) assert.ok(scripts.includes(nom) || ["db:up", "db:down"].includes(nom), `npm run ${nom}`);
  assert.doesNotMatch(blocs, /pulse|docs\/technical|recette|recipe/i);
  assert.match(lire(REF, "contexte", "implement.md"), /pulse-aidd pile reference readme\.md/);
});

test("recette langues : le layout par langue garde le lien d'évitement et la zone #contenu du squelette", () => {
  const langues = texteRecette("langues");
  const layout = langues.slice(langues.indexOf("// app/[locale]/layout.tsx"));
  const code = layout.slice(0, layout.indexOf("```"));
  assert.ok(code.includes('href="#contenu"'), 'lien href="#contenu"');
  assert.ok(code.includes('id="contenu"'), 'zone id="contenu"');
  assert.ok(code.includes('t("allerAuContenu")'), "texte du lien traduit");
  assert.match(langues, /"allerAuContenu": "Aller au contenu"/);
  assert.match(langues, /"allerAuContenu": "Skip to content"/);
});

test("deploy : commande de construction complète, migrations juste avant la construction", () => {
  const deploy = lire(REF, "contexte", "deploy-production.md");
  assert.ok(
    deploy.includes("node scripts/verifier.js && npm run check && npm run typecheck && npm test && node scripts/migrer.mjs --vercel && npm run build"),
    "buildCommand complet avec migrer.mjs juste avant npm run build",
  );
});

test("toutes les recettes sont découpées : un dossier avec index.md, plus aucun recettes/<nom>.md", () => {
  for (const nom of RECETTES) {
    assert.ok(fs.existsSync(path.join(REF, "recettes", nom, "index.md")), `${nom}/index.md`);
    assert.ok(fs.existsSync(path.join(REF, "recettes", nom, "tests.md")), `${nom}/tests.md`);
    assert.ok(!fs.existsSync(path.join(REF, "recettes", `${nom}.md`)), `${nom}.md retiré`);
  }
  const limite = lancer("recette", "limite", "etape", "option-redis");
  assert.strictEqual(limite.status, 0);
  assert.match(limite.stdout, /^### Option: Redis/);
  assert.strictEqual(lancer("recette", "mesure-reelle", "etape", "option-a").status, 0);
  assert.strictEqual(lancer("recette", "formulaire-public", "etape", "option-turnstile").status, 0);
  assert.strictEqual(lancer("recette", "connexion", "etape", "2").status, 0);
});

test("recette <nom> tests sans tests.md : message clair et code 1", () => {
  const d = fs.mkdtempSync(path.join(require("os").tmpdir(), "pulse-pack-"));
  try {
    fs.mkdirSync(path.join(d, "bin"));
    fs.copyFileSync(path.join(RACINE, "bin", "pulse-pile-next"), path.join(d, "bin", "pulse-pile-next"));
    fs.mkdirSync(path.join(d, "references", "recettes", "essai"), { recursive: true });
    fs.writeFileSync(path.join(d, "references", "recettes", "essai", "index.md"), "# Recette : essai\n");
    const r = spawnSync("bash", ["bin/pulse-pile-next", "recette", "essai", "tests"], { cwd: d, encoding: "utf8" });
    assert.strictEqual(r.status, 1);
    assert.match(r.stdout, /La recette essai n'a pas de tests à copier/);
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

test("relais .ps1 : bash relit les arguments dans l'environnement, tels quels", () => {
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^PULSE_RELAIS_/i.test(k)) env[k] = v;
  const arg = 'a&b "c" d';
  const r = spawnSync("bash", ["bin/pulse-pile-next"], { cwd: RACINE, encoding: "utf8", env: { ...env, PULSE_RELAIS_ARGC: "2", PULSE_RELAIS_ARG_0: "reference", PULSE_RELAIS_ARG_1: arg } });
  assert.strictEqual(r.status, 1, r.stderr);
  assert.ok(r.stdout.includes(`Référence introuvable : ${arg}.`), r.stdout);
});

test("aide : pulse-pile-next sans argument liste exactement ses sous-commandes, et rien du code", () => {
  const texte = lire(RACINE, "bin", "pulse-pile-next");
  const code = [...texte.slice(texte.lastIndexOf('case "$1" in')).matchAll(/^ {2}([a-z][a-z|-]*)\)/gm)].flatMap((m) => m[1].split("|"));
  const aide = lancer().stdout;
  const listees = new Set([...aide.matchAll(/^ {2}pulse-pile-next ([a-z][a-z-]*)/gm)].map((m) => m[1]));
  assert.deepStrictEqual([...listees].sort(), [...new Set(code)].sort());
  assert.doesNotMatch(aide, /RACINE=|PULSE_RELAIS|^#!/m);
});

test("deploy : tests dans la construction, prévisualisations sans vrais destinataires, clé Neon exposée", () => {
  const deploy = consignesDeploy();
  for (const attendu of ["npm test && node scripts/migrer.mjs --vercel && npm run build", "a copy of real data", "Deployment Protection", "a test SMTP", "test keys (Stripe `sk_test_…`)", "cannot restrict a variable to the build"])
    assert.ok(deploy.includes(attendu), `deploy.md : ${attendu}`);
  const secrets = lire(REF, "contexte", "secrets-fiches.md");
  assert.ok(secrets.includes("the site's code can read the key at runtime"), "secrets.md : NEON_API_KEY lisible à l'exécution");
  assert.match(lire(REF, "migrations.md"), /Project created before pulse-next 0\.22\.0/);
  assert.match(lire(REF, "migrations.md"), /Project created or upgraded with pulse-next 0\.22\.0\*\* \(folder `app\/essai-surveillance\/`.*delete this folder/);
  assert.doesNotMatch(lire(REF, "migrations.md").split("\n").find((l) => l.includes("Project created before pulse-next 0.22.0")), /essai-surveillance/, "rien à recopier de la page d'essai");
});

test("deploy : relier Neon à Vercel pas à pas, chaque étape suivie de sa vérification", () => {
  const deploy = lire(REF, "contexte", "deploy-premiere.md");
  const relier = deploy.slice(deploy.indexOf("- **Link Neon to Vercel**"), deploy.indexOf("- **Migrations**"));
  const etapes = relier.split("\n").filter((l) => /^ {2}\d+\. /.test(l));
  assert.ok(etapes.length >= 6, `${etapes.length} étapes numérotées`);
  for (const e of etapes) assert.match(e, /Verify: /, e.slice(0, 60));
  assert.match(relier, /The buttons are in English/);
  assert.match(relier, /`pulse-aidd secrets inventaire`[^\n]*`DATABASE_URL_UNPOOLED`/);
  assert.match(relier, /`pulse-aidd secrets envoyer NEON_PROJECT_ID --env production --depuis \.env\.envoi`/);
  assert.doesNotMatch(relier, /(?:en|as) type Config/, "l'outil choisit le type : plus de saisie à la main");
  assert.ok(relier.indexOf("NEON_PROJECT_ID --env production") < relier.indexOf("NEON_API_KEY --env production"), "l'identifiant part avant que la clé soit vidée");
  // Le CLI Vercel connecté et lié avant l'envoi ; sans lui, la saisie à la main reste décrite (plan 3).
  assert.ok(relier.indexOf("`vercel login`, then `vercel link`") > -1 && relier.indexOf("`vercel link`") < relier.indexOf("NEON_PROJECT_ID --env production"), "vercel login puis vercel link avant l'envoi");
  assert.match(relier, /Without the Vercel CLI[^\n]*`NEON_PROJECT_ID`[^\n]*`NEON_ENDPOINT_PRODUCTION`[^\n]*`ep-…`/);
  assert.match(relier, /Neon unreachable, `NEON_PROJECT_ID` missing from `\.env\.envoi`/);
  // Le repère des prévisualisations (plan 3, tâche 7b) : enregistré par l'envoi de la clé, puis vérifié, jamais saisi.
  assert.match(relier, /This second send also saves `NEON_ENDPOINT_PRODUCTION`/);
  assert.match(relier, /`pulse-aidd secrets inventaire`[^\n]*`NEON_ENDPOINT_PRODUCTION` in Preview/);
  // La phrase N-N10 du plan 3 (tâche 8) reste dans la liaison.
  assert.match(relier, /cannot restrict a variable to the build/);
});

test("info : controles: donne le chemin, lisible par Node, du module de contrôles de fin de tour", () => {
  const chemin = (/^controles: (.+)$/m.exec(lancer("info").stdout) || [])[1];
  assert.ok(chemin && fs.existsSync(chemin), chemin);
  assert.strictEqual(typeof require(chemin).constats, "function");
});

test("info : overview: donne le chemin, lisible par Node, du module de visite de /pulse:overview", () => {
  const chemin = (/^overview: (.+)$/m.exec(lancer("info").stdout) || [])[1];
  assert.ok(chemin && fs.existsSync(chemin), chemin);
  assert.strictEqual(typeof require(chemin).collecter, "function");
});

test("info : le pack déclare les familles de qualité qu'il couvre (organisation)", () => {
  assert.match(lancer("info").stdout, /^couvre: organisation$/m);
});

test("contexte plan : l'architecture sans les modèles de code, gardés à la demande", () => {
  const r = lancer("contexte", "plan");
  assert.match(r.stdout, /## 10\. Tests/);
  assert.doesNotMatch(r.stdout, /Code models \(domain/);
  assert.match(lire(REF, "modeles-code.md"), /^# Code models \(domain `factures`\)/);
  assert.match(lire(REF, "architecture.md"), /pulse-aidd pile reference modeles-code\.md/);
  assert.match(lire(REF, "contexte", "implement.md"), /pulse-aidd pile reference modeles-code\.md/);
});

test("contexte implement : l'architecture (sens des imports) pour tout nouveau fichier, entité ou action", () => {
  assert.match(lire(REF, "contexte", "implement.md"), /New file or folder, entity, use-case, repository, action or container: apply `pulse-aidd pile reference architecture.md`/);
});

// Un outil cité dans les consignes d'un agent lui est disponible : les commandes que le pack cite à un agent (sa sortie `contexte <x>`)
// figurent dans la liste « Use … only » de l'agent, sauf une ligne réservée à la conversation de la commande.
test("agents qui chargent un contexte du pack : les commandes citées par le pack leur sont permises", () => {
  const dossier = path.join(RACINE, "..", "pulse-vibe", "agents");
  const echecs = [];
  for (const fichier of fs.readdirSync(dossier).filter((f) => f.endsWith(".md"))) {
    const texte = fs.readFileSync(path.join(dossier, fichier), "utf8");
    const liste = texte.split("\n").find((l) => /^- Use .*(Bash|read commands)/.test(l));
    if (!liste) continue;
    for (const [, libelle] of texte.matchAll(/pulse-aidd pile contexte ([a-z-]+)/g)) {
      const sortie = lancer("contexte", libelle).stdout;
      for (const ligne of sortie.split("\n").filter((l) => !l.includes("in this command's conversation")))
        for (const [, mot1, mot2] of ligne.matchAll(/pulse-aidd ([a-z-]+)(?: ([a-z-]+))?/g)) {
          const permis = liste.includes(`pulse-aidd ${mot1} ${mot2}`) || liste.includes(`pulse-aidd ${mot1} …`) || liste.includes(`pulse-aidd ${mot1}\``);
          if (!permis) echecs.push(`${fichier} (contexte ${libelle}) : pulse-aidd ${mot1} ${mot2 || ""}`.trim());
        }
    }
  }
  assert.deepStrictEqual([...new Set(echecs)], []);
});
