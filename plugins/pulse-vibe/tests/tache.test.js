// Tests de `pulse-aidd tache` (scripts/tache.js) : les transitions d'une tâche en un appel, sans aucun contrôle sauté.
// Lancer : node --test plugins/pulse-vibe/tests/tache.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { commencer, terminer, relire, noter } = require(path.join(RACINE, "scripts", "tache.js"));
const figes = require(path.join(RACINE, "scripts", "tests-figes.js"));

const figer = (racine, fichiers) => spawnSync(process.execPath, [path.join(RACINE, "scripts", "tests-figes.js"), "figer", ...fichiers], { cwd: racine, encoding: "utf8" }).stdout;

const DOSSIER = "aidd_docs/tasks/liste";
const PLAN = `${DOSSIER}/PLAN-SPEC-US-001-voir.md`;
const TEXTE_PLAN = `# Plan

- **Envoi** : local

## Tâches

- [ ] **T1 – Calculer** · US-001
  - Fichiers : à créer : \`src/total.js\`
  - Tests : « Le total » (unitaire)

- [ ] **T2 – Afficher** · US-001
  - Fichiers : à créer : \`src/page.js\`
  - Tests : aucun

## Journal

| Date | Tâche | Commit | Remarque |
|---|---|---|---|
| 2026-01-01 | — | — | plan validé |
`;
const REVUE = "# Revue – T1\n\n**Verdict** : ✅ Validé\n**Mode** : /pulse:spirc autonome\n\n## Test par la personne\n\n- **Résultat** : ⏳ reporté au test groupé de fin de plan (mode autonome)\n";

function projet({ commandes = "", revue = REVUE } = {}) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-tache-"));
  const ecrire = (f, t) => { fs.mkdirSync(path.dirname(path.join(racine, f)), { recursive: true }); fs.writeFileSync(path.join(racine, f), t); };
  const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
  const git = (...a) => spawnSync("git", ["-c", "user.name=Essai", "-c", "user.email=essai@example.com", ...a], { cwd: racine, encoding: "utf8" });
  ecrire(".gitignore", ".env\naidd_docs/tasks/realisation.json\naidd_docs/tasks/in-progress.md\n");
  ecrire(PLAN, TEXTE_PLAN);
  ecrire(`${DOSSIER}/US-001-voir.md`, "# US-001\n");
  ecrire("docs/technical.md", `# Technique\n${commandes}`);
  ecrire("src/ancien.js", "1;\n");
  git("init", "-q", "-b", "main"); git("add", "."); git("commit", "-q", "-m", "chore: départ");
  spawnSync(process.execPath, [path.join(RACINE, "scripts", "realisation.js"), "debut", "US-001", "--commande", "spirc", "--rythme", "complet", "--autonome"], { cwd: racine });
  const relireTache = () => ecrire(`${DOSSIER}/revues/PLAN-SPEC-US-001-voir/T1-2026-01-02.md`, revue);
  return { racine, ecrire, lire, git, relireTache };
}
const etape = (p) => { const e = JSON.parse(p.lire("aidd_docs/tasks/realisation.json")); return `${e.tache} ${e.etape}`; };
const prets = (p) => p.git("diff", "--cached", "--name-only").stdout.trim().split("\n");
const SUJET = { message: "feat(T1): calcule le total" };

test("commencer : la tâche passe en cours, le marqueur suit, la carte s'affiche et les tests d'avant sont libérés", () => {
  const p = projet();
  figes.figer(p.racine, ["src/ancien.js"]);
  const r = commencer(p.racine, "US-001", "T1");
  assert.equal(r.code, 0, r.texte);
  assert.match(p.lire(PLAN), /- \[~\] \*\*T1/);
  assert.equal(etape(p), "T1 test");
  assert.match(r.texte, /a-creer: 1\n- src\/total\.js/);
  assert.equal(figes.lire(p.racine), null);
  assert.equal(commencer(p.racine, "US-001", "T2").code, 0);
  assert.equal(etape(p), "T2 realisation", "aucun test au plan : la réalisation tout de suite");
});

test("commencer : une US ou une tâche inconnue ne change rien", () => {
  const p = projet();
  for (const [us, t] of [["US-009", "T1"], ["US-001", "T9"], ["", ""], ["US-001", undefined]]) assert.equal(commencer(p.racine, us, t).code, 1);
  assert.equal(p.lire(PLAN), TEXTE_PLAN);
});

test("tests-figes figer, pendant une réalisation : les tests sont préparés, verrouillés, et la réalisation commence ; un fichier absent arrête tout", () => {
  const p = projet();
  commencer(p.racine, "US-001", "T1");
  assert.match(figer(p.racine, ["src/absent.test.js"]), /Rien n'a été figé/);
  assert.equal(figes.lire(p.racine), null);
  assert.equal(etape(p), "T1 test");
  p.ecrire("src/total.test.js", "1;\n");
  assert.match(figer(p.racine, ["src/total.test.js"]), /figes: 1/);
  assert.deepEqual(prets(p), ["src/total.test.js"]);
  assert.equal(figes.lire(p.racine).fichiers.length, 1);
  assert.equal(etape(p), "T1 realisation");
});

test("terminer : plan coché, journal, fichiers du sujet préparés et rien d'autre ; le commit reste à faire", () => {
  const p = projet();
  commencer(p.racine, "US-001", "T1");
  p.ecrire("src/total.js", "1;\n"); p.ecrire("src/total.test.js", "1;\n"); p.ecrire("notes.md", "x\n"); p.relireTache();
  const r = terminer(p.racine, "US-001", "T1", { ...SUJET, remarque: "tests d'abord", laisser: ["notes.md"] });
  assert.equal(r.code, 0, r.texte);
  assert.match(p.lire(PLAN), /- \[x\] \*\*T1/);
  assert.match(p.lire(PLAN), /\| T1 \| feat\(T1\): calcule le total \| mode autonome · test reporté · tests d'abord \|\n$/);
  assert.deepEqual(prets(p).sort(), [PLAN, `${DOSSIER}/revues/PLAN-SPEC-US-001-voir/T1-2026-01-02.md`, "src/total.js", "src/total.test.js"].sort());
  assert.match(r.texte, /laisses-hors-du-commit: notes\.md/);
  assert.match(r.texte, /suivante: T2/);
  assert.equal(p.git("log", "--oneline").stdout.trim().split("\n").length, 1);
});

test("terminer : chaque contrôle manquant arrête tout, sans rien écrire", () => {
  const cas = [
    ["relecture absente", {}, (p) => p.ecrire("src/total.js", "1;\n"), SUJET, /relecture : reprendre à « examen »/],
    ["relecture à corriger", { revue: REVUE.replace("✅ Validé", "⚠️ À corriger") }, (p) => { p.ecrire("src/total.js", "1;\n"); p.relireTache(); }, SUJET, /reprendre à « correction »/],
    ["fichier prévu intact", {}, (p) => p.relireTache(), SUJET, /n'a pas changé/],
    ["fichier modifié hors du plan", {}, (p) => { p.ecrire("src/total.js", "1;\n"); p.ecrire("src/ancien.js", "2;\n"); p.relireTache(); }, SUJET, /modifiés hors du plan : src\/ancien\.js/],
    ["nouveau fichier hors du plan", {}, (p) => { p.ecrire("src/total.js", "1;\n"); p.ecrire("src/outil.js", "2;\n"); p.relireTache(); }, SUJET, /nouveaux fichiers hors du plan : src\/outil\.js/],
    [".env non exclu", {}, (p) => { p.ecrire("src/total.js", "1;\n"); p.ecrire(".gitignore", "aidd_docs/tasks/realisation.json\n"); p.relireTache(); }, SUJET, /n'exclut pas \.env/],
    ["preuve absente", { commandes: "\n## Commandes du projet\n\n| Rôle | Commande |\n|---|---|\n| Tester | `node --test` |\n" }, (p) => { p.ecrire("src/total.js", "1;\n"); p.relireTache(); }, SUJET, /preuve: aucune/],
    ["sujet sans la tâche", {}, (p) => { p.ecrire("src/total.js", "1;\n"); p.relireTache(); }, { message: "feat: calcule" }, /porte la tâche/],
  ];
  for (const [nom, options, preparer, o, attendu] of cas) {
    const p = projet(options);
    commencer(p.racine, "US-001", "T1");
    preparer(p);
    const avant = p.lire(PLAN);
    const r = terminer(p.racine, "US-001", "T1", o);
    assert.equal(r.code, 1, nom);
    assert.match(r.texte, attendu, nom);
    assert.equal(p.lire(PLAN), avant, nom);
    assert.deepEqual(prets(p), [""], nom);
  }
});

const rapport = ({ severite = "🟡 Moyenne", decision = "corrigé", controle = "" } = {}) => `${REVUE}
## Constats

1. ${severite} : borne en dur — src/total.js:1 — nommer
2. 🔵 Basse : titre — src/total.js:2 — préciser

## Suite donnée aux constats

| Constat | Décision | Raison |
|---|---|---|
| 1 | ${decision} | vu |
| 2 | corrigé | le titre était faux |
${controle}`;

test("terminer : un constat corrigé attend sa relecture de contrôle ; écarté, reporté ou Basse, non", () => {
  const essai = (options) => {
    const p = projet({ revue: rapport(options) });
    commencer(p.racine, "US-001", "T1");
    p.ecrire("src/total.js", "1;\n");
    p.relireTache();
    return terminer(p.racine, "US-001", "T1", SUJET);
  };
  for (const severite of ["🔴 Critique", "🟠 Haute", "🟡 Moyenne"]) {
    const r = essai({ severite });
    assert.equal(r.code, 1, severite);
    assert.match(r.texte, /relecture de contrôle absente de .*T1-2026-01-02\.md : constat 1 corrigé/);
  }
  assert.equal(essai({ controle: "\n## Relecture de contrôle\n\n<!-- à remplir -->\n- **Verdict** : {{✅ Validé | ⚠️ À corriger}}\n" }).code, 1, "section laissée vide");
  assert.equal(essai({ controle: "\n## Relecture de contrôle\n\n- **Verdict** : ✅ Validé\n" }).code, 0);
  assert.equal(essai({ severite: "🔵 Basse" }).code, 0);
  assert.equal(essai({ decision: "écarté" }).code, 0);
});

test("terminer : un écart accepté s'écrit dans la ligne « Fichiers » et au journal", () => {
  const p = projet();
  commencer(p.racine, "US-001", "T1");
  p.ecrire("src/total.js", "1;\n"); p.ecrire("src/ancien.js", "2;\n"); p.relireTache();
  assert.equal(terminer(p.racine, "US-001", "T1", { ...SUJET, avec: ["src/ancien.js"] }).code, 1, "la raison est exigée");
  const r = terminer(p.racine, "US-001", "T1", { ...SUJET, avec: ["src/ancien.js"], ecart: "arrondi partagé" });
  assert.equal(r.code, 0, r.texte);
  assert.match(p.lire(PLAN), /à créer : `src\/total\.js` · à modifier : `src\/ancien\.js`/);
  assert.match(p.lire(PLAN), /écart : arrondi partagé/);
  assert.ok(prets(p).includes("src/ancien.js"));
});

test("terminer : une clé dans les fichiers préparés refuse le commit et rend le plan", () => {
  const p = projet();
  commencer(p.racine, "US-001", "T1");
  p.ecrire("src/total.js", `const cle = "sk_live_${"a1B2c3D4e5F6g7H8".repeat(2)}";\n`); p.relireTache();
  const r = terminer(p.racine, "US-001", "T1", SUJET);
  assert.equal(r.code, 1, r.texte);
  assert.match(p.lire(PLAN), /- \[~\] \*\*T1/);
});

test("terminer : la dernière tâche attend le README", () => {
  const p = projet();
  p.ecrire(PLAN, TEXTE_PLAN.replace("- [ ] **T2", "- [x] **T2")); p.git("commit", "-qam", "chore: plan");
  assert.match(commencer(p.racine, "US-001", "T1").texte, /derniere-tache: oui/);
  p.ecrire("src/total.js", "1;\n"); p.relireTache();
  assert.match(terminer(p.racine, "US-001", "T1", SUJET).texte, /complétez README\.md/);
  p.ecrire("README.md", "# Liste\n");
  assert.equal(terminer(p.racine, "US-001", "T1", SUJET).code, 0);
  assert.ok(prets(p).includes("README.md"));
});

test("relire et noter : le départ retrouvé par le journal, le travail en cours écrit, une ligne par remarque", () => {
  const p = projet();
  commencer(p.racine, "US-001", "T1");
  p.ecrire("src/total.js", "1;\n"); p.relireTache();
  terminer(p.racine, "US-001", "T1", SUJET);
  p.git("commit", "-q", "-m", SUJET.message);
  const depart = p.git("rev-parse", "--short", "HEAD^").stdout.trim();
  const r = relire(p.racine, "US-001");
  assert.match(r.texte, new RegExp(`depart: ${depart}`));
  assert.match(r.texte, /src\/total\.js/);
  assert.match(r.texte, /taches-restantes: T2/);
  assert.match(p.lire("aidd_docs/tasks/in-progress.md"), /\/pulse:spirc US-001/);
  assert.equal(noter(p.racine, "US-001", ["audit : bon", "a | b"]).code, 0);
  assert.match(p.lire(PLAN), /\| — \| — \| audit : bon \|\n.*\| a \\\| b \|/);
  assert.equal(noter(p.racine, "US-001", []).code, 1);
});

test("verrou : un sous-agent qui écrit ne libère pas les tests par `tache commencer`", () => {
  const p = projet();
  p.ecrire("src/total.test.js", "1;\n");
  figer(p.racine, ["src/total.test.js"]);
  const entree = { cwd: p.racine, tool_name: "Bash", tool_input: { command: "pulse-aidd tache commencer US-001 T2" } };
  assert.equal(figes.evaluer({ ...entree, agent_id: "a", agent_type: "pulse:implementer" })?.decision, "deny");
  assert.equal(figes.evaluer(entree), null);
});
