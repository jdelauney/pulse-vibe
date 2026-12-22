// Tests de la création du squelette (scripts/squelette.js).
// Lancer : node --test plugins/pulse-vibe-next/tests/squelette.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const { after } = test;
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "squelette.js");
const { nomDePaquet } = require(SCRIPT);

const crees = [];
const dossierVide = () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-next-"));
  crees.push(d);
  return d;
};
after(() => {
  for (const d of crees) fs.rmSync(d, { recursive: true, force: true });
});
const lancer = (...args) => spawnSync("node", [SCRIPT, ...args], { encoding: "utf8" });
const lire = (d, f) => fs.readFileSync(path.join(d, f), "utf8");

test("crée le projet de départ et remplit le nom et la description", () => {
  const d = dossierVide();
  const r = lancer("--nom", 'L\'Atelier "Bois & Co"', "--description", "Réservez un créneau.", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  const paquet = JSON.parse(lire(d, "package.json"));
  assert.strictEqual(paquet.name, "l-atelier-bois-co");
  assert.match(lire(d, "src/config/projet.ts"), /nom: "L'Atelier \\"Bois & Co\\"",/);
  assert.match(lire(d, "src/config/projet.ts"), /description: "Réservez un créneau\.",/);
  for (const f of ["app/layout.tsx", "app/page.tsx", "app/favicon.ico", "next.config.ts", "biome.json", "vercel.json", "src/components/ui/button.tsx", "src/config/env.ts", "src/lib/seo/seo.ts", "src/components/shared/elements/json-ld.tsx"])
    assert.ok(fs.existsSync(path.join(d, f)), f);
  assert.ok(!fs.existsSync(path.join(d, "src", "app")), "plus de src/app/");
  assert.ok(!fs.existsSync(path.join(d, "gitignore.template")), "les modèles à fusionner ne sont pas copiés tels quels");
});

test("aucun import @/ : les alias sont @app/ et @src/", () => {
  const d = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  const fautifs = [];
  (function parcourir(dossier) {
    for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.(ts|tsx|json)$/.test(e.name) && /["']@\//.test(fs.readFileSync(chemin, "utf8"))) fautifs.push(path.relative(d, chemin));
    }
  })(d);
  assert.deepStrictEqual(fautifs, []);
});

test("aucun repère {{…}} ne reste dans les fichiers créés", () => {
  const d = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  const restes = [];
  (function parcourir(dossier) {
    for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
      const chemin = path.join(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (!/\.ico$/.test(e.name) && /\{\{[A-Z_]+\}\}/.test(fs.readFileSync(chemin, "utf8"))) restes.push(path.relative(d, chemin));
    }
  })(d);
  assert.deepStrictEqual(restes, []);
});

test("garde les fichiers existants et complète .gitignore et .env.example sans doublon", () => {
  const d = dossierVide();
  fs.writeFileSync(path.join(d, "package.json"), '{ "name": "existant" }\n');
  fs.writeFileSync(path.join(d, ".gitignore"), "node_modules\n.env\n");
  fs.writeFileSync(path.join(d, ".env.example"), "DATABASE_URL=\n");
  fs.writeFileSync(path.join(d, "CLAUDE.md"), "# Projet\n");
  const r = lancer("--nom", "Essai", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Gardés tels quels.*package\.json/);
  assert.strictEqual(lire(d, "package.json"), '{ "name": "existant" }\n');
  assert.strictEqual(lire(d, "CLAUDE.md"), "# Projet\n");
  const gitignore = lire(d, ".gitignore");
  assert.match(gitignore, /^\/\.next\/$/m);
  assert.match(gitignore, /^!\.env\.example$/m);
  const env = lire(d, ".env.example");
  assert.strictEqual(env.match(/^DATABASE_URL=/gm).length, 1, "pas de variable en double");
  assert.match(env, /^DATABASE_URL_DIRECT=/m);
  // Deuxième passage : rien ne change.
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  assert.strictEqual(lire(d, ".gitignore"), gitignore);
  assert.strictEqual(lire(d, ".env.example"), env);
});

test("sans nom ou avec une option inconnue : message et code 1", () => {
  assert.strictEqual(lancer("--dossier", dossierVide()).status, 1);
  assert.strictEqual(lancer("--nom", "x", "--inconnue").status, 1);
});

test("nom de paquet : minuscules, sans accent, tirets", () => {
  assert.strictEqual(nomDePaquet("Café Équipe 2"), "cafe-equipe-2");
  assert.strictEqual(nomDePaquet("!!!"), "mon-projet");
});

test("refuse un dossier qui contient déjà src/app/ et n'écrit rien", () => {
  const d = dossierVide();
  fs.mkdirSync(path.join(d, "src", "app"), { recursive: true });
  const r = lancer("--nom", "Essai", "--dossier", d);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /refactoring ou alignement sur les règles du pack/);
  assert.deepStrictEqual(fs.readdirSync(d), ["src"]);
  assert.deepStrictEqual(fs.readdirSync(path.join(d, "src")), ["app"]);
});

test("next.config.ts du squelette déclare les huit en-têtes de sécurité, sans nonce ni X-Powered-By", () => {
  const config = fs.readFileSync(path.join(__dirname, "..", "templates", "squelette", "next.config.ts"), "utf8");
  for (const entete of [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Resource-Policy",
    "Permissions-Policy",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
  ])
    assert.ok(config.includes(`key: "${entete}"`), entete);
  assert.match(config, /const sources: Record<string, string\[\]> = \{/);
  // Sous-domaines et inscription dans les navigateurs : décidés à la mise en ligne, avec la personne.
  assert.match(config, /"max-age=63072000"/);
  assert.doesNotMatch(config, /includeSubDomains"|preload/);
  assert.match(config, /poweredByHeader: false/);
  assert.doesNotMatch(config, /'nonce-|x-nonce/);
  assert.match(config, /"browsing-topics",/);
});

test("le squelette type ses variables avec t3 env et nomme son client Drizzle", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const paquet = JSON.parse(fs.readFileSync(path.join(S, "package.json"), "utf8"));
  assert.ok(paquet.dependencies["@t3-oss/env-nextjs"], "dépendance @t3-oss/env-nextjs");
  const env = fs.readFileSync(path.join(S, "src", "config", "env.ts"), "utf8");
  for (const attendu of ["createEnv", 'import "server-only"', "extends: [envPublic]", "...optionsCommunes", "export const env"]) assert.ok(env.includes(attendu), attendu);
  for (const attendu of ["const verificationsCroisees: VerificationCroisee[] = [];", "createFinalSchema: (forme) =>", "for (const verifier of verificationsCroisees) verifier(valeurs, ctx);"])
    assert.ok(env.includes(attendu), `env.ts : ${attendu}`);
  const envPublic = fs.readFileSync(path.join(S, "src", "config", "env-public.ts"), "utf8");
  assert.ok(!envPublic.includes("server-only"), "env-public.ts lisible par un composant client");
  assert.ok(envPublic.includes("experimental__runtimeEnv"), "variables publiques lues en entier");
  const commun = fs.readFileSync(path.join(S, "src", "config", "env-commun.ts"), "utf8");
  for (const attendu of ["emptyStringAsUndefined: true", "SKIP_ENV_VALIDATION", "!process.env.VERCEL", "!process.env.PULSE_ENV"]) assert.ok(commun.includes(attendu), attendu);
  assert.ok(fs.existsSync(path.join(S, "src", "db", "db-client.ts")), "db-client.ts");
  assert.ok(!fs.existsSync(path.join(S, "src", "db", "index.ts")), "plus de src/db/index.ts");
  assert.ok(fs.existsSync(path.join(S, "tests", "helpers", "env-de-test.ts")), "aide VARIABLES_VALIDES");
});

test("fins de ligne LF et versions exactes : .gitattributes et .npmrc posés, complétés sans doublon", () => {
  const d = dossierVide();
  fs.writeFileSync(path.join(d, ".gitattributes"), "*.png binary\n");
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  const attendu = "*.png binary\n\n# Ajouté par Pulse Next.js\n* text=auto eol=lf\n*.woff2 binary\n";
  assert.strictEqual(lire(d, ".gitattributes"), attendu);
  assert.strictEqual(lire(d, ".npmrc"), "save-exact=true\nmin-release-age=3\n", "versions exactes, délai avant d'installer une version publiée");
  for (const modele of ["gitattributes.template", "npmrc.template"]) assert.ok(!fs.existsSync(path.join(d, modele)), modele);
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  assert.strictEqual(lire(d, ".gitattributes"), attendu, "deuxième passage : rien ne change");
  assert.doesNotMatch(lire(d, ".gitignore"), /package-lock/, "package-lock.json s'enregistre avec le code");
});

test("dépendances du squelette : WebSocket natif, outils en développement, Node 22.19 ou plus, sans next-themes", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const paquet = JSON.parse(fs.readFileSync(path.join(S, "package.json"), "utf8"));
  for (const nom of ["ws", "next-themes", "shadcn"]) assert.ok(!paquet.dependencies[nom], `${nom} hors des dépendances d'exécution`);
  assert.ok(!paquet.devDependencies["@types/ws"], "@types/ws retiré");
  assert.ok(paquet.devDependencies.shadcn, "shadcn en devDependencies (seul shadcn/tailwind.css est importé, à la construction)");
  assert.deepStrictEqual(paquet.engines, { node: ">=22.19.0" });
  assert.doesNotMatch(fs.readFileSync(path.join(S, "src", "db", "db-client.ts"), "utf8"), /webSocketConstructor|from "ws"/);
  const sonner = fs.readFileSync(path.join(S, "src", "components", "ui", "sonner.tsx"), "utf8");
  assert.doesNotMatch(sonner, /next-themes/);
  assert.match(sonner, /theme="light"/);
  const theme = fs.readFileSync(path.join(__dirname, "..", "references", "theme.md"), "utf8");
  for (const attendu of ["npm install next-themes", "<ThemeProvider attribute=\"class\"", "suppressHydrationWarning", "useTheme()"]) assert.ok(theme.includes(attendu), `theme.md : ${attendu}`);
});

test("accessibilité du squelette : lien d'évitement, axe et cibles sur chaque page", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const lireS = (...p) => fs.readFileSync(path.join(S, ...p), "utf8");
  const layout = lireS("app", "layout.tsx");
  assert.match(layout, /<a\s+href="#contenu"/);
  assert.match(layout, /id="contenu"/);
  assert.ok(layout.indexOf('href="#contenu"') < layout.indexOf("<NuqsAdapter>"), "premier élément du corps");
  const paquet = JSON.parse(lireS("package.json"));
  assert.ok(paquet.devDependencies["@axe-core/playwright"], "@axe-core/playwright");
  // @axe-core/playwright attend playwright-core en dépendance de pair : sans alignement, npm installe la dernière
  // version publiée à côté de celle de @playwright/test, et les deux types Page ne se reconnaissent plus.
  assert.strictEqual(paquet.overrides?.["playwright-core"], "$@playwright/test", "playwright-core aligné sur @playwright/test");
  const aide = lireS("e2e", "aides", "accessibilite.ts");
  assert.match(aide, /new AxeBuilder\(\{ page \}\)\s*\.withTags\(WCAG_AA\)/);
  assert.match(aide, /\.exclude\(OUTILS_NEXT\)/, "outils de développement de Next ignorés");
  assert.match(aide, /"nextjs-portal"/);
  assert.match(aide, /"wcag22aa"/);
  assert.match(aide, /projet === "telephone" \? 44 : 24/);
  assert.ok(aide.includes('a[data-slot="button"]'), "lien affiché en bouton mesuré");
  assert.match(lireS("e2e", "accessibilite.spec.ts"), /verifierAccessibilite\(page, testInfo\)/);
  assert.ok(fs.existsSync(path.join(S, "src", "components", "ui", "__tests__", "cibles-tactiles.test.ts")));
  assert.match(fs.readFileSync(path.join(__dirname, "..", "references", "contexte", "test.md"), "utf8"), /verifierAccessibilite/);
});

test("Playwright du squelette : port réglable, verifier-squelette.js prend un port libre", () => {
  const config = fs.readFileSync(path.join(__dirname, "..", "templates", "squelette", "playwright.config.ts"), "utf8");
  assert.match(config, /const port = process\.env\.PORT \?\? "3000";/);
  assert.equal((config.match(/`http:\/\/localhost:\$\{port\}`/g) || []).length, 2, "baseURL et webServer.url suivent le port");
  assert.match(config, /trace: "on-first-retry",/);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "scripts", "verifier-squelette.js"), "utf8"), /PORT: String\(await portLibre\(\)\)/);
});

test("journaux et erreurs du squelette : onRequestError, masquage profond, référence affichée", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const lireS = (...p) => fs.readFileSync(path.join(S, ...p), "utf8");
  assert.match(lireS("instrumentation.ts"), /export const onRequestError: Instrumentation\.onRequestError/);
  assert.match(lireS("instrumentation.ts"), /process\.env\.NEXT_RUNTIME !== "nodejs"/);
  assert.match(lireS("src", "lib", "logger.ts"), /`\*\.\*\.\*\["\$\{cle\}"\]`/);
  for (const attendu of ["serializers: { err: serialiserErreur }", '"params"', "pino.multistream", "dedupe: true", "process.stderr"])
    assert.ok(lireS("src", "lib", "logger.ts").includes(attendu), `logger.ts : ${attendu}`);
  for (const cle of ["password", "motDePasse", "token", "authorization", "Authorization", "Cookie", "set-cookie", "x-api-key", "apiKey", "secret", "clientSecret", "cookie", "email"]) assert.ok(lireS("src", "lib", "logger.ts").includes(`"${cle}"`), cle);
  for (const f of ["error.tsx", "global-error.tsx"]) assert.match(lireS("app", f), /Référence à nous transmettre : <code>\{error\.digest\}<\/code>/, f);
  assert.ok(fs.existsSync(path.join(S, "src", "lib", "errors", "__tests__", "erreur-de-requete.test.ts")));
  assert.ok(fs.existsSync(path.join(S, "src", "lib", "__tests__", "logger.test.ts")));
  for (const f of ["error.tsx", "global-error.tsx"]) assert.match(lireS("app", f), /signalerErreurClient\(error\)/, f);
  assert.match(lireS("app", "api", "erreur-client", "route.ts"), /export async function POST/);
  assert.match(lireS("app", "api", "sante", "route.ts"), /await connection\(\)/);
  assert.match(lireS("src", "lib", "sante.ts"), /"public, s-maxage=900"/, "sonde gardée 15 minutes par le CDN");
  assert.match(lireS("src", "lib", "sante.ts"), /DUREE_EN_CACHE_MS = 900_000/, "et par le serveur lui-même, sans CDN (autres hébergeurs)");
  // Page d'essai de la surveillance : posée par verifier-squelette --e2e seulement, absente du site publié.
  assert.ok(!fs.existsSync(path.join(S, "app", "essai-surveillance")));
  for (const f of ["erreur-client.spec.ts", "accessibilite.spec.ts"]) assert.doesNotMatch(lireS("e2e", f), /essai-surveillance/, f);
});

test("actions du squelette : nom obligatoire (defineMetadataSchema), journalisé", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const action = fs.readFileSync(path.join(S, "src", "lib", "safe-action.ts"), "utf8");
  for (const attendu of ["defineMetadataSchema()", "z.object({ nom: z.string().min(1) })", "handleServerError(erreur, { metadata, ctx })", "next({ ctx: { requete } })", "identifiantDeRequete(", "export const MESSAGE_ERREUR_ACTION"]) assert.ok(action.includes(attendu), attendu);
  assert.ok(fs.existsSync(path.join(S, "src", "lib", "__tests__", "safe-action.test.ts")));
});

test("migrations du squelette : construction Vercel précédée de scripts/migrer.mjs, adresse directe de l'intégration", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const vercel = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "templates", "squelette-variantes", "hebergement", "vercel", "vercel.json"), "utf8"));
  // Les tests passent avant les migrations : une version refusée ne migre jamais la base de production.
  assert.deepStrictEqual(vercel, { $schema: "https://openapi.vercel.sh/vercel.json", regions: ["fra1"], buildCommand: "npm test && node scripts/migrer.mjs --vercel && npm run build" });
  const etapes = vercel.buildCommand.split(" && ");
  assert.ok(etapes.indexOf("npm test") < etapes.indexOf("node scripts/migrer.mjs --vercel"), "tests avant migrations");
  // Chez un autre hébergeur, la même chaîne passe par npm run mise-en-ligne (commande de construction du panneau).
  const { scripts } = JSON.parse(fs.readFileSync(path.join(S, "package.json"), "utf8"));
  assert.strictEqual(scripts["mise-en-ligne"], "npm test && node scripts/migrer.mjs --en-ligne && npm run build");
  assert.match(fs.readFileSync(path.join(S, "drizzle.config.ts"), "utf8"), /process\.env\.DATABASE_URL_DIRECT \?\? process\.env\.DATABASE_URL_UNPOOLED/);
  const migrer = fs.readFileSync(path.join(S, "scripts", "migrer.mjs"), "utf8");
  for (const attendu of ["expires_at", "NEON_API_KEY", "NEON_PROJECT_ID", 'environnement === "production"', "--en-ligne", "DATABASE_URL_DIRECT", "drizzle.__drizzle_migrations", "NEON_ENDPOINT_PRODUCTION", '"ignore-production"']) assert.ok(migrer.includes(attendu), attendu);
  assert.ok(fs.existsSync(path.join(S, "tests", "migrer.test.ts")));
});

test("--base neon (par défaut) : Neon pour tout, ni Docker ni scripts de base locale", () => {
  const d = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  assert.ok(!fs.existsSync(path.join(d, "docker-compose.yml")));
  assert.match(lire(d, ".env.example"), /^DATABASE_URL=$/m);
  assert.match(lire(d, ".env.example"), /branche « dev »/);
  const { scripts } = JSON.parse(lire(d, "package.json"));
  assert.ok(!scripts["db:up"] && !scripts["db:down"]);
  const e = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--base", "neon", "--dossier", e).status, 0);
  assert.strictEqual(lire(e, ".env.example"), lire(d, ".env.example"));
});

test("--base postgres : base PostgreSQL dans Docker en local, adresses locales et scripts db:up / db:down", () => {
  const d = dossierVide();
  const r = lancer("--nom", "Essai", "--base", "postgres", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /npm run db:up/);
  const compose = lire(d, "docker-compose.yml");
  assert.match(compose, /image: postgres:\d+-alpine/);
  assert.match(compose, /"127\.0\.0\.1:5432:5432"/, "la base répond seulement sur ce poste");
  assert.match(compose, /- donnees:\/var\/lib\/postgresql\n/, "volume nommé, chemin des images 18 et plus");
  assert.match(compose, /pg_isready/, "état de santé, attendu par --wait");
  const env = lire(d, ".env.example");
  assert.match(env, /^DATABASE_URL=postgresql:\/\/postgres:postgres@localhost:5432\/app$/m);
  assert.match(env, /^DATABASE_URL_DIRECT=postgresql:\/\/postgres:postgres@localhost:5432\/app$/m);
  assert.match(env, /^SITE_URL=$/m);
  assert.match(env, /^PULSE_ENV=$/m);
  const paquet = JSON.parse(lire(d, "package.json"));
  assert.strictEqual(paquet.name, "essai");
  assert.strictEqual(paquet.scripts["db:up"], "docker compose up -d --wait");
  assert.strictEqual(paquet.scripts["db:down"], "docker compose down");
  assert.strictEqual(paquet.scripts["db:migrate"], "drizzle-kit migrate", "scripts du squelette gardés");
  assert.ok(paquet.dependencies.pg, "pilote node-postgres");
  assert.ok(!fs.existsSync(path.join(d, "package.json.template")));
  // Deuxième passage : rien ne change.
  const avant = lire(d, "package.json");
  assert.strictEqual(lancer("--nom", "Essai", "--base", "postgres", "--dossier", d).status, 0);
  assert.strictEqual(lire(d, "package.json"), avant);
});

test("--base postgres sur un package.json existant : les scripts manquants s'ajoutent, les autres restent", () => {
  const d = dossierVide();
  fs.writeFileSync(path.join(d, "package.json"), JSON.stringify({ name: "existant", scripts: { "db:up": "mon-script" } }));
  const r = lancer("--nom", "Essai", "--base", "postgres", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /Complétés : .*package\.json \(1 ajout\)/);
  const paquet = JSON.parse(lire(d, "package.json"));
  assert.deepStrictEqual(paquet.scripts, { "db:up": "mon-script", "db:down": "docker compose down" });
});

test("--hebergement vercel (par défaut) : vercel.json, ni image Docker ni service", () => {
  const d = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  assert.ok(fs.existsSync(path.join(d, "vercel.json")));
  for (const f of ["Dockerfile", ".dockerignore", "compose.production.yml", "scripts/deployer.sh", "deploiement", ".nvmrc"]) assert.ok(!fs.existsSync(path.join(d, f)), f);
  const e = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--hebergement", "vercel", "--dossier", e).status, 0);
  assert.deepStrictEqual(fs.readdirSync(e).sort(), fs.readdirSync(d).sort());
});

test("--hebergement docker : image de production standalone, compose de production, déploiement par script", () => {
  const d = dossierVide();
  const r = lancer("--nom", "Mon Site", "--hebergement", "docker", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /hebergement-docker\.md/);
  assert.ok(!fs.existsSync(path.join(d, "vercel.json")), "vercel.json seulement pour Vercel");
  const image = lire(d, "Dockerfile");
  assert.match(image, /^ARG NODE_VERSION=\d+-slim$/m, "Node.js LTS, version écrite une fois");
  for (const etape of ["AS dependances", "AS construction", "AS migrations", "AS production"]) assert.ok(image.includes(etape), etape);
  assert.ok(image.indexOf("RUN npm test") < image.indexOf("RUN npm run build"), "tests avant la construction");
  assert.match(image, /PULSE_SORTIE=standalone/);
  assert.match(image, /^USER node$/m, "le site tourne sans droits d'administration");
  assert.match(image, /^CMD \["node", "server\.js"\]$/m);
  assert.ok(!/ARG [A-Z_]*(SECRET|PASSWORD|DATABASE)/.test(image), "aucun secret à la construction");
  assert.match(lire(d, ".dockerignore"), /^\.env\*$/m, "les secrets restent hors de l'image");
  const compose = lire(d, "compose.production.yml");
  assert.match(compose, /image: "mon-site:courante"/, "nom de l'image rempli");
  assert.match(compose, /condition: service_completed_successfully/, "migrations avant le site");
  assert.match(compose, /profiles: \[base\]/, "PostgreSQL sur le serveur, au choix");
  assert.match(compose, /profiles: \[caddy\]/, "Caddy, au choix");
  assert.match(compose, /pg_dump --format=custom/, "copie de la base avant la mise en ligne");
  assert.match(compose, /PULSE_SAUVEGARDE: pg_dump/);
  assert.match(compose, /\$\{APP_ECOUTE:-127\.0\.0\.1\}/, "par défaut, le site écoute sur le serveur seul");
  assert.match(lire(d, "deploiement/Caddyfile"), /reverse_proxy app:3000/);
  const script = lire(d, "scripts/deployer.sh");
  assert.match(script, /^IMAGE="mon-site"$/m);
  for (const attendu of ["git pull --ff-only", "up -d --build --wait", "retour)", "journal)"]) assert.ok(script.includes(attendu), attendu);
  if (process.platform !== "win32") assert.ok(fs.statSync(path.join(d, "scripts", "deployer.sh")).mode & 0o100, "exécutable");
  // Contrôles avant toute mise en ligne, lancés pour de vrai : rien de docker ni de git n'est appelé avant eux.
  // Sous Windows, « bash » peut désigner celui de WSL : l'essai se fait sous Linux et macOS.
  if (process.platform === "win32") return;
  const essai = (env) => {
    fs.writeFileSync(path.join(d, ".env"), env);
    return spawnSync("bash", ["scripts/deployer.sh", "aide"], { cwd: d, encoding: "utf8" });
  };
  let r2 = essai("COMPOSE_PROFILES=base,caddy\nPOSTGRES_PASSWORD=\n");
  assert.strictEqual(r2.status, 1);
  assert.match(r2.stderr, /sans mot de passe de base/);
  r2 = essai("COMPOSE_PROFILES=base\nPOSTGRES_PASSWORD=abc\nAPP_ECOUTE=0.0.0.0\n");
  assert.match(r2.stderr, /APP_ECOUTE=0\.0\.0\.0 ouvre le site/);
  r2 = essai("COMPOSE_PROFILES=base\nPOSTGRES_PASSWORD=abc\nAPP_ECOUTE=0.0.0.0\nPARE_FEU_DOCKER=oui\n");
  assert.doesNotMatch(r2.stderr, /ouvre le site|mot de passe/);
  assert.match(r2.stdout, /deployer\.sh retour/, "arrivé à l'aide : les contrôles sont passés");
});

test("--hebergement serveur : service systemd, Caddy au choix, Node.js par .nvmrc, construction sur le serveur", () => {
  const d = dossierVide();
  const r = lancer("--nom", "Mon Site", "--hebergement", "serveur", "--base", "postgres", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(path.join(d, "vercel.json")) && !fs.existsSync(path.join(d, "Dockerfile")));
  assert.ok(fs.existsSync(path.join(d, "docker-compose.yml")), "la base de développement de --base postgres reste");
  assert.match(lire(d, ".nvmrc"), /^\d+\n$/);
  const service = lire(d, "deploiement/site.service");
  for (const attendu of ["WorkingDirectory=@DOSSIER@/courante", "EnvironmentFile=@DOSSIER@/.env", "ExecStart=@NODE@ server.js", "HOSTNAME=127.0.0.1", "Restart=always", "WantedBy=default.target"]) assert.ok(service.includes(attendu), attendu);
  assert.ok(!/^User=/m.test(service), "service en mode utilisateur : le compte du site, jamais root");
  assert.match(lire(d, "deploiement/Caddyfile"), /reverse_proxy 127\.0\.0\.1:3000/);
  const script = lire(d, "scripts/deployer.sh");
  assert.match(script, /^NOM="mon-site"$/m);
  for (const attendu of ["npm ci", "TESTS_SANS_BASE=1 npm test", "pg_dump --format=custom", "mariadb-dump --defaults-extra-file=", "export PULSE_SAUVEGARDE=mariadb-dump", "node --env-file=.env scripts/migrer.mjs --en-ligne", "PULSE_SORTIE=standalone npm run build", "systemctl --user restart", 'rm -f "$version"/.env', "/api/sante", "journalctl --user"]) assert.ok(script.includes(attendu), attendu);
  const ordre = ["    TESTS_SANS_BASE=1 npm test\n", "    sauvegarder\n", "    node --env-file=.env scripts/migrer.mjs", "    PULSE_SORTIE=standalone npm run build"].map((x) => script.indexOf(x));
  assert.deepStrictEqual([...ordre].sort((a, b) => a - b), ordre, "tests, copie de la base, migrations, puis construction");
  assert.ok(!ordre.includes(-1));
  for (const ligne of ["/sauvegardes/", "/versions/", "/courante"]) assert.ok(lire(d, ".gitignore").split("\n").includes(ligne), ligne);
});

test("--hebergement inconnu : message et code 1, rien n'est écrit", () => {
  const d = dossierVide();
  const r = lancer("--nom", "Essai", "--hebergement", "netlify", "--dossier", d);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Hébergement inconnu : netlify\. Valeurs possibles : vercel, docker, serveur/);
  assert.deepStrictEqual(fs.readdirSync(d), []);
});

test("next.config.ts : sortie standalone seulement quand la construction la demande (docker, serveur)", () => {
  const config = fs.readFileSync(path.join(__dirname, "..", "templates", "squelette", "next.config.ts"), "utf8");
  assert.match(config, /const autonome = process\.env\.PULSE_SORTIE === "standalone";/);
  assert.match(config, /outputFileTracingRoot: process\.cwd\(\)/, "racine fixée : un autre package-lock.json plus haut ne déplace pas server.js");
  assert.match(config, /output: "standalone" as const/);
});

test("--base inconnue : message et code 1, rien n'est écrit", () => {
  const d = dossierVide();
  const r = lancer("--nom", "Essai", "--base", "sqlite", "--dossier", d);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /Base inconnue : sqlite\. Valeurs possibles : neon, postgres, mariadb/);
  assert.deepStrictEqual(fs.readdirSync(d), []);
});

test("client de la base : pilote choisi selon l'adresse, par une fabrique, même type Db", () => {
  const S = path.join(__dirname, "..", "templates", "squelette");
  const client = fs.readFileSync(path.join(S, "src", "db", "db-client.ts"), "utf8");
  for (const attendu of [
    'from "drizzle-orm/neon-serverless"',
    'from "drizzle-orm/node-postgres"',
    'import { Pool as PoolPostgres } from "pg";',
    "export type Db = PgDatabase<PgQueryResultHKT>;",
    "export class FabriqueDeBase",
    "constructor(private readonly adresse: string)",
    "const HOTE_NEON = /\\.neon\\.tech$/i;",
    "new FabriqueDeBase(env.DATABASE_URL).creer()",
  ])
    assert.ok(client.includes(attendu), `db-client.ts : ${attendu}`);
  assert.ok(fs.existsSync(path.join(S, "src", "db", "__tests__", "db-client.test.ts")), "test du choix du pilote");
  const paquet = JSON.parse(fs.readFileSync(path.join(S, "package.json"), "utf8"));
  assert.ok(paquet.dependencies.pg && paquet.devDependencies["@types/pg"], "pg et ses types");
  // migrer.mjs reconnaît Neon à la même règle et ne sauvegarde par une branche Neon qu'une base Neon.
  const migrer = fs.readFileSync(path.join(S, "scripts", "migrer.mjs"), "utf8");
  for (const attendu of ["export function estNeon(adresse)", "/\\.neon\\.tech$/i", "!estNeon(adresse)", 'await import("pg")']) assert.ok(migrer.includes(attendu), `migrer.mjs : ${attendu}`);
});

test("--base mariadb : MariaDB dans Docker en local, schéma mysql, pilote mysql2, tests sur la base Docker", () => {
  const d = dossierVide();
  const r = lancer("--nom", "Essai", "--base", "mariadb", "--dossier", d);
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /npm run db:up/);
  const compose = lire(d, "docker-compose.yml");
  assert.match(compose, /image: mariadb:\d+\.\d+/);
  assert.match(compose, /"127\.0\.0\.1:3306:3306"/, "la base répond seulement sur ce poste");
  assert.match(compose, /- donnees:\/var\/lib\/mysql\n/, "volume nommé");
  assert.match(compose, /healthcheck\.sh", "--connect"/, "état de santé, attendu par --wait");
  const env = lire(d, ".env.example");
  assert.match(env, /^DATABASE_URL=mysql:\/\/app:app@127\.0\.0\.1:3306\/app$/m);
  assert.ok(!/DATABASE_URL_DIRECT|neon/i.test(env.replace(/^#.*$/gm, "")), "une seule adresse, ni Neon");
  const paquet = JSON.parse(lire(d, "package.json"));
  assert.strictEqual(paquet.scripts["db:up"], "docker compose up -d --wait");
  assert.ok(paquet.dependencies.mysql2, "pilote mysql2");
  for (const absent of ["pg", "@neondatabase/serverless"]) assert.ok(!paquet.dependencies[absent], absent);
  for (const absent of ["@types/pg", "@electric-sql/pglite"]) assert.ok(!paquet.devDependencies[absent], absent);
  assert.deepStrictEqual(Object.keys(paquet.dependencies), Object.keys(paquet.dependencies).sort(), "ordre alphabétique");
  assert.match(lire(d, "drizzle.config.ts"), /dialect: "mysql"/);
  const client = lire(d, "src/db/db-client.ts");
  for (const attendu of ['from "drizzle-orm/mysql2"', "export type Db = MySql2Database;", "export class FabriqueDeBase", 'timezone: "Z"', "set time_zone = '+00:00'"]) assert.ok(client.includes(attendu), attendu);
  assert.ok(!/pglite/i.test(lire(d, "tests/helpers/base-de-test.ts")), "tests sur la base Docker, sans PGlite");
  const vitest = lire(d, "vitest.config.ts");
  assert.match(vitest, /globalSetup/);
  assert.match(vitest, /TESTS_SANS_BASE/);
  assert.match(vitest, /PULSE_RAPPORT_TESTS/, "rapport de chaque test pour la preuve par critère");
  assert.match(lire(d, "tests/helpers/mariadb-de-test.ts"), /npm run db:up/, "message clair si la base ne répond pas");
  const migrer = lire(d, "scripts/migrer.mjs");
  for (const attendu of ["ER_NO_SUCH_TABLE", "mariadb-dump", '"ignore-previsualisation"']) assert.ok(migrer.includes(attendu), attendu);
  assert.ok(!/neon/i.test(migrer), "migrations sans Neon");
  // Deuxième passage : rien ne change.
  const avant = lire(d, "package.json");
  assert.strictEqual(lancer("--nom", "Essai", "--base", "mariadb", "--dossier", d).status, 0);
  assert.strictEqual(lire(d, "package.json"), avant);
});

test("--base mariadb sur un package.json existant : mysql2 s'ajoute, rien ne se retire", () => {
  const d = dossierVide();
  fs.writeFileSync(path.join(d, "package.json"), JSON.stringify({ name: "existant", dependencies: { pg: "8.0.0" } }));
  assert.strictEqual(lancer("--nom", "Essai", "--base", "mariadb", "--dossier", d).status, 0);
  const paquet = JSON.parse(lire(d, "package.json"));
  assert.ok(paquet.dependencies.mysql2 && paquet.dependencies.pg, "ajout seulement");
});

test("--base mariadb --hebergement docker : compose de production avec MariaDB et sa copie mariadb-dump", () => {
  const d = dossierVide();
  assert.strictEqual(lancer("--nom", "Mon Site", "--base", "mariadb", "--hebergement", "docker", "--dossier", d).status, 0);
  const compose = lire(d, "compose.production.yml");
  assert.match(compose, /image: "mon-site:courante"/);
  assert.match(compose, /image: mariadb:\d+\.\d+/);
  assert.ok(!/postgres|pg_dump/.test(compose), "rien de PostgreSQL");
  assert.match(compose, /mariadb-dump .*--single-transaction/);
  assert.match(compose, /set -euo pipefail/, "une copie qui échoue arrête la mise en ligne");
  assert.match(compose, /PULSE_SAUVEGARDE: mariadb-dump/);
  assert.match(compose, /mysql:\/\/app:\$\{MARIADB_PASSWORD:-\}@db:3306\/app/);
  assert.match(lire(d, "Dockerfile"), /TESTS_SANS_BASE=1/, "aucune base pendant la construction de l'image");
  // Les autres combinaisons gardent le compose PostgreSQL.
  const e = dossierVide();
  assert.strictEqual(lancer("--nom", "Mon Site", "--base", "postgres", "--hebergement", "docker", "--dossier", e).status, 0);
  assert.match(lire(e, "compose.production.yml"), /pg_dump --format=custom/);
});

test("combinaisons : chaque dossier nomme une base et un hébergement connus", () => {
  const { BASES, HEBERGEMENTS, VARIANTES } = require(SCRIPT);
  for (const nom of fs.readdirSync(path.join(VARIANTES, "combinaisons"))) {
    const [base, hebergement] = nom.split("-");
    assert.ok(BASES.includes(base) && HEBERGEMENTS.includes(hebergement), nom);
  }
});

test("vitest.config.ts du squelette : le rapport de chaque test est écrit quand pulse-aidd preuve le demande", () => {
  const d = dossierVide();
  assert.strictEqual(lancer("--nom", "Essai", "--dossier", d).status, 0);
  const vitest = lire(d, "vitest.config.ts");
  assert.match(vitest, /process\.env\.PULSE_RAPPORT_TESTS\s*\?/);
  assert.match(vitest, /\["json", \{ outputFile: process\.env\.PULSE_RAPPORT_TESTS \}\]/);
  assert.match(vitest, /: configDefaults\.reporters,/, "sans la variable : les rapporteurs habituels");
});
