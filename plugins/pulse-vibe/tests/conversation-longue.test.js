// Tests de l'avis « conversation longue » (scripts/conversation-longue.js, appelé par sortie-courte.js).
// Lancer : node --test plugins/pulse-vibe/tests/conversation-longue.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const { SEUIL, avis } = require("../scripts/conversation-longue");
const HOOK = path.join(__dirname, "..", "scripts", "sortie-courte.js");
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-longue-"));
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));

let n = 0;
function transcription(jetons, ...apres) {
  const f = path.join(BASE, `t${n++}.jsonl`);
  const appel = (total, plus = {}) => JSON.stringify({ type: "assistant", ...plus, message: { usage: { input_tokens: 10, cache_read_input_tokens: total - 10, cache_creation_input_tokens: 0 } } });
  fs.writeFileSync(f, [appel(5000), appel(jetons), ...apres.map((a) => appel(...a)), '{"type":"user"}', ""].join("\n"));
  return f;
}
const entree = (command, transcript_path) => ({ tool_name: "Bash", tool_input: { command }, transcript_path });

test("fin de tâche ou d'US dans une longue conversation : une ligne ; sinon rien", () => {
  const longue = transcription(SEUIL + 40000);
  assert.match(avis(entree("pulse-aidd realisation etape T3 commit", longue)), /^conversation-longue: 190 000 jetons .*\/clear/);
  assert.match(avis(entree("cd app && pulse-aidd bilan US-003", longue)), /^conversation-longue/);
  for (const c of ["pulse-aidd realisation etape T3 examen", "pulse-aidd bilan", "git commit -m x"]) assert.strictEqual(avis(entree(c, longue)), null, c);
  assert.strictEqual(avis(entree("pulse-aidd bilan US-003", transcription(SEUIL - 1000))), null, "conversation courte");
  assert.strictEqual(avis(entree("pulse-aidd bilan US-003", undefined)), null, "sans transcription");
});

test("sans pause : rien entre deux tâches, la ligne à la fin de l'US", () => {
  const longue = transcription(SEUIL);
  assert.strictEqual(avis(entree("pulse-aidd realisation etape T3 commit", longue), true), null);
  assert.match(avis(entree("pulse-aidd bilan US-003", longue), true), /^conversation-longue/);
});

test("la taille est celle du dernier appel principal, sans les sous-agents", () => {
  assert.strictEqual(avis(entree("pulse-aidd bilan US-003", transcription(SEUIL, [20000]))), null, "après une compaction");
  assert.match(avis(entree("pulse-aidd bilan US-003", transcription(SEUIL, [20000, { isSidechain: true }]))), /^conversation-longue/);
});

test("hook : la ligne rejoint le contexte de Claude, dans un projet Pulse seulement", () => {
  const d = fs.mkdtempSync(path.join(BASE, "proj-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  const lancer = () => {
    const input = JSON.stringify({ ...entree("pulse-aidd bilan US-003", transcription(SEUIL)), cwd: d, hook_event_name: "PostToolUse", tool_response: { stdout: "ok", stderr: "" } });
    return spawnSync(process.execPath, [HOOK], { cwd: d, input, encoding: "utf8" }).stdout;
  };
  assert.strictEqual(lancer(), "");
  fs.writeFileSync(path.join(d, "CLAUDE.md"), "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n");
  assert.match(JSON.parse(lancer()).hookSpecificOutput.additionalContext, /^conversation-longue/);
});
