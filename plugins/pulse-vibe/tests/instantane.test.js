// Tests de l'instantané du début du tour (scripts/instantane.js) et du relevé des écritures sans Write ni Edit
// en fin de tour (scripts/fin-de-tour.js), et du rappel d'écrire avec Write ou Edit (scripts/sortie-courte.js).
// Lancer : node --test plugins/pulse-vibe/tests/instantane.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-instantane-"));
process.env.PULSE_TOURS_DIR = path.join(BASE, "etat");
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));
const instantane = require("../scripts/instantane");
const tour = require("../scripts/tour");

const SCRIPTS = path.join(__dirname, "..", "scripts");
const REGLE = "- Les montants s'écrivent en centimes. — Contrôle : interdit `parseFloat(` dans `src/`\n";
let n = 0;
const session = () => `i${++n}`;
const git = (d, ...args) => spawnSync("git", ["-c", "user.email=e@x", "-c", "user.name=e", ...args], { cwd: d, encoding: "utf8" });

function projet() {
  const d = fs.mkdtempSync(path.join(BASE, "proj-"));
  git(d, "init", "-q");
  ecrire(d, "CLAUDE.md", "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n");
  ecrire(d, "aidd_docs/memory/technical.md", `# Technique\n\n## Conventions propres au projet\n\n${REGLE}`);
  ecrire(d, "src/existant.js", "export const a = 1;\n");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "départ");
  return d;
}
function ecrire(d, f, contenu) {
  fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
  fs.writeFileSync(path.join(d, f), contenu);
}
const hook = (script, d, entree, args = []) => {
  const r = spawnSync("node", [path.join(SCRIPTS, script), ...args], { cwd: d, input: JSON.stringify({ cwd: d, ...entree }), encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
};
const debut = (d, e) => hook("instantane.js", d, { hook_event_name: "UserPromptSubmit", ...e }, ["--debut"]);
const fin = (d, e) => hook("fin-de-tour.js", d, { hook_event_name: "Stop", ...e });

test("changes : nouveau, modifié ; un fichier déjà modifié et resté identique reste dehors", () => {
  const d = projet();
  ecrire(d, "src/avant.js", "x\n");
  const avant = instantane.prendre(d);
  assert.deepStrictEqual(instantane.changes(d, avant), []);
  ecrire(d, "src/nouveau.js", "y\n");
  ecrire(d, "src/existant.js", "export const a = 2;\n");
  assert.deepStrictEqual(instantane.changes(d, avant), ["src/existant.js", "src/nouveau.js"]);
});

test("changes : fichiers d'un commit fait pendant le tour ; documents, essais et verrous de paquets dehors", () => {
  const d = projet();
  const avant = instantane.prendre(d);
  ecrire(d, "src/commite.js", "z\n");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "tâche");
  ecrire(d, "aidd_docs/tasks/e/PLAN.md", "# p\n");
  ecrire(d, ".pulse/essais/log.txt", "x\n");
  ecrire(d, "package-lock.json", "{}\n");
  assert.deepStrictEqual(instantane.changes(d, avant), ["src/commite.js"]);
});

test("changes : instantané partiel (trop de fichiers modifiés) → rien", () => {
  assert.deepStrictEqual(instantane.changes(projet(), { head: "", fichiers: {}, partiel: true }), []);
});

for (const [facon, ecrit] of [
  ["Edit (relevé de tour.js)", (d, e) => {
    ecrire(d, "src/prix.js", "export const p = parseFloat(x);\n");
    tour.noter({ ...e, tool_input: { file_path: path.join(d, "src/prix.js") } }, tour.racineGit(d));
  }],
  ["cat > (terminal)", (d) => spawnSync("sh", ["-c", "cat > src/prix.js <<'EOF'\nexport const p = parseFloat(x);\nEOF"], { cwd: d })],
  ["un script node (générateur)", (d) => spawnSync("node", ["-e", "require('fs').writeFileSync('src/prix.js','export const p = parseFloat(x);\\n')"], { cwd: d })],
  ["un commit pendant le tour", (d) => {
    ecrire(d, "src/prix.js", "export const p = parseFloat(x);\n");
    git(d, "add", "-A");
    git(d, "commit", "-q", "-m", "x");
  }],
]) {
  test(`fin de tour : même constat quand le défaut est écrit par ${facon}`, () => {
    const d = projet();
    const e = { session_id: session() };
    debut(d, e);
    ecrit(d, e);
    const r = fin(d, e);
    assert.strictEqual(r && r.decision, "block", JSON.stringify(r));
    assert.match(r.reason, /src\/prix\.js, ligne 1/);
  });
}

test("fin de tour : un défaut présent avant le tour, fichier inchangé → rien ; instantané retiré une fois le tour contrôlé", () => {
  const d = projet();
  ecrire(d, "src/ancien.js", "parseFloat(y)\n");
  const e = { session_id: session() };
  debut(d, e);
  ecrire(d, "src/propre.js", "export const b = 2;\n");
  assert.strictEqual(fin(d, e), null);
  assert.strictEqual(instantane.existe(e, tour.racineGit(d)), false);
});

test("garde.js : instantané pris au premier appel d'un sous-agent qui écrit, pas d'un agent qui relit", () => {
  const d = projet();
  const s = session();
  const appel = (agent_id, agent_type) =>
    hook("garde.js", d, { hook_event_name: "PreToolUse", session_id: s, agent_id, agent_type, tool_name: "Read", tool_input: { file_path: path.join(d, "src/existant.js") } });
  appel("a1", "pulse:implementer");
  appel("a2", "pulse:reviewer");
  const racine = tour.racineGit(d);
  assert.strictEqual(instantane.existe({ session_id: s, agent_id: "a1" }, racine), true);
  assert.strictEqual(instantane.existe({ session_id: s, agent_id: "a2" }, racine), false);
});

test("sortie-courte.js : rappel d'écrire avec Write ou Edit, une fois par agent", () => {
  const d = projet();
  const e = { hook_event_name: "PostToolUse", session_id: session(), agent_id: "a1", tool_name: "Bash", tool_input: { command: "cat > src/a.js <<'EOF'\nx\nEOF" }, tool_response: { stdout: "", stderr: "" } };
  const r = hook("sortie-courte.js", d, e);
  assert.match(r.hookSpecificOutput.additionalContext, /Write et Edit/);
  assert.strictEqual(hook("sortie-courte.js", d, e), null, "une seule fois");
  const autre = { ...e, agent_id: "a2", tool_input: { command: "npm test > .pulse/essais/log.txt" } };
  assert.strictEqual(hook("sortie-courte.js", d, autre), null, "fichier d'essai : pas de rappel");
});
