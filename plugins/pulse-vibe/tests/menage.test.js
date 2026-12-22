// Tests de pulse-aidd menage (scripts/menage.js) : relevé de départ, groupe sûr, fichiers à confirmer, protections.
// Lancer : node --test plugins/pulse-vibe/tests/menage.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPTS = path.join(__dirname, "..", "scripts");
const VIEUX = new Date(Date.now() - 25 * 3600 * 1000);
const PROJET = "0123456789abcdef"; // une empreinte de projet

const PLAN = (etat) => `# Plan – US-001

## Tâches

- [${etat}] **T1 – Afficher la liste**
  - Fichiers : à créer : \`src/liste.js\`, \`src/modeles/\` · à modifier : \`index.html\`
`;

/** Un projet Pulse enregistré dans Git, avec son dossier temporaire à lui. */
function projet({ etat = "~", distant = false } = {}) {
  // Chemin long : sous Windows, os.tmpdir() peut garder un nom court (RUNNER~1) que Git et les hooks déplient.
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-menage-")));
  const d = path.join(base, "projet");
  const tmp = path.join(base, "tmp");
  fs.mkdirSync(d);
  fs.mkdirSync(tmp);
  const env = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp };
  for (const v of ["PULSE_TOURS_DIR", "PULSE_SESSIONS_DIR", "PULSE_RELAIS_DIR", "PULSE_DOCUMENTS_DIR"]) delete env[v];
  const p = {
    d,
    tmp,
    git: (...a) => {
      const r = spawnSync("git", a, { cwd: d, encoding: "utf8" });
      assert.strictEqual(r.status, 0, `git ${a.join(" ")} : ${r.stderr}`);
      return r.stdout;
    },
    ecrire: (rel, texte = "x", date) => {
      const f = path.resolve(d, rel);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, texte);
      if (date) fs.utimesSync(f, date, date);
      return f;
    },
    lancer: (script, ...a) => spawnSync(process.execPath, [path.join(SCRIPTS, script), ...a], { cwd: d, encoding: "utf8", env }),
    menage: (...a) => {
      const r = p.lancer("menage.js", ...a);
      assert.strictEqual(r.status, 0, r.stderr);
      return r.stdout.trim().split("\n");
    },
    debut: (us = "US-001") => p.lancer("realisation.js", "debut", us, "--commande", "spirc", "--rythme", "complet"),
    fin: () => p.lancer("realisation.js", "fin"),
    proposes: () => p.menage().filter((l) => l.startsWith("a-confirmer:")).map((l) => l.split(" ")[1]),
    existe: (rel) => fs.existsSync(path.resolve(d, rel)),
  };
  p.ecrire(".gitignore", ".env\naidd_docs/captures/\naidd_docs/tasks/realisation.json\n");
  p.ecrire("index.html", "<p>bonjour</p>");
  p.ecrire("aidd_docs/tasks/liste/US-001-liste.md", "# US-001\n");
  p.ecrire("aidd_docs/tasks/liste/PLAN-SPEC-US-001-liste.md", PLAN(etat));
  p.git("init", "-q", "-b", "main");
  p.git("config", "user.name", "essai");
  p.git("config", "user.email", "essai@example.com");
  p.git("add", "-A");
  p.git("commit", "-q", "-m", "chore: départ");
  if (distant) {
    spawnSync("git", ["init", "-q", "--bare", path.join(base, "distant.git")]);
    p.git("remote", "add", "origin", path.join(base, "distant.git"));
  }
  return p;
}

/** Chaque fichier sous un dossier, avec sa taille et sa date. */
function photo(dossier) {
  return fs
    .readdirSync(dossier, { recursive: true })
    .map((f) => [f, fs.lstatSync(path.join(dossier, f))])
    .map(([f, s]) => `${f} ${s.size} ${s.mtimeMs}`)
    .sort();
}

test("un fichier apparu pendant la réalisation est proposé ; ceux d'avant, du plan, des tests et les secrets ne le sont pas", () => {
  const p = projet();
  p.ecrire("notes-perso.txt");
  p.debut();
  p.ecrire("debug.png");
  p.ecrire("essai avec espace.js");
  for (const f of ["src/liste.js", "src/modeles/article.js", "src/liste.test.js", "docs/idee.md", "aidd_docs/tasks/liste/SPEC-US-001-liste.md", ".env.local", ".env"]) p.ecrire(f);
  const lignes = p.menage();
  assert.ok(lignes.includes("releve: present"));
  assert.ok(lignes.includes("a-confirmer: debug.png ecrit-par=inconnu cite-par=0"), lignes.join("\n"));
  assert.ok(lignes.some((l) => l.startsWith("a-confirmer: essai avec espace.js ")));
  assert.strictEqual(lignes.filter((l) => l.startsWith("a-confirmer:")).length, 2, lignes.join("\n"));
});

test("une reprise de la même US garde le premier relevé ; après la fin, une nouvelle réalisation en prend un neuf", () => {
  const p = projet();
  p.debut();
  p.ecrire("debug.png");
  p.debut();
  assert.deepStrictEqual(p.proposes(), ["debug.png"]);
  p.fin();
  assert.deepStrictEqual(p.proposes(), ["debug.png"], "encore proposé après la fin");
  p.debut();
  assert.deepStrictEqual(p.proposes(), []);
  p.ecrire("trace.log2");
  p.debut("US-002");
  assert.deepStrictEqual(p.proposes(), ["trace.log2"], "série sans pause : un fichier sans réponse reste proposé");
  p.fin();
  p.debut("US-003");
  assert.deepStrictEqual(p.proposes(), []);
});

test("sans relevé, rien n'est proposé et la sortie le dit", () => {
  const p = projet();
  p.ecrire("debug.png");
  assert.deepStrictEqual(p.menage(), ["releve: absent"]);
});

test("l'origine et les citations d'un fichier proposé", () => {
  const p = projet();
  p.debut();
  p.ecrire("src/aide.js");
  p.ecrire("index.html", '<script type="module">import "./src/aide"</script>');
  p.ecrire("src/autre.js", 'require("./aide.js")');
  const entree = JSON.stringify({ session_id: "s1", cwd: p.d, tool_input: { file_path: path.join(p.d, "src", "aide.js") } });
  const code = `const t = require(${JSON.stringify(path.join(SCRIPTS, "tour.js"))}); t.noter(${entree}, t.racineGit(${JSON.stringify(p.d)}))`;
  assert.strictEqual(spawnSync(process.execPath, ["-e", code], { env: { ...process.env, TEMP: p.tmp, TMP: p.tmp, TMPDIR: p.tmp } }).status, 0);
  assert.ok(p.menage().includes("a-confirmer: src/aide.js ecrit-par=claude cite-par=2"), p.menage().join("\n"));
});

test("la liste seule n'écrit ni n'efface rien, dans le projet comme dans le dossier temporaire", () => {
  const p = projet({ etat: "x" });
  p.debut();
  p.ecrire("debug.png");
  p.fin();
  p.ecrire(".pulse/essais/a.js");
  p.ecrire("aidd_docs/captures/US-001/a.png");
  p.ecrire(path.join(p.tmp, "pulse-ecran", "a.png"), "x", VIEUX);
  fs.utimesSync(path.join(p.d, "index.html"), new Date(), new Date()); // `git status` voudrait rafraîchir son index
  const avant = [photo(p.d), photo(p.tmp)];
  assert.ok(p.menage().some((l) => l.startsWith("sur: ")));
  assert.deepStrictEqual([photo(p.d), photo(p.tmp)], avant);
});

test("--appliquer efface le groupe sûr et laisse les fichiers à confirmer", () => {
  const p = projet();
  p.debut();
  p.ecrire("debug.png");
  p.ecrire(".pulse/essais/dossier/a.js");
  assert.ok(!p.menage("--appliquer").some((l) => /^efface: [1-9]/.test(l)), "réalisation en cours : rien");
  assert.ok(p.existe(".pulse/essais/dossier/a.js"));
  p.fin();
  assert.ok(!p.existe(".pulse/essais/dossier"), "la fin vide les essais");
  p.ecrire(".pulse/essais/dossier/a.js");
  assert.ok(p.menage().includes("sur: essais de l'agent · 1 fichier · 1 Ko"), p.menage().join("\n"));
  assert.deepStrictEqual(p.menage("--appliquer"), ["efface: 1 fichier · 1 Ko"]);
  assert.ok(!p.existe(".pulse/essais/dossier"));
  assert.ok(p.existe("debug.png"));
});

test("le dossier d'essais existe dès le début, invisible pour Git sans toucher au .gitignore de la personne", () => {
  const p = projet();
  const ignore = fs.readFileSync(path.join(p.d, ".gitignore"), "utf8");
  p.debut();
  p.ecrire(".pulse/essais/a.js");
  assert.strictEqual(p.git("status", "--porcelain").trim(), "");
  assert.strictEqual(fs.readFileSync(path.join(p.d, ".gitignore"), "utf8"), ignore);
  assert.deepStrictEqual(p.proposes(), []);
});

test("des essais suivis par Git font partie du projet : gardés", () => {
  const p = projet();
  p.ecrire(".pulse/essais/a.js");
  p.git("add", "-f", ".pulse/essais/a.js");
  p.menage("--appliquer");
  assert.ok(p.existe(".pulse/essais/a.js"));
});

test("un lien vers un autre dossier s'efface sans toucher sa cible ; un emplacement remplacé par un lien est laissé", () => {
  const p = projet();
  const cible = path.join(p.tmp, "cible");
  p.ecrire(path.join(cible, "precieux.txt"));
  p.ecrire(".pulse/essais/a.js");
  fs.symlinkSync(cible, path.join(p.d, ".pulse", "essais", "lien"), "junction");
  fs.symlinkSync(cible, path.join(p.tmp, "pulse-ecran"), "junction");
  p.ecrire(path.join(cible, "vieille.png"), "x", VIEUX);
  p.menage("--appliquer");
  assert.ok(!p.existe(".pulse/essais/lien"));
  assert.deepStrictEqual(fs.readdirSync(cible).sort(), ["precieux.txt", "vieille.png"]);
});

test("dossier temporaire : les relevés de plus de 24 h partent, ceux d'une session ouverte et les autres fichiers restent", () => {
  const p = projet();
  const t = (...m) => path.join(p.tmp, ...m);
  const partent = [
    t("pulse-tours", PROJET, "vieille.fichiers"),
    t("pulse-tours", PROJET, "vieille.lus"),
    t("pulse-sessions", PROJET, "vieille.json"),
    t("pulse-relais", PROJET, "clear.json"),
    t("pulse-documents", `${PROJET}.json`),
    t("pulse-ecran", "localhost-3000-1280.png"),
    t("pulse-navigateur-AbC123", "Default", "Preferences"),
    t("pulse-preuve-12-34.txt"),
    t("pulse-fin-12-34.txt"),
  ];
  const restentVieux = [
    t("pulse-tours", PROJET, "ouverte.fichiers"), // sa part contrôlée est récente : la session vit encore
    t("pulse-tours", PROJET, "autre.txt"),
    t("pulse-tours", "pas-une-empreinte", "x.fichiers"),
    t("pulse-paquets-cache.json"),
    t("pulse-navigateur-notes", "a"),
    t("pulse-preuve-perso.txt"),
    t("autre", "fichier.png"),
  ];
  for (const f of [...partent, ...restentVieux]) p.ecrire(f, "x", VIEUX);
  for (const f of [t("pulse-navigateur-AbC123", "Default"), t("pulse-navigateur-AbC123")]) fs.utimesSync(f, VIEUX, VIEUX);
  const recents = [t("pulse-tours", PROJET, "ouverte.lus"), t("pulse-sessions", PROJET, "ouverte.json"), t("pulse-ecran", "neuve.png"), t("pulse-navigateur-ZzZ999", "a")];
  for (const f of recents) p.ecrire(f);
  assert.deepStrictEqual(p.menage("--appliquer"), [`efface: ${partent.length} fichiers · 1 Ko`]);
  for (const f of partent) assert.ok(!fs.existsSync(f), `devait partir : ${f}`);
  for (const f of [...restentVieux, ...recents]) assert.ok(fs.existsSync(f), `devait rester : ${f}`);
});

test("captures d'une US : gardées en cours, sans dépôt distant ou avant l'envoi ; effacées une fois envoyées", () => {
  const capture = "aidd_docs/captures/US-001/T1.png";
  const enCours = projet({ distant: true });
  enCours.ecrire(capture);
  assert.deepStrictEqual(enCours.menage("--appliquer"), ["efface: 0 fichier · 0 Ko"]);
  assert.ok(enCours.existe(capture));

  const sansDepot = projet({ etat: "x" });
  sansDepot.ecrire(capture);
  assert.match(sansDepot.menage("--appliquer").join("\n"), /^garde: aidd_docs\/captures\/US-001 – .*sans dépôt distant/m);
  assert.ok(sansDepot.existe(capture));

  const p = projet({ etat: "x", distant: true });
  p.ecrire("aidd_docs/tasks/liste/PLAN-SPEC-US-001-liste.md", `${PLAN("x")}- [ ] **T2 – Mettre en ligne la liste**\n`);
  p.git("commit", "-q", "-a", "-m", "docs: plan");
  p.ecrire(capture);
  assert.match(p.menage("--appliquer").join("\n"), /^garde: aidd_docs\/captures\/US-001 – .*pas encore envoyée/m);
  p.git("push", "-q", "origin", "main");
  p.debut();
  p.menage("--appliquer");
  assert.ok(p.existe(capture), "réalisation de cette US en cours");
  p.fin();
  assert.deepStrictEqual(p.menage("--appliquer"), ["efface: 1 fichier · 1 Ko"]);
  assert.ok(!p.existe("aidd_docs/captures/US-001"));
});

/** Un projet où debug.png et src/essai.js sont proposés. */
function avecProposes() {
  const p = projet();
  p.ecrire("avant.txt");
  p.debut();
  p.ecrire("debug.png", "image");
  p.ecrire("src/essai.js", "essai");
  return p;
}
const lire = (p, rel) => fs.readFileSync(path.join(p.d, rel), "utf8");

test("ecarter puis recuperer rend le même fichier au même endroit, et ne le propose plus", () => {
  const p = avecProposes();
  assert.deepStrictEqual(p.menage("ecarter", "debug.png", "./src/essai.js"), ["ecarte: debug.png", "ecarte: src/essai.js", "reprendre: pulse-aidd menage recuperer <fichier>, pendant 7 jours"]);
  assert.ok(!p.existe("debug.png") && !p.existe("src/essai.js"));
  assert.strictEqual(p.git("status", "--porcelain").trim(), "?? avant.txt", "la corbeille reste invisible pour Git");
  assert.match(p.menage("corbeille").join("\n"), /^corbeille: 2 fichiers\ndans-corbeille: debug\.png le=\d{4}-\d\d-\d\d · 1 Ko\ndans-corbeille: src\/essai\.js /);
  fs.rmSync(path.join(p.d, "src"), { recursive: true });
  assert.deepStrictEqual(p.menage("recuperer", "src/essai.js"), ["recupere: src/essai.js"]);
  assert.strictEqual(lire(p, "src/essai.js"), "essai");
  assert.deepStrictEqual(p.proposes(), []);
  p.menage("recuperer", "debug.png");
  assert.deepStrictEqual(p.menage("corbeille"), ["corbeille: vide"]);
});

test("recuperer n'écrase pas un fichier recréé, et rend la dernière version écartée", () => {
  const p = avecProposes();
  p.menage("ecarter", "debug.png");
  p.ecrire("debug.png", "nouvelle");
  const r = p.lancer("menage.js", "recuperer", "debug.png");
  assert.strictEqual(r.status, 2);
  assert.match(r.stdout, /^refus: debug\.png – un fichier est déjà à cette place/);
  assert.strictEqual(lire(p, "debug.png"), "nouvelle");
  p.menage("ecarter", "debug.png");
  p.menage("recuperer", "debug.png");
  assert.strictEqual(lire(p, "debug.png"), "nouvelle");
  assert.strictEqual(p.menage("corbeille")[0], "corbeille: 1 fichier", "la première version reste récupérable");
  assert.strictEqual(p.lancer("menage.js", "recuperer", "inconnu.txt").status, 2);
});

test("ecarter et garder refusent tout fichier hors de la liste, et ne touchent alors à rien", () => {
  const p = avecProposes();
  const dehors = p.ecrire(path.join(p.tmp, "dehors.txt"));
  for (const f of [".env.local", "cle.pem", "client_secret_1.json"]) p.ecrire(f, "secret");
  for (const action of ["ecarter", "garder"])
    for (const f of [".env.local", "cle.pem", "client_secret_1.json", "index.html", "avant.txt", "../tmp/dehors.txt", dehors, ".", "src", ".git/config", "absent.txt"]) {
      const r = p.lancer("menage.js", action, "debug.png", f);
      assert.strictEqual(r.status, 2, `${action} ${f}`);
      assert.match(r.stdout, /^refus: /);
      assert.doesNotMatch(r.stdout, /debug\.png/);
    }
  for (const f of ["debug.png", ".env.local", "cle.pem", "index.html", "avant.txt"]) assert.ok(p.existe(f), f);
  assert.ok(fs.existsSync(dehors));
  assert.deepStrictEqual(p.menage("corbeille"), ["corbeille: vide"]);
  assert.deepStrictEqual(p.proposes(), ["debug.png", "src/essai.js"]);
});

test("un fichier gardé n'est plus proposé, même à la réalisation suivante, tant que son contenu ne change pas", () => {
  const p = avecProposes();
  assert.deepStrictEqual(p.menage("garder", "debug.png"), ["retenu: debug.png"]);
  assert.deepStrictEqual(p.proposes(), ["src/essai.js"]);
  p.debut();
  assert.deepStrictEqual(p.proposes(), ["src/essai.js"]);
  p.ecrire("debug.png", "autre image");
  assert.deepStrictEqual(p.proposes(), ["debug.png", "src/essai.js"]);
});

test("la corbeille se vide après 7 jours, et survit à la suppression d'un worktree", () => {
  const p = avecProposes();
  p.menage("ecarter", "debug.png");
  const base = path.join(p.d, ".git", "pulse-corbeille");
  const [lot] = fs.readdirSync(base);
  p.menage("--appliquer");
  assert.deepStrictEqual(fs.readdirSync(base), [lot], "récente : gardée");
  fs.renameSync(path.join(base, lot), path.join(base, `${Date.now() - 8 * 24 * 3600 * 1000}-1`));
  fs.mkdirSync(path.join(base, "notes"));
  assert.ok(p.menage().some((l) => l.startsWith("sur: corbeille de plus de 7 jours")));
  p.menage("--appliquer");
  assert.deepStrictEqual(fs.readdirSync(base), ["notes"]);

  const copie = path.join(p.d, "..", "copie");
  p.git("worktree", "add", "-q", copie, "-b", "us-001");
  const dans = { ...p, lancer: (s, ...a) => spawnSync(process.execPath, [path.join(SCRIPTS, s), ...a], { cwd: copie, encoding: "utf8" }) };
  dans.lancer("realisation.js", "debut", "US-001", "--commande", "spirc", "--rythme", "complet");
  fs.writeFileSync(path.join(copie, "trace.txt"), "t");
  assert.match(dans.lancer("menage.js", "ecarter", "trace.txt").stdout, /^ecarte: trace\.txt/);
  p.git("worktree", "remove", "--force", copie);
  assert.match(p.menage("corbeille").join("\n"), /dans-corbeille: trace\.txt /);
});

test("--help explique chaque action ; la liste rappelle que --appliquer laisse les fichiers à confirmer", () => {
  const p = projet();
  const r = p.lancer("menage.js", "--help");
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /--appliquer .*a-confirmer restent intacts/);
  p.debut();
  p.ecrire("brouillon.txt");
  assert.ok(p.menage().includes("note: --appliquer laisse les fichiers a-confirmer intacts ; pour eux : ecarter ou garder, après la question"));
});

test("une option inconnue s'arrête avec l'usage, sans rien effacer", () => {
  const p = projet();
  p.ecrire(".pulse/essais/a.js");
  for (const a of [["--aplliquer"], ["--appliquer", "."], ["*"], ["ecarter"], ["garder"], ["recuperer"], ["recuperer", "a", "b"], ["ecarter", "--force", "a"], ["corbeille", "a"]]) assert.strictEqual(p.lancer("menage.js", ...a).status, 1);
  assert.ok(p.existe(".pulse/essais/a.js"));
});
