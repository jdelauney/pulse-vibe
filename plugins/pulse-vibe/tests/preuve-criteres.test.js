// Tests de `pulse-aidd preuve criteres` et `pulse-aidd preuve capture` (scripts/preuve-criteres.js) : la preuve critère
// par critère, calculée sans le modèle, et la date des captures.
// Lancer : node --test plugins/pulse-vibe/tests/preuve-criteres.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "preuve.js");
const { dispenses, intitules } = require(path.join(__dirname, "..", "scripts", "preuve-criteres.js"));
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-criteres-"));
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));

const git = (d, ...args) => {
  const r = spawnSync("git", args, { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout;
};
const ecrire = (d, f, contenu) => {
  fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
  fs.writeFileSync(path.join(d, f), contenu);
};
const preuve = (d, ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: d, encoding: "utf8" });

const US = `# US-003 – Facturer

## Critères d'acceptation

1. **Cas nominal** – **Étant donné** une facture, **lorsque** je la valide, **alors** son total s'affiche.
2. **Cas d'erreur** – **Étant donné** une ligne vide, **lorsque** je valide, **alors** un message s'affiche.
3. **Retard** – **Étant donné** une facture échue, **lorsque** j'ouvre la liste, **alors** elle est marquée en retard.
4. **Accès** – **Étant donné** un visiteur, **lorsque** il ouvre la page, **alors** il est redirigé.
5. **Export** – **Étant donné** une facture, **lorsque** je l'exporte, **alors** un fichier se télécharge.

## Hors périmètre de cette US

- rien à signaler
`;
const SPEC = `# Spec

## 6. Scénarios

\`\`\`gherkin
    @US-003-1 @unitaire
    Exemple: total de deux lignes
    @US-003-1 @unitaire
    Exemple: total avec remise
    @US-003-2 @bout-en-bout
    Exemple: ligne vide refusée
    @US-003-2 @manuel
    Exemple: message lisible sur téléphone
    @US-003-3 @manuel
    Exemple: facture en retard
\`\`\`
`;
const PLAN = `# Plan

## Tâches

- [x] **T1 – Calculer le total** · US-003
  - Vérification : US-003 critères 1 et 2
- [ ] **T2 – Liste** · US-003
  - Vérification : US-003 critère 3

Dispensé : critère 4 – l'accès est couvert par la recette connexion, déjà prouvée
`;
const TESTS = `test("US-003-1 – Total de deux lignes : 30 €", () => {});\ntest("US-003-1 – Total avec remise", () => {});\n`;

let n = 0;
function projet() {
  const d = path.join(BASE, `p-${++n}`);
  fs.mkdirSync(d);
  git(d, "init", "-q");
  git(d, "config", "user.email", "test@example.com");
  git(d, "config", "user.name", "Test");
  git(d, "config", "core.autocrlf", "false");
  ecrire(d, "tests.js", `console.log("# tests 2\\n# pass 2");\n`);
  ecrire(d, "src/facture.js", "module.exports = 1;\n");
  ecrire(d, "src/facture.test.js", TESTS);
  ecrire(d, "docs/technical.md", "# Technique\n\n## Commandes du projet\n\n| Action | Commande |\n|---|---|\n| Tester | `node tests.js` |\n| Contrôles automatiques | aucune |\n\n## Autre\n");
  ecrire(d, "aidd_docs/tasks/factures/US-003-facturer.md", US);
  ecrire(d, "aidd_docs/tasks/factures/SPEC-US-003-facturer.md", SPEC);
  ecrire(d, "aidd_docs/tasks/factures/PLAN-SPEC-US-003-facturer.md", PLAN);
  git(d, "add", "--", ".");
  git(d, "commit", "-q", "-m", "départ");
  return d;
}

test("criteres : chaque critère dit sa preuve (automatique, à essayer, dispensé, sans scénario)", () => {
  const d = projet();
  assert.strictEqual(preuve(d, "lancer", "--portee", "suite").status, 0);
  const r = preuve(d, "criteres", "US-003");
  assert.strictEqual(r.status, 0, r.stdout);
  const lignes = r.stdout.trim().split("\n");
  assert.strictEqual(lignes[0], "criteres: US-003 · preuve à jour, verte");
  assert.match(lignes[1], /^critere 1 \(Cas nominal\) · ✅ automatique · US-003-1 \(2 tests\)$/);
  assert.match(lignes[2], /^critere 2 \(Cas d'erreur\) · ❓ à essayer · scénario sans test US-003-2$/);
  assert.match(lignes[3], /^critere 3 \(Retard\) · ❓ à essayer · scénario manuel US-003-3$/);
  assert.match(lignes[4], /^critere 4 \(Accès\) · ➖ dispensé · l'accès est couvert/);
  assert.match(lignes[5], /^critere 5 \(Export\) · ❌ aucun scénario \(étiquette @US-003-5 dans la spec\)$/);
});

test("criteres : un fichier de code modifié rend la part automatique périmée, avec la relance ; un compte rendu non", () => {
  const d = projet();
  preuve(d, "lancer", "--portee", "suite");
  ecrire(d, "aidd_docs/tasks/factures/revues/T1.md", "# Rapport\n");
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 1 \(Cas nominal\) · ✅ automatique/);
  ecrire(d, "src/facture.js", "module.exports = 2;\n");
  const r = preuve(d, "criteres", "US-003").stdout;
  assert.match(r, /preuve périmée/);
  assert.match(r, /critere 1 \(Cas nominal\) · ⚠️ preuve périmée · US-003-1 \(2 tests\) · relancez : pulse-aidd preuve lancer --portee us US-003/);
  preuve(d, "lancer", "--portee", "suite", "--delai", "1200");
  const f = path.resolve(d, spawnSync("git", ["rev-parse", "--git-path", "pulse-preuve.json"], { cwd: d, encoding: "utf8" }).stdout.trim());
  const finie = fs.readFileSync(f, "utf8");
  fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(finie), interrompu: true, prevues: 2, ok: false }));
  fs.writeFileSync(path.join(path.dirname(f), "pulse-preuve-vie"), "");
  const pendant = preuve(d, "criteres", "US-003").stdout;
  assert.match(pendant, /^criteres: US-003 · preuve en cours$/m);
  assert.match(pendant, /critere 1 .* ⚠️ preuve en cours · .* · attendez sa fin/);
  fs.writeFileSync(f, finie);
  ecrire(d, "src/facture.js", "module.exports = 3;\n");
  assert.match(preuve(d, "criteres", "US-003").stdout, /--portee us US-003 --delai 1200 \(outil Bash : lancer en arrière-plan \(run_in_background\)\)/, "délai de plus de 600 s repris");
});

test("criteres --tache : seulement les critères de sa ligne « Vérification » ; sans preuve : aucune preuve", () => {
  const d = projet();
  const r = preuve(d, "criteres", "US-003", "--tache", "T1").stdout.trim().split("\n");
  assert.strictEqual(r[0], "criteres: US-003 T1 · preuve aucune");
  assert.strictEqual(r.length, 3);
  assert.match(r[1], /critere 1 .* ⚠️ aucune preuve/);
  assert.match(r[2], /critere 2 .* ❓ à essayer/);
  assert.match(preuve(d, "criteres", "US-003", "--tache", "T9").stdout, /tâche T9 introuvable/);
  assert.match(preuve(d, "criteres", "US-042").stdout, /aucun plan pour US-042/);
});

test("capture : une capture datée reste à jour tant que le code ne change pas ; ancienne ensuite, le critère est à revérifier", () => {
  const d = projet();
  ecrire(d, "aidd_docs/captures/US-003/T2-critere-3-ordinateur.png", "png");
  ecrire(d, "aidd_docs/captures/US-003/T2-critere-3-telephone.png", "png");
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 3 .* ❓ à essayer · scénario manuel US-003-3 · captures : 2 non datées/);
  const c = preuve(d, "capture", "aidd_docs/captures/US-003/T2-critere-3-ordinateur.png", "aidd_docs\\captures\\US-003\\T2-critere-3-telephone.png");
  assert.strictEqual(c.status, 0, c.stdout);
  assert.match(c.stdout, /2 captures datées/);
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 3 .* captures : 2 à jour/);
  ecrire(d, "aidd_docs/tasks/factures/revues/T2.md", "# Rapport\n");
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 3 .* captures : 2 à jour/, "un compte rendu ne change rien");
  ecrire(d, "src/facture.js", "module.exports = 3;\n");
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 3 .* ⚠️ captures d'un état précédent · à revérifier · scénario manuel US-003-3 · captures : 2 d'un état précédent/);
  assert.strictEqual(preuve(d, "capture", "aidd_docs/captures/US-003/absente.png").status, 1);
});

test("capture : deux dossiers de travail gardent chacun leurs dates", () => {
  const d = projet();
  const autre = path.join(BASE, `wt-${n}`);
  git(d, "worktree", "add", "-q", autre);
  ecrire(d, "aidd_docs/captures/US-003/T2-critere-3-ordinateur.png", "png");
  ecrire(autre, "aidd_docs/captures/US-003/T2-critere-3-ordinateur.png", "png");
  preuve(d, "capture", "aidd_docs/captures/US-003/T2-critere-3-ordinateur.png");
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 3 .* 1 à jour/);
  assert.match(preuve(autre, "criteres", "US-003").stdout, /critere 3 .* 1 non datée/);
});

test("lecteurs : dispenses du plan et intitulés des critères", () => {
  assert.deepStrictEqual([...dispenses("- Dispensé : critère 2 – déjà prouvé\nDispense: critere 5 - hors sujet\n")], [
    [2, "déjà prouvé"],
    [5, "hors sujet"],
  ]);
  assert.deepStrictEqual([...intitules(US)].slice(0, 2), [
    [1, "Cas nominal"],
    [2, "Cas d'erreur"],
  ]);
});

test("citationsActives : une étiquette portée par un test sauté ne compte pas (JS, Rust, Python) ; titre et commentaire actifs comptent", () => {
  const { citationsActives } = require(path.join(__dirname, "..", "scripts", "preuve-criteres.js"));
  const motif = /US-003-1(?!\d)/g;
  assert.strictEqual(citationsActives("it('US-003-1 – total', () => {});\ntest('US-003-1 – vide', () => {});\n", motif), 2);
  assert.strictEqual(citationsActives("it.skip('US-003-1 – total', () => {});\nxit('US-003-1 – b', () => {});\ntest.todo('US-003-1 – c');\n", motif), 0);
  assert.strictEqual(citationsActives("// US-003-1 – total\n#[test]\nfn total() {}\n", motif), 1, "Rust : commentaire au-dessus du test");
  assert.strictEqual(citationsActives("// US-003-1 – total\n#[test]\n#[ignore]\nfn total() {}\n", motif), 0, "Rust : test ignoré");
  assert.strictEqual(citationsActives("# US-003-1 – total\n@pytest.mark.skip\ndef test_total(): pass\n", motif), 0, "Python : test sauté");
  assert.strictEqual(citationsActives("it('US-003-10 – autre', () => {});\n", motif), 0, "US-003-10 n'est pas US-003-1");
});

test("criteres : avec le rapport de chaque test (PULSE_RAPPORT_TESTS), seul un test réussi dans le lancement prouve son scénario", () => {
  const d = projet();
  // Un faux outil de test qui écrit le rapport au format de Jest et Vitest : US-003-1 ignoré, US-003-2 réussi par son describe.
  const rapport = {
    testResults: [
      {
        assertionResults: [
          { fullName: "US-003-1 – Total de deux lignes : 30 €", status: "skipped" },
          { fullName: "Factures US-003-2 – ligne vide refusée", title: "ligne vide refusée", status: "passed" },
        ],
      },
    ],
  };
  ecrire(d, "tests.js", `const fs = require("fs");\nif (process.env.PULSE_RAPPORT_TESTS) fs.writeFileSync(process.env.PULSE_RAPPORT_TESTS, ${JSON.stringify(JSON.stringify(rapport))});\nconsole.log("# tests 2\\n# pass 1");\n`);
  git(d, "add", "--", ".");
  git(d, "commit", "-q", "-m", "rapport");
  assert.strictEqual(preuve(d, "lancer", "--portee", "suite").status, 0);
  const lignes = preuve(d, "criteres", "US-003").stdout.trim().split("\n");
  assert.match(lignes[1], /^critere 1 \(Cas nominal\) · ❓ à essayer · test ignoré ou étiquette hors du titre US-003-1$/);
  assert.match(lignes[2], /^critere 2 \(Cas d'erreur\) · ✅ automatique · US-003-2 \(1 test\)$/, "réussi par le titre de son describe, que la lecture des fichiers ne voit pas");
  assert.ok(!fs.existsSync(path.join(d, ".git", "pulse-tests.json")), "rapport effacé après lecture");
});

test("criteres : une commande « Tester » sans rapport garde la lecture des titres", () => {
  const d = projet();
  preuve(d, "lancer", "--portee", "suite");
  assert.match(preuve(d, "criteres", "US-003").stdout, /critere 1 \(Cas nominal\) · ✅ automatique · US-003-1 \(2 tests\)/);
});
