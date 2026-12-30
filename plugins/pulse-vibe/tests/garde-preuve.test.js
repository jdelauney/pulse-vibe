// Tests du garde-fou de la preuve avant le commit d'une tâche (scripts/garde-preuve.js, appelé par garde.js).
// Lancer : node --test plugins/pulse-vibe/tests/garde-preuve.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPTS = path.join(__dirname, "..", "scripts");
const { evaluer } = require("../scripts/garde-preuve");
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-garde-preuve-"));
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));

const lancer = (d, commande, ...args) => {
  const r = spawnSync(commande, args, { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
};
const ecrire = (d, f, contenu) => {
  fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
  fs.writeFileSync(path.join(d, f), contenu);
};
const PLAN = "aidd_docs/tasks/factures/PLAN-SPEC-US-003-facture.md";

/** Un projet Pulse avec une réalisation au rythme donné (sans : le profil de CLAUDE.md seulement). */
function projet(nom, { rythme = "complet", profil = "à choisir", technique = true } = {}) {
  const d = path.join(BASE, nom);
  fs.mkdirSync(d);
  lancer(d, "git", "init", "-q");
  lancer(d, "git", "config", "core.autocrlf", "false");
  ecrire(d, "CLAUDE.md", `# P\n\n<!-- pulse_profil:debut -->\n- **Rythme** : ${profil}\n<!-- pulse_profil:fin -->\n`);
  ecrire(d, "src/a.js", "module.exports = 1;\n");
  ecrire(d, "tests.js", 'console.log("# tests 2\\n# pass 2");\n');
  ecrire(d, PLAN, "# Plan\n");
  if (technique) ecrire(d, "docs/technical.md", "# T\n\n## Commandes du projet\n\n| Action | Commande |\n|---|---|\n| Tester | `node tests.js` |\n| Contrôles automatiques | aucune |\n");
  if (rythme) lancer(d, "node", path.join(SCRIPTS, "realisation.js"), "debut", "US-003", "--commande", "spirc", "--rythme", rythme);
  return d;
}
const prouver = (d, ...portee) => lancer(d, "node", path.join(SCRIPTS, "preuve.js"), "lancer", ...portee);
const commit = (cwd, command = 'git commit -m "feat(T3): ajouter la facture"', tool_name = "Bash") => evaluer({ tool_name, tool_input: { command }, cwd });

test("rythme complet : preuve absente, périmée ou rouge → accord demandé ; à jour et verte → passe", () => {
  const d = projet("complet");
  const r = commit(d);
  assert.strictEqual(r.decision, "ask");
  assert.match(r.raison, /T3[\s\S]*preuve: aucune[\s\S]*Refusez/);
  prouver(d);
  assert.strictEqual(commit(d), null);
  ecrire(d, PLAN, "# Plan\n\n- [x] T3\n");
  assert.strictEqual(commit(d), null, "le plan mis à jour ne périme pas la preuve");
  ecrire(d, "src/a.js", "module.exports = 2;\n");
  assert.match(commit(d).raison, /périmée.*src\/a\.js/);
  ecrire(d, "tests.js", "process.exit(1);\n");
  spawnSync("node", [path.join(SCRIPTS, "preuve.js"), "lancer"], { cwd: d });
  assert.match(commit(d).raison, /❌/);
});

test("les tests de l'US suffisent au commit d'une tâche ; toute la suite quand l'US est la dernière à finaliser", () => {
  const d = projet("us");
  ecrire(d, PLAN, "# Plan\n\n## Tâches\n\n- [~] **T3 – Facture**\n- [ ] **T4 – Export**\n");
  prouver(d, "--portee", "us", "US-003");
  assert.strictEqual(commit(d), null);
  ecrire(d, PLAN, "# Plan\n\n## Tâches\n\n- [~] **T3 – Facture**\n");
  assert.match(commit(d).raison, /toute la suite est due/);
  prouver(d, "--portee", "us", "US-003");
  assert.strictEqual(commit(d), null);
});

test("portée tâche : insuffisante, sauf filet limité noté au plan", () => {
  const d = projet("filet");
  prouver(d, "--portee", "tache", "tests.js");
  assert.match(commit(d).raison, /portée insuffisante/);
  ecrire(d, PLAN, "# Plan\n\n| T1 | filet limité aux tests de chaque tâche (suite > 2 min) |\n");
  assert.strictEqual(commit(d), null);
});

test("chaque forme du commit d'une tâche est lue", () => {
  const d = projet("formes");
  ecrire(d, "aidd_docs/message.txt", "fix(T3): corriger\n");
  for (const c of [
    'git add src/a.js && git commit -m "feat(T3): x" -m "Réf. : US-003"',
    "git commit -m \"$(cat <<'EOF'\nfeat(T3): x\n\nCorps.\nEOF\n)\"",
    "git commit -F aidd_docs/message.txt",
    "git commit --message='refactor(T12)!: x'",
    `git -C "${d.replace(/\\/g, "/")}" commit -m "feat(T3): x"`,
  ]) assert.strictEqual((commit(d, c) || {}).decision, "ask", c);
  assert.strictEqual(commit(d, "git commit -m 'feat(T3): x'", "PowerShell").decision, "ask");
});

test("passe sans question : autre commit, autre commande, rythme rapide ou à choisir, projet sans commandes, désactivé", () => {
  const d = projet("passe");
  for (const c of ['git commit -m "docs: mémoire"', 'git commit -m "docs(T3): plan"', 'git commit -m "test(T3): cas limites"', 'git commit --dry-run -m "feat(T3): x"', 'echo "git commit -m feat(T3): x"', "git log --grep 'feat(T3): commit'"])
    assert.strictEqual(commit(d, c), null, c);
  process.env.PULSE_GARDE_PREUVE_OFF = "1";
  try {
    assert.strictEqual(commit(d), null);
  } finally {
    delete process.env.PULSE_GARDE_PREUVE_OFF;
  }
  assert.strictEqual(commit(projet("rapide", { rythme: "rapide", profil: "complet" })), null, "la réalisation l'emporte sur le profil");
  assert.strictEqual(commit(projet("choisir", { rythme: null })), null);
  assert.strictEqual(commit(projet("sans-commandes", { technique: false })), null);
});

test("sans réalisation en cours, le profil « complet » suffit ; garde.js transmet la demande", () => {
  const d = projet("profil", { rythme: null, profil: "complet" });
  const r = spawnSync("node", [path.join(SCRIPTS, "garde.js")], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command: 'git commit -m "feat(T3): x"' }, cwd: d }), encoding: "utf8" });
  assert.strictEqual(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "ask");
});

test("les fichiers vides en lecture seule que pose le bac à sable de Claude Code ne périment pas la preuve", () => {
  const d = projet("bac-a-sable");
  prouver(d);
  ecrire(d, ".bashrc", "");
  fs.chmodSync(path.join(d, ".bashrc"), 0o444);
  assert.strictEqual(commit(d), null);
  ecrire(d, "src/vide.js", "");
  assert.match(commit(d).raison, /périmée.*src\/vide\.js/, "un fichier vide ordinaire compte");
});
