// Tests du garde-fou anti-secrets et du script de vérification.
// Lancer : node --test plugins/pulse-vibe/tests/
// Les fausses clés sont construites à l'exécution pour ne jamais figurer telles quelles dans le dépôt.
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const HOOK = path.join(RACINE, "scripts", "garde-secrets.js");
const VERIFIER = path.join(RACINE, "templates", "verifier.js");

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
const jwt = (role) => `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ iss: "supabase", role, iat: 1700000000 })}.${"s".repeat(43)}`;

const FAUX = {
  stripe: ["sk", "test", "4eC39HqLyjWDarjtT1zdp7dc"].join("_"),
  resend: ["re", "Ab12Cd34", "Ef56Gh78Ij90KlMnOp"].join("_"),
  anon: jwt("anon"),
  serviceRole: jwt("service_role"),
};

function lancerHook(entree, env = {}) {
  const r = spawnSync("node", [HOOK], {
    input: typeof entree === "string" ? entree : JSON.stringify(entree),
    encoding: "utf8",
    env: { ...process.env, PULSE_GARDE_OFF: "", ...env },
  });
  assert.strictEqual(r.status, 0, "le hook doit toujours sortir avec le code 0");
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
}

const refuse = (sortie) => sortie && sortie.permissionDecision === "deny";

function depotTemporaire() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-test-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir, stdio: "ignore" });
  git("init", "-q", "-b", "main");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "Test");
  fs.mkdirSync(path.join(dir, "public"));
  fs.writeFileSync(path.join(dir, "public", "index.html"), "<h1>Test</h1>\n");
  git("add", "-A");
  git("commit", "-q", "-m", "init");
  return { dir, git, ecrire: (f, c) => fs.writeFileSync(path.join(dir, f), c) };
}

const bash = (commande, cwd) => ({ tool_name: "Bash", tool_input: { command: commande }, cwd });

// ------------------------------------------------------------ Écritures

test("bloque une clé Stripe écrite dans un fichier de code", () => {
  const s = lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/public/app.js", content: `const k = "${FAUX.stripe}";` } });
  assert.ok(refuse(s));
  assert.match(s.permissionDecisionReason, /Stripe/);
});

test("autorise une clé dans .env", () => {
  assert.strictEqual(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/.env", content: `STRIPE_SECRET_KEY=${FAUX.stripe}` } }), null);
});

test("bloque une vraie valeur dans .env.example", () => {
  assert.ok(refuse(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/.env.example", content: `STRIPE_SECRET_KEY=${FAUX.stripe}` } })));
});

test("autorise la clé publique Supabase (anon), bloque la clé service_role", () => {
  assert.strictEqual(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/public/config.js", content: `export const KEY = "${FAUX.anon}";` } }), null);
  const s = lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/public/config.js", content: `export const KEY = "${FAUX.serviceRole}";` } });
  assert.ok(refuse(s));
  assert.match(s.permissionDecisionReason, /service_role/);
});

test("bloque une clé Resend dans un Edit, ignore old_string", () => {
  assert.ok(refuse(lancerHook({ tool_name: "Edit", tool_input: { file_path: "/p/f.js", old_string: "x", new_string: `key = "${FAUX.resend}"` } })));
  assert.strictEqual(lancerHook({ tool_name: "Edit", tool_input: { file_path: "/p/f.js", old_string: `key = "${FAUX.resend}"`, new_string: "key = process.env.RESEND_API_KEY" } }), null);
});

test("n'est pas déclenché par du code ordinaire", () => {
  const code = 're_render_component_now(); const sk = "sk-court"; const password = input.value;';
  assert.strictEqual(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/app.js", content: code } }), null);
});

// ------------------------------------------------------------ Git

test("git add explicite d'un .env : bloqué", () => {
  const d = depotTemporaire();
  d.ecrire(".env", "A=1\n");
  assert.ok(refuse(lancerHook(bash("git add .env", d.dir))));
});

test("git add . avec un .env non ignoré : bloqué ; ignoré : autorisé", () => {
  const d = depotTemporaire();
  d.ecrire(".env", "A=1\n");
  d.ecrire("app.js", "console.log('ok');\n");
  assert.ok(refuse(lancerHook(bash("git add .", d.dir))));
  d.ecrire(".gitignore", ".env\n");
  assert.strictEqual(lancerHook(bash("git add . && git commit -m 'x'", d.dir)), null);
});

test("git add d'un fichier précis sain : autorisé même si un autre fichier pose problème", () => {
  const d = depotTemporaire();
  d.ecrire("app.js", "console.log('ok');\n");
  d.ecrire("brouillon.js", `const k = "${FAUX.stripe}";\n`);
  assert.strictEqual(lancerHook(bash("git add app.js", d.dir)), null);
  assert.ok(refuse(lancerHook(bash("git add brouillon.js", d.dir))));
});

test("git add d'un fichier précis écrit avec une autre casse (Windows, macOS) : bloqué", { skip: process.platform === "linux" }, () => {
  const d = depotTemporaire();
  d.ecrire("brouillon.js", `const k = "${FAUX.stripe}";
`);
  assert.ok(refuse(lancerHook(bash("git add BROUILLON.JS", d.dir))));
});

test("git add d'un fichier précis : bloqué aussi quand le dossier courant passe par un lien (ou un nom court Windows)", () => {
  const d = depotTemporaire();
  d.ecrire("brouillon.js", `const k = "${FAUX.stripe}";\n`);
  // Git renvoie le chemin réel du dépôt ; le dossier courant peut en être un autre nom (lien, RUNNER~1).
  const lien = path.join(os.tmpdir(), `pulse-lien-${process.pid}-${Date.now()}`);
  fs.symlinkSync(d.dir, lien, "junction");
  try {
    assert.ok(refuse(lancerHook(bash("git add brouillon.js", lien))));
  } finally {
    fs.unlinkSync(lien);
  }
});

test("git commit avec un secret dans l'index : bloqué et le fichier est nommé", () => {
  const d = depotTemporaire();
  d.ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  d.git("add", "app.js");
  const s = lancerHook(bash('git commit -m "feat: test"', d.dir));
  assert.ok(refuse(s));
  assert.match(s.permissionDecisionReason, /app\.js/);
});

test("git commit -am inclut les fichiers suivis modifiés", () => {
  const d = depotTemporaire();
  d.ecrire("public/index.html", `<script>const k="${FAUX.stripe}"</script>\n`);
  assert.strictEqual(lancerHook(bash('git commit -m "x"', d.dir)), null);
  assert.ok(refuse(lancerHook(bash('git commit -am "x"', d.dir))));
});

test("git commit sain : autorisé", () => {
  const d = depotTemporaire();
  d.ecrire("app.js", "const k = process.env.KEY;\n");
  d.git("add", "app.js");
  assert.strictEqual(lancerHook(bash('git commit -m "feat: ok"', d.dir)), null);
});

test("git push avec un .env suivi par Git : bloqué", () => {
  const d = depotTemporaire();
  d.ecrire(".env", "A=1\n");
  d.git("add", "-f", ".env");
  d.git("commit", "-q", "-m", "oups");
  const s = lancerHook(bash("git push", d.dir));
  assert.ok(refuse(s));
  assert.match(s.permissionDecisionReason, /git rm --cached/);
});

test("hors dépôt Git, commande sans git, entrée invalide, désactivation : laisse passer", () => {
  const vide = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-vide-"));
  assert.strictEqual(lancerHook(bash("git commit -m x", vide)), null);
  assert.strictEqual(lancerHook(bash("ls -la", vide)), null);
  assert.strictEqual(lancerHook("ceci n'est pas du JSON"), null);
  assert.strictEqual(
    lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/a.js", content: FAUX.stripe } }, { PULSE_GARDE_OFF: "1" }),
    null
  );
});

// ------------------------------------------------------------ verifier.js

test("verifier.js contient exactement les mêmes motifs que motifs.js", () => {
  const extraire = (f) => {
    const s = fs.readFileSync(f, "utf8");
    return s.slice(s.indexOf("// DEBUT-MOTIFS"), s.indexOf("// FIN-MOTIFS"));
  };
  assert.strictEqual(extraire(VERIFIER), extraire(path.join(RACINE, "scripts", "motifs.js")));
});

test("verifier.js : réussit sur un projet sain, échoue avec un secret ou un .env suivi", () => {
  const d = depotTemporaire();
  const lancer = () => spawnSync("node", [VERIFIER], { cwd: d.dir, encoding: "utf8" });
  assert.strictEqual(lancer().status, 0);

  d.ecrire("public/app.js", `const k = "${FAUX.stripe}";\n`);
  d.git("add", "-A");
  const r = lancer();
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /public\/app\.js/);

  d.ecrire("public/app.js", "const ok = true;\n");
  d.ecrire(".env", "A=1\n");
  d.git("add", "-A", "-f");
  assert.strictEqual(lancer().status, 1);
});

// ------------------------------------------------------------ Nouveaux motifs et lecture de .env

test("reconnaît les secrets Google et Brevo, construits à l'exécution", () => {
  const { trouverSecrets } = require(path.join(RACINE, "scripts", "motifs.js"));
  const cas = {
    "secret client Google OAuth": ["GOCSPX", "-", "a".repeat(10), "B".repeat(10), "c_d-e", "fgh"].join(""),
    "jeton d'accès Google": ["ya29", ".", "A0".repeat(30)].join(""),
    "jeton de rafraîchissement Google": ["1//0", "g".repeat(40)].join(""),
    "clé d'API Google": ["AIza", "S".repeat(20), "y_".repeat(7), "Z"].join(""),
    "clé d'API Brevo": ["xkeysib", "-", "a1".repeat(32), "-", "Ab12".repeat(4)].join(""),
  };
  for (const [nom, valeur] of Object.entries(cas)) assert.deepStrictEqual(trouverSecrets(`X=${valeur}`), [nom], nom);
  assert.deepStrictEqual(trouverSecrets("const AIzaBon = 1; // ya29 court"), []);
});

test("refuse la lecture d'un fichier .env par les outils de lecture, permet .env.example", () => {
  for (const [outil, entree] of [
    ["Read", { file_path: "/p/.env" }],
    ["Read", { file_path: "C:\\p\\.env.local" }],
    ["Grep", { pattern: "KEY", path: "/p/.env.production" }],
    ["Grep", { pattern: "KEY", glob: ".env*" }],
  ]) {
    const s = lancerHook({ tool_name: outil, tool_input: entree });
    assert.ok(refuse(s), `${outil} ${JSON.stringify(entree)}`);
    assert.match(s.permissionDecisionReason, /pulse-aidd secrets inventaire/);
  }
  assert.strictEqual(lancerHook({ tool_name: "Read", tool_input: { file_path: "/p/.env.example" } }), null);
  assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "KEY", path: "/p/src" } }), null);
});

test("le message de refus d'écriture est agnostique et renvoie vers /pulse:secrets", () => {
  const s = lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/app.js", content: `const k = "${FAUX.stripe}";` } });
  assert.doesNotMatch(s.permissionDecisionReason, /Netlify/);
  assert.match(s.permissionDecisionReason, /\/pulse:secrets fuite/);
});

test("reconnaît les jetons Neon, Vercel, Cloudflare et les adresses Redis, construits à l'exécution", () => {
  const { trouverSecrets } = require("../scripts/motifs");
  const h = (n) => require("crypto").randomBytes(n).toString("hex");
  assert.deepStrictEqual(trouverSecrets("napi" + "_" + h(26)), ["clé d'API Neon"]);
  assert.deepStrictEqual(trouverSecrets("vcp" + "_" + h(16)), ["jeton Vercel"]);
  assert.deepStrictEqual(trouverSecrets("cfat" + "_" + h(22)), ["jeton d'API Cloudflare"]);
  assert.deepStrictEqual(trouverSecrets("redis" + "s://default:" + h(8) + "@exemple.upstash.io:6379"), ["mot de passe dans une adresse de base de données"]);
  assert.deepStrictEqual(trouverSecrets("napi_ vcp_ cfat_"), []);
});

test("reconnaît les jetons GitHub classiques et sans état (format JWT, environ 520 caractères)", () => {
  const { trouverSecrets } = require("../scripts/motifs");
  const b64 = (n) => require("crypto").randomBytes(n).toString("base64url");
  assert.deepStrictEqual(trouverSecrets("ghp" + "_" + b64(27)), ["jeton GitHub"]);
  const sansEtat = "ghs" + "_" + ["eyJh-" + b64(30), "eyJ" + b64(300), b64(170)].join(".");
  assert.ok(trouverSecrets(`GH_TOKEN=${sansEtat}`).includes("jeton GitHub"));
  assert.deepStrictEqual(trouverSecrets("ghs_ ghp_court"), []);
});

test("fichiers d'environnement : casse, .dev.vars, .envrc ; exemples exclus", () => {
  const { estFichierEnv } = require("../scripts/motifs");
  for (const f of [".env", ".ENV", ".Env.Local", "app/.env.production", ".dev.vars", ".envrc"]) assert.ok(estFichierEnv(f), f);
  for (const f of [".env.example", ".ENV.EXAMPLE", ".env.sample", ".env.template", "env.ts", ".environment"]) assert.ok(!estFichierEnv(f), f);
});

test("Read d'un .ENV en majuscules : refusé", () => {
  assert.ok(refuse(lancerHook({ tool_name: "Read", tool_input: { file_path: "/p/.ENV" } })));
});

test("écrire une clé dans .dev.vars (fichier de secrets de Wrangler) : autorisé", () => {
  assert.strictEqual(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/.dev.vars", content: `STRIPE=${FAUX.stripe}` } }), null);
});

const powershell = (commande, cwd) => ({ tool_name: "PowerShell", tool_input: { command: commande }, cwd });

test("PowerShell : git add d'un .env et commit d'une clé refusés", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire(".env", "X=1\n");
  assert.ok(refuse(lancerHook(powershell("git add -f .env", dir))));
  ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  git("add", "app.js");
  assert.ok(refuse(lancerHook(powershell('git commit -m "x"', dir))));
});

test("git avec options globales, sous-shell ou xargs : contrôlé", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  git("add", "app.js");
  assert.ok(refuse(lancerHook(bash('git -c x=y commit -m "x"', dir))));
  assert.ok(refuse(lancerHook(bash('git --no-pager commit -m "x"', dir))));
  assert.ok(refuse(lancerHook(bash(`bash -c 'git commit -m x'`, dir))));
});

test("commit par chemin : le contenu du fichier nommé est contrôlé", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("app.js", "const a = 1;\n");
  git("add", "app.js");
  git("commit", "-q", "-m", "app");
  ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  assert.ok(refuse(lancerHook(bash('git commit app.js -m "maj"', dir))));
});

test("texte cité : un echo qui contient « git add .env » passe", () => {
  const { dir } = depotTemporaire();
  assert.strictEqual(lancerHook(bash('echo "git add .env" >> notes.md', dir)), null);
});

test("Grep : glob qui vise .env, ou .env non ignoré dans le dossier fouillé : refusé", () => {
  const { dir, ecrire } = depotTemporaire();
  assert.ok(refuse(lancerHook({ tool_name: "Grep", tool_input: { pattern: "KEY", glob: "{.env,.env.local}" }, cwd: dir })));
  ecrire(".env", "KEY=1\n");
  assert.ok(refuse(lancerHook({ tool_name: "Grep", tool_input: { pattern: "KEY", path: dir }, cwd: dir })));
  ecrire(".gitignore", ".env\n");
  assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "KEY", path: dir }, cwd: dir }), null);
  assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "KEY", glob: "*.ts" }, cwd: dir }), null);
});

test("git -C vers un autre dépôt : le commit du dépôt courant reste contrôlé", () => {
  const A = depotTemporaire();
  const B = depotTemporaire();
  A.ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  A.git("add", "app.js");
  assert.ok(refuse(lancerHook(bash(`git -C "${B.dir}" status && git commit -m x`, A.dir))));
});

test("commit : valeur de -m collée, le chemin qui suit est contrôlé", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("app.js", "const a = 1;\n");
  git("add", "app.js");
  git("commit", "-q", "-m", "app");
  ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  assert.ok(refuse(lancerHook(bash("git commit -mtest app.js", dir))));
  assert.ok(refuse(lancerHook(bash("git commit -am msg", dir))));
});

test("Grep : glob qui nomme un fichier .env refusé, noms voisins autorisés", () => {
  const { dir } = depotTemporaire();
  const grep = (glob) => lancerHook({ tool_name: "Grep", tool_input: { pattern: "K", glob }, cwd: dir });
  for (const g of ["{.env,.env.local}", ".env*", "**/.env", ".env.local", ".ENV"]) assert.ok(refuse(grep(g)), g);
  for (const g of ["*.env.ts", "**/*.environment.ts", ".env.example", "*.ts"]) assert.strictEqual(grep(g), null, g);
});

test("pas de dépôt Git : la commande passe", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-sans-git-"));
  assert.strictEqual(lancerHook(bash('git commit -m "x"', dir)), null);
  assert.strictEqual(lancerHook(powershell('git commit -m "x"', path.join(dir, "inexistant"))), null);
});

// ------------------------------------------------------------ Motifs : exemples reconnus, nouveaux fournisseurs

const { trouverSecrets: motifs } = require("../scripts/motifs");
const alea = (n) => Array.from({ length: n }, (_, i) => "aB3dE5gH7jK9mN1pQ2rS4tU6vW8xY0z"[(i * 7 + 3) % 31]).join("");

test("adresses d'exemple : jamais signalées", () => {
  for (const t of [
    "postgres" + "ql://user:password@localhost:5432/app",
    "postgres" + "://postgres:postgres@db:5432/app",
    "redis" + "://default:secret@redis:6379",
    "mysql" + "://root:" + alea(12) + "@127.0.0.1/app",
    "https" + "://user:pass@example.com/x",
  ])
    assert.deepStrictEqual(motifs(t), [], t);
});

test("vraie adresse de base : toujours signalée", () => {
  assert.deepStrictEqual(motifs("postgres" + "ql://appli:" + alea(20) + "@ep-calme-1.eu-central-1.aws.neon.tech/base"), ["mot de passe dans une adresse de base de données"]);
  assert.deepStrictEqual(motifs("https" + "://moi:" + alea(16) + "@registre.entreprise.fr/x"), ["mot de passe dans une adresse web"]);
});

test("nouveaux fournisseurs reconnus", () => {
  assert.ok(motifs("hf" + "_" + alea(34)).includes("jeton Hugging Face"));
  assert.ok(motifs("glpat" + "-" + alea(20)).includes("jeton GitLab"));
  assert.ok(motifs("npm" + "_" + alea(36)).includes("jeton npm"));
  assert.ok(motifs("gsk" + "_" + alea(52)).includes("clé Groq"));
  assert.ok(motifs("r8" + "_" + alea(37)).includes("jeton Replicate"));
});

test("secret en clair dans une variable, sauf valeur d'exemple", () => {
  assert.ok(motifs(`BETTER_AUTH_SECRET='${alea(32)}'`).includes("secret en clair"));
  assert.deepStrictEqual(motifs('BETTER_AUTH_SECRET="VOTRE_SECRET_ICI_A_REMPLACER"'), []);
  assert.deepStrictEqual(motifs('const TOKEN = "token-de-test-1234567890"'), []);
});

test("identifiant qui commence par sk- sans chiffre : pas une clé OpenAI", () => {
  assert.deepStrictEqual(motifs("sk" + "-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx-mon-identifiant"), []);
});

test("verifier.js --index : contrôle le contenu indexé seulement", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("app.js", `const k = "${FAUX.stripe}";\n`);
  const r1 = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8" });
  assert.strictEqual(r1.status, 0, "fichier non indexé : rien à contrôler");
  git("add", "app.js");
  const r2 = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8" });
  assert.strictEqual(r2.status, 1);
  assert.match(r2.stderr, /Commit annulé/);
});

test("verifier.js --index : un gros fichier préparé est contrôlé ; au-delà de 20 Mo, texte refusé, binaire ignoré", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("gros.js", "// remplissage\n".repeat(90000) + `const k = "${FAUX.stripe}";\n`);
  git("add", "gros.js");
  const r1 = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8" });
  assert.strictEqual(r1.status, 1, "fichier de plus de 1 Mo : sa clé est trouvée");
  assert.match(r1.stderr, /gros\.js : contient une clé secrète/);
  git("rm", "-q", "--cached", "gros.js");
  ecrire("enorme.txt", "x".repeat(21 * 1024 * 1024));
  git("add", "enorme.txt");
  const r2 = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8" });
  assert.strictEqual(r2.status, 1, "texte de plus de 20 Mo : refusé, jamais compté comme contrôlé");
  assert.match(r2.stderr, /enorme\.txt : fichier trop gros pour être contrôlé/);
  assert.match(r2.stderr, /Commit annulé : un fichier préparé n'a pas pu être contrôlé/);
  assert.doesNotMatch(r2.stderr, /révoquez-la/, "aucune clé trouvée : pas de conseil de fuite");
  git("rm", "-q", "--cached", "enorme.txt");
  const binaire = Buffer.alloc(21 * 1024 * 1024, 1);
  binaire[0] = 0;
  fs.writeFileSync(path.join(dir, "video.bin"), binaire);
  git("add", "video.bin");
  const r3 = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8" });
  assert.strictEqual(r3.status, 0, r3.stderr);
});

test("verifier.js --index : refuse hors d'un dépôt Git ; depuis un sous-dossier, contrôle comme à la racine", () => {
  const hors = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-hors-"));
  const r1 = spawnSync("node", [VERIFIER, "--index"], { cwd: hors, encoding: "utf8", env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(hors) } });
  assert.strictEqual(r1.status, 1, "hors d'un dépôt : jamais « ✅ »");
  assert.match(r1.stderr, /Contrôle impossible/);
  const { dir, git, ecrire } = depotTemporaire();
  fs.mkdirSync(path.join(dir, "src"));
  ecrire("src/app.js", `const k = "${FAUX.stripe}";\n`);
  git("add", "src/app.js");
  const r2 = spawnSync("node", [VERIFIER, "--index"], { cwd: path.join(dir, "src"), encoding: "utf8" });
  assert.strictEqual(r2.status, 1);
  assert.match(r2.stderr, /src\/app\.js : contient une clé secrète/);
});

test("verifier.js --index : le contenu préparé se lit en quelques processus Git, quel que soit le nombre de fichiers", () => {
  const { dir, git, ecrire } = depotTemporaire();
  for (let i = 0; i < 40; i++) ecrire(`f${i}.js`, `export const n${i} = ${i};\n`);
  ecrire("cle.js", `const k = "${FAUX.stripe}";\n`);
  git("add", ".");
  const trace = path.join(dir, "..", `trace-${path.basename(dir)}.txt`);
  const r = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8", env: { ...process.env, GIT_TRACE: trace.split(path.sep).join("/") } });
  assert.strictEqual(r.status, 1, "la clé du 41e fichier est trouvée");
  assert.match(r.stderr, /cle\.js : contient une clé secrète/);
  const lancements = fs.readFileSync(trace, "utf8").split("\n").filter((l) => /trace: built-in: git /.test(l));
  assert.ok(lancements.length <= 6, `${lancements.length} lancements de Git pour 41 fichiers :\n${lancements.join("\n")}`);
});

test("verifier.js --index : lu par paquets (taille réduite pour l'essai), la clé d'un fichier du dernier paquet est trouvée", () => {
  const { dir, git, ecrire } = depotTemporaire();
  for (let i = 0; i < 10; i++) ecrire(`f${i}.js`, `export const n${i} = ${i};\n`);
  ecrire("z-cle.js", `const k = "${FAUX.stripe}";\n`); // dernier dans l'ordre de l'index
  git("add", ".");
  let essai = 0;
  const lire = (env) => {
    const trace = path.join(dir, "..", `trace-paquets-${path.basename(dir)}-${++essai}.txt`);
    const r = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8", env: { ...process.env, ...env, GIT_TRACE: trace.split(path.sep).join("/") } });
    const paquets = fs.readFileSync(trace, "utf8").split("\n").filter((l) => /trace: built-in: git cat-file --batch$/.test(l.trim())).length;
    return { r, paquets };
  };
  // PULSE_TAILLE_PAQUET : réservée aux tests, lue seulement par verifier.js ; 64 octets = deux ou trois fichiers par paquet.
  const { r, paquets } = lire({ PULSE_TAILLE_PAQUET: "64" });
  assert.ok(paquets >= 4, `${paquets} paquets lus`);
  assert.strictEqual(r.status, 1, r.stderr);
  assert.match(r.stderr, /z-cle\.js : contient une clé secrète/);
  assert.doesNotMatch(r.stderr, /illisible/, "chaque paquet est lu");
  // Sans la variable, un seul paquet ; une valeur invalide garde la taille normale.
  assert.strictEqual(lire({}).paquets, 1);
  assert.strictEqual(lire({ PULSE_TAILLE_PAQUET: "abc" }).paquets, 1);
});

test("verifier.js --index : un sous-module préparé (lien vers un autre dépôt) est laissé de côté, comme un binaire", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("app.js", "export const a = 1;\n");
  git("add", "app.js");
  git("commit", "-q", "-m", "départ");
  // Le commit visé vit dans l'autre dépôt : il est absent de celui-ci.
  git("update-index", "--add", "--cacheinfo", "160000,1234567890abcdef1234567890abcdef12345678,vendor/sub");
  const r = spawnSync("node", [VERIFIER, "--index"], { cwd: dir, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.doesNotMatch(r.stderr, /illisible/);
});

test("secret en clair : constantes ordinaires (URL, regex, nom d'en-tête) non signalées, vrais secrets signalés", () => {
  const { trouverSecrets } = require("../scripts/motifs");
  for (const c of [
    'const TOKEN_URL = "https://oauth2.googleapis.com/token"',
    'GOOGLE_TOKEN_ENDPOINT: "https://oauth2.googleapis.com/token2"',
    'const PASSWORD_REGEX = "^(?=.*[A-Z])(?=.*\\d).{8,}$"',
    'const SECRET_HEADER_NAME = "x-webhook-signature-v2"',
    'API_KEY="VOTRE_CLE_ICI_1234567"',
  ])
    assert.deepStrictEqual(trouverSecrets(c), [], c);
  assert.deepStrictEqual(trouverSecrets("postgres" + "://admin:mypassword123@db.prod.internal.io"), ["mot de passe dans une adresse de base de données"]);
  const alea = "Qx7" + "kR2mZp9" + "Lw4Tn8vB" + "c5Yd";
  assert.deepStrictEqual(trouverSecrets(`BETTER_AUTH_SECRET='${alea}'`), ["secret en clair"]);
});

test("secret en clair : valeurs hexadécimales et d'une seule casse signalées, exemples non signalés", () => {
  const { trouverSecrets } = require("../scripts/motifs");
  const hex = "ab12".repeat(16);
  const base64url = "Qx7" + "kR2mZp9" + "Lw4Tn8vB" + "c5Yd" + "Zq1Xe3HaVn";
  assert.strictEqual(base64url.length, 32);
  const long = "mysecretpass" + "2024" + "abcdefghijkl"; // 28 caractères, un chiffre, une seule casse
  for (const c of [
    `BETTER_AUTH_SECRET="${hex}"`,
    `BETTER_AUTH_SECRET="${hex.toUpperCase()}"`,
    `BETTER_AUTH_SECRET="${base64url}"`,
    `DB_PASSWORD="${long}"`,
  ])
    assert.deepStrictEqual(trouverSecrets(c), ["secret en clair"], c);
  for (const c of [
    'const SECRET_HEADER_NAME = "x-webhook-signature-v2"',
    'const TOKEN_URL = "https://oauth2.googleapis.com/token"',
    'const PASSWORD_REGEX = "^(?=.*[A-Z])(?=.*\\d).{8,}$"',
    'BETTER_AUTH_SECRET="VOTRE_SECRET_ICI_A_REMPLACER"',
    'const TOKEN = "token-de-test-1234567890"',
    'const TOKEN_COOKIE = "__secure-session-token-v2-prod"',
    'const TOKEN_KEY = "pulse.auth.token.v2.storage"',
    'const PASSWORD_MIN_MESSAGE = "password-too-short-error-2"',
    'const API_SECRET_HEADER = "x-pulse-webhook-signature-2024"',
    'const SECRET_NAME = "my-app-secret-key-name-1"',
  ])
    assert.deepStrictEqual(trouverSecrets(c), [], c);
});

test("secret en clair : noms en majuscules, identifiants UUID et clés de traduction non signalés", () => {
  const { trouverSecrets } = require("../scripts/motifs");
  const uuid = ["3F2504E0", "4F89", "11D3", "9A0C", "0305E82C3301"].join("-"); // construit à l'exécution, en majuscules
  for (const c of [
    'const SECRET_ENV_NAME = "STRIPE_WEBHOOK_SECRET_V2"',
    `const TOKEN_ID = "${uuid}"`,
    `const TOKEN_ID = "${uuid.toLowerCase()}"`,
    'const PASSWORD_HINT_KEY = "auth.passwordHint.label2"',
  ])
    assert.deepStrictEqual(trouverSecrets(c), [], c);
  // Les vraies valeurs restent signalées.
  const hex = "ab12".repeat(16);
  const base64url = "Qx7" + "kR2mZp9" + "Lw4Tn8vB" + "c5Yd" + "Zq1Xe3HaVn";
  for (const c of [`API_SECRET="${hex}"`, `API_SECRET="${base64url}"`, `API_SECRET="${base64url}.${hex}"`]) assert.deepStrictEqual(trouverSecrets(c), ["secret en clair"], c);
});

// ------------------------------------------------------------ Revue 2 : chemins déguisés et motifs

test("fichiers d'environnement : chemins déguisés reconnus, fichiers de code exclus", () => {
  const { estFichierEnv } = require("../scripts/motifs");
  for (const f of [".env/", ".env/.", "./.env/.", ".env.", ".env ", ".env::$DATA", "C:\\p\\.env::$DATA", "/p/.env:flux", "E:/p/./.env/."]) assert.ok(estFichierEnv(f), f);
  for (const f of [".env.ts", "src/.env.js", ".env.d.ts", ".env.mjs", "src/env.ts", ".env.example/"]) assert.ok(!estFichierEnv(f), f);
});

test("Read d'un .env par un chemin déguisé : refusé", () => {
  for (const p of ["/p/.env/", "/p/.env::$DATA", "/p/./.env/.", "/p/.env.", "/p/.env ", "C:\\p\\.env::$DATA"])
    assert.ok(refuse(lancerHook({ tool_name: "Read", tool_input: { file_path: p } })), p);
});

test("secret en clair : camelCase, sans guillemets, DB_PASS ; adresse avec hôte sans point et vrai mot de passe", () => {
  const v = "Qz8x" + "K2mP9vL4" + "nR7tW1yB5cD3";
  for (const c of [`const apiKey = "${v}";`, `const config = { secret: "${v}" };`, `AUTH_SECRET=${v}`, `password: '${v}'`, `const DB_PASS = "${v}";`, `export CLIENT_SECRET=${v}`, `"apiKey": "${v}"`])
    assert.deepStrictEqual(motifs(c), [/["']/.test(c) ? "secret en clair" : "secret en clair sur sa ligne"], c);
  assert.deepStrictEqual(motifs("postgres" + "://u:" + "Zx9Kq2" + "Lm8Np4" + "@db/app"), ["mot de passe dans une adresse de base de données"]);
});

test("écrire une clé dans src/.env.ts : refusé (c'est du code, pas un fichier de secrets)", () => {
  const k = ["sk", "live", "4eC39HqLyjWDarjtT1zdp7dc"].join("_");
  assert.ok(refuse(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/src/.env.ts", content: `export const k = "${k}";` } })));
});

test("code ordinaire qui porte un nom de secret : jamais signalé", () => {
  for (const c of [
    "const password = input.value;",
    "  apiKey: string;",
    "SECRET_REF=process.env.R2_SECRET_2",
    "const secret = process.env.R2_SECRET_ACCESS_KEY2;",
    "passwordHint: 'auth.passwordHint.label2'",
    'const TOKEN_NAME = "STRIPE_WEBHOOK_SECRET_V2"',
    "NPM_TOKEN: ${{ secrets.NPM_TOKEN }}",
    "--token-color: #123456789abcdef0;",
    "if (token === previousTokenValue2024) {}",
    'const tokenStorageKey = "myApp_authToken_v2";',
    'tokenCookieName: "__Host-AuthToken2",',
    'resetTokenRoute: "/api/auth/resetToken2",',
    'secretsPath: "src/lib/secretsManager2.ts",',
    'const passwordInputId = "passwordInput2FA";',
    'const apiKeyRef = "projects/abc123/Secrets/Key";',
    'data-token="tokenValuePlaceholder1"',
    "token = generateToken2FA",
    "password = getPasswordFromVault2",
    "secret: SecretManagerClient2024",
    "PASSWORD_HASH_ALGO=Argon2idDefaultParams",
    "TOKEN_TTL=PT15M30S_Default2",
  ])
    assert.deepStrictEqual(motifs(c), [], c);
});

test("faux positifs de la revue (F1 à F16) : aucun refus", () => {
  const ecrire = (fichier, contenu) => lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/" + fichier, content: contenu } });
  for (const [fichier, contenu] of [
    [".env.example", "DATABASE_URL=" + "postgres" + "://user:password@localhost:5432/app"],
    ["README.md", "DATABASE_URL=" + "postgres" + "ql://postgres:postgres@localhost:5432/mydb"],
    ["README.md", "DATABASE_URL=" + "postgres" + "://monuser:monmotdepasse@localhost:5432/app"],
    [".env.example", "DATABASE_URL=" + "postgres" + "ql://neondb_owner:VOTRE_MOT_DE_PASSE@ep-xxx.eu-central-1.aws.neon.tech/neondb"],
    ["README.md", "STRIPE_SECRET_KEY=" + ["sk", "test", "VOTRE_CLE_ICI"].join("_")],
    ["src/a.ts", 'const WEBHOOK_SECRET_NAME = "STRIPE_WEBHOOK_SECRET_V2";'],
    ["docker-compose.yml", "DATABASE_URL: " + "postgres" + "://app:app@db:5432/app"],
    ["README.md", "Exemple : " + "https" + "://user:pass@example.com/"],
    ["src/i18n.ts", "password: 'auth.passwordHint.label2'"],
    [".env.example", 'BETTER_AUTH_SECRET="genere-par-openssl-rand-base64-32"'],
    ["README.md", "DATABASE_URL=" + "postgres" + "://user:secret123@localhost/app"],
    ["src/a.ts", "const uuid = \"123e4567-e89b-12d3-a456-426614174000\"; const SECRET_KEY_NAME = 'CLERK_SECRET_KEY';"],
    ["package-lock.json", '"integrity": "sha512-' + "Qz8xK2mP9vL4nR7tW1yB5cD3".repeat(2) + '=="'],
    ["src/a.ts", 'const TOKEN_KEY = "Authorization";'],
    ["README.md", "Collez votre clé " + ["sk", "live", "..."].join("_") + " dans .env"],
  ])
    assert.strictEqual(ecrire(fichier, contenu), null, `${fichier} : ${contenu}`);
});

test("valeurs tirées au hasard : toujours signalées malgré le filtre de texte lisible", () => {
  for (const v of ["Qz8x" + "K2mP9vL4nR7tW1yB5cD3", "Qx7kR2mZp9Lw4Tn8" + "vBc5YdZq1Xe3HaVn"]) assert.deepStrictEqual(motifs(`const apiKey = "${v}";`), ["secret en clair"], v);
});

test("refus de lecture d'un .env déguisé : le nom affiché est celui du fichier", () => {
  const r = lancerHook({ tool_name: "Read", tool_input: { file_path: "E:/p/.env/." } });
  assert.ok(refuse(r));
  assert.ok(r.permissionDecisionReason.includes("« .env »"), r.permissionDecisionReason);
});

test("Grep avec un filtre qui couvre un .env : refusé, même ignoré par Git ; filtres ordinaires permis", () => {
  const { dir, ecrire } = depotTemporaire();
  ecrire(".env", "STRIPE=1\n");
  ecrire(".gitignore", ".env\n");
  const grep = (glob) => lancerHook({ tool_name: "Grep", tool_input: { pattern: "STRIPE", path: dir, glob, output_mode: "content" }, cwd: dir });
  for (const g of ["*", ".e?v", ".e*", "{.env,x}", "**/.[e]nv"]) {
    const s = grep(g);
    assert.ok(refuse(s), g);
    assert.match(s.permissionDecisionReason, /pulse-aidd secrets inventaire/);
  }
  // Filtre d'exclusion seul : ripgrep garde .gitignore, le .env ignoré n'est pas lu (Ruling de la relecture).
  for (const g of ["*.ts", "**/*.tsx", "*.{ts,tsx}", "src/**/*.js", ".env.example", "!*.js", "!node_modules/**", ".*rc"]) assert.strictEqual(grep(g), null, g);
});

test("Grep avec un filtre d'exclusion seul : traité comme sans filtre (.env non ignoré refusé)", () => {
  const { dir, ecrire } = depotTemporaire();
  ecrire(".env", "STRIPE=1\n");
  assert.ok(refuse(lancerHook({ tool_name: "Grep", tool_input: { pattern: "STRIPE", path: dir, glob: "!*.js" }, cwd: dir })));
});

test("liste de chemins inconnue au moment du contrôle : -f refusé, sinon accord demandé", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire(".env", "STRIPE=1\n");
  ecrire(".gitignore", ".env\n");
  ecrire("config.js", "const a = 1;\n");
  git("add", "config.js", ".gitignore");
  git("commit", "-q", "-m", "c");
  ecrire("config.js", `const k = "${FAUX.stripe}";\n`);
  for (const c of ["echo .env | git add -f --pathspec-from-file=-", "echo .env > l.txt && git add -f --pathspec-from-file=l.txt", "git add -f --pathspec-from-file=absent.txt", "echo config.js > l2.txt && git commit --pathspec-from-file=l2.txt -m x"])
    assert.ok(refuse(lancerHook(bash(c, dir))), c);
  ecrire("config.js", "const a = 2;\n");
  for (const c of ["echo config.js > l3.txt && git add --pathspec-from-file=l3.txt", "git commit --pathspec-from-file=absent.txt -m x"]) {
    const s = lancerHook(bash(c, dir));
    assert.ok(s && s.permissionDecision === "ask", c);
  }
});

test("Grep avec un filtre large dans un dossier sans .env : permis", () => {
  const { dir } = depotTemporaire();
  for (const g of ["*", "!*.js"]) assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "x", path: dir, glob: g }, cwd: dir }), null, g);
});

test("git stage, update-index --add et --pathspec-from-file : contrôlés comme git add et git commit", () => {
  const { dir, git, ecrire } = depotTemporaire();
  ecrire("config.js", "const a = 1;\n");
  git("add", "config.js");
  git("commit", "-q", "-m", "c");
  ecrire("config.js", `const k = "${FAUX.stripe}";\n`);
  ecrire("liste.txt", "config.js\n");
  for (const c of [
    "git stage config.js",
    "git update-index --add config.js",
    "git commit --pathspec-from-file=liste.txt -m x",
    "git add --pathspec-from-file=liste.txt",
    "git add --pathspec-from-file liste.txt",
    "git commit --pathspec-from-file liste.txt -m x",
  ])
    assert.ok(refuse(lancerHook(bash(c, dir))), c);
  assert.strictEqual(lancerHook(bash("git stage public/index.html", dir)), null);
  // Ruling F7 : le nom du fichier-liste (forme avec espace) n'est pas lu comme un chemin à indexer.
  ecrire("sain.txt", "public/index.html\n");
  assert.strictEqual(lancerHook(bash("git add --pathspec-from-file sain.txt", dir)), null);
});

test("--pathspec-from-file : le fichier-liste n'est pas pris pour un chemin (forme avec espace)", () => {
  const { dir, ecrire } = depotTemporaire();
  // Le fichier-liste porte lui-même un secret : seul son contenu (la liste) compte, pas le fichier.
  ecrire("liste.txt", `public/index.html\n# ${FAUX.stripe}\n`);
  assert.strictEqual(lancerHook(bash("git add --pathspec-from-file liste.txt", dir)), null);
  assert.ok(refuse(lancerHook(bash("git add liste.txt", dir))));
});

test("Review Focus 2 : Grep avec *.ts, **/*.tsx, *.{ts,tsx} permis ; * permis sans .env", () => {
  const { dir, ecrire } = depotTemporaire();
  for (const g of ["*.ts", "**/*.tsx", "*.{ts,tsx}"]) assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "x", path: dir, glob: g }, cwd: dir }), null, g);
  assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "x", path: dir, glob: "*" }, cwd: dir }), null);
  ecrire(".env", "A=1\n");
  for (const g of ["*.ts", "**/*.tsx", "*.{ts,tsx}"]) assert.strictEqual(lancerHook({ tool_name: "Grep", tool_input: { pattern: "x", path: dir, glob: g }, cwd: dir }), null, g);
});

test("écrire dans le contrôle avant commit : accord demandé ; avec une clé : refus", () => {
  for (const [outil, ti] of [
    ["Write", { file_path: "/p/scripts/verifier.js", content: "// adapté\n" }],
    ["Edit", { file_path: "/p/.git/hooks/pre-commit", old_string: "x", new_string: "exit 0" }],
    ["Write", { file_path: "C:\\p\\scripts\\verifier.js", content: "x" }],
    ["Write", { file_path: "/p/.git/pulse/verifier.js", content: "// vide\n" }],
    ["Edit", { file_path: "C:\\p\\.git\\config", old_string: "[core]", new_string: "[core]\n\thooksPath = /dev/null" }],
  ]) {
    const s = lancerHook({ tool_name: outil, tool_input: ti });
    assert.strictEqual(s && s.permissionDecision, "ask", `${outil} ${ti.file_path}`);
    assert.match(s.permissionDecisionReason, /pulse-aidd installer-hook/);
  }
  assert.ok(refuse(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/scripts/verifier.js", content: `const k = "${FAUX.stripe}";` } })));
  assert.strictEqual(lancerHook({ tool_name: "Write", tool_input: { file_path: "/p/scripts/autre.js", content: "x" } }), null);
});
