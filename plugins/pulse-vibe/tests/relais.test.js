// Tests du passage de relais après /clear ou compactage (scripts/relais.js, hooks SessionEnd, SessionStart, PreCompact).
// Lancer : node --test plugins/pulse-vibe/tests/relais.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "relais.js");
const { carte, finDeConversation, motsDeLaPersonne } = require(SCRIPT);
const { PART_RELAIS } = require("../scripts/texte-hook");

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-relais-test-"));
const NOTES = path.join(BASE, "notes");

function projet(pulse = true) {
  const d = fs.mkdtempSync(path.join(BASE, "proj-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "CLAUDE.md"), pulse ? "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n" : "# P\n");
  return d;
}

const user = (content, extra = {}) => ({ type: "user", message: { role: "user", content }, ...extra });
const assistant = (...content) => ({ type: "assistant", message: { role: "assistant", content } });
const outil = (name, input) => ({ type: "tool_use", name, input });

function transcription(d, lignes) {
  const f = path.join(d, `t-${Math.random().toString(36).slice(2)}.jsonl`);
  fs.writeFileSync(f, lignes.map((l) => (typeof l === "string" ? l : JSON.stringify(l))).join("\n") + "\n");
  return f;
}

const lancer = (d, mode, entree) => {
  const r = spawnSync(process.execPath, [SCRIPT, mode], { cwd: d, input: JSON.stringify({ cwd: d, ...entree }), encoding: "utf8", env: { ...process.env, PULSE_RELAIS_DIR: NOTES } });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stderr, "");
  return r.stdout;
};

const CONVERSATION = [
  user("<ide_opened_file>a.ts</ide_opened_file>Corrigez le calcul du total <system-reminder>bruit</system-reminder>"),
  user("<command-message>pulse:spirc</command-message>\n<command-name>/pulse:spirc</command-name>\n<command-args>US-002</command-args>"),
  user([{ type: "text", text: "Base directory for this skill: …" }], { isMeta: true }),
  user([{ type: "tool_result", content: "sortie" }]),
  assistant({ type: "text", text: "Je regarde." }, outil("Edit", { file_path: "src/a.ts" }), outil("Bash", { command: "npm test\n  -- --run" })),
  { type: "assistant", isSidechain: true, message: { content: [outil("Write", { file_path: "src/agent.ts" })] } },
  "ligne illisible",
  assistant(outil("Write", { file_path: "src/b.ts" }), outil("Edit", { file_path: "src/a.ts" }), outil("PowerShell", { command: "npm run lint" })),
  user("<command-name>/clear</command-name>"),
  assistant({ type: "text", text: "T3 terminée, tests verts." }),
];

test("fin de conversation : mots de la personne, dernière réponse, fichiers et commandes ; agents, méta et blocs ajoutés écartés", () => {
  const d = projet();
  const fin = finDeConversation(transcription(d, CONVERSATION));
  assert.deepStrictEqual(fin.dits, ["Corrigez le calcul du total", "/pulse:spirc US-002"]);
  assert.strictEqual(fin.reponse, "T3 terminée, tests verts.");
  assert.deepStrictEqual(fin.fichiers, ["src/b.ts", "src/a.ts"]);
  assert.deepStrictEqual(fin.commandes, ["npm test -- --run", "npm run lint"]);
});

test("mots de la personne : image signalée, notification de tâche retirée", () => {
  assert.strictEqual(motsDeLaPersonne([{ type: "text", text: "Voici" }, { type: "image" }]), "Voici [une image]");
  assert.strictEqual(motsDeLaPersonne("<task-notification><task-id>x</task-id></task-notification>"), "");
});

test("carte : sous sa part de texte, même avec une conversation longue ; vide quand rien n'est dit", () => {
  const d = projet();
  const lignes = [];
  for (let i = 0; i < 200; i++) lignes.push(user(`message ${i} ${"x".repeat(1000)}`), assistant({ type: "text", text: "y".repeat(5000) }, outil("Write", { file_path: `src/f${i}.ts` }), outil("Bash", { command: "z".repeat(500) })));
  const texte = carte(finDeConversation(transcription(d, lignes)), d, { transcription: "t.jsonl" });
  assert.ok(texte.length <= PART_RELAIS, String(texte.length));
  assert.match(texte, /message 199/);
  assert.strictEqual(carte({ dits: [], reponse: "", fichiers: [], commandes: [] }, d), "");
});

test("/clear : SessionEnd note la conversation, SessionStart clear redonne son fil une seule fois", () => {
  const d = projet();
  const t = transcription(d, CONVERSATION);
  assert.strictEqual(lancer(d, "--fin", { reason: "logout", transcript_path: t, session_id: "a" }), "");
  assert.strictEqual(lancer(d, "--debut", { source: "clear", session_id: "b" }), "", "rien de noté : rien à redonner");
  lancer(d, "--fin", { reason: "clear", transcript_path: t, session_id: "a" });
  const sortie = lancer(d, "--debut", { source: "clear", session_id: "b", transcript_path: path.join(d, "neuve.jsonl") });
  assert.match(sortie, /effacée par \/clear/);
  assert.match(sortie, /« \/pulse:spirc US-002 »/);
  assert.match(sortie, /Fichiers modifiés : src\/b\.ts, src\/a\.ts/);
  assert.ok(sortie.includes(t), "la transcription est citée pour y chercher un détail");
  assert.strictEqual(lancer(d, "--debut", { source: "clear", session_id: "c" }), "", "note consommée");
});

test("compactage : le fil de la conversation elle-même ; startup ou resume : rien", () => {
  const d = projet();
  const t = transcription(d, CONVERSATION);
  assert.match(lancer(d, "--debut", { source: "compact", transcript_path: t }), /avant sa compaction/);
  assert.strictEqual(lancer(d, "--debut", { source: "startup", transcript_path: t }), "");
  assert.strictEqual(lancer(d, "--debut", { source: "resume", transcript_path: t }), "");
});

test("PreCompact : résumé court demandé, seulement dans un projet Pulse ; entrée illisible : silencieux", () => {
  assert.match(lancer(projet(), "--compaction", { trigger: "auto" }), /résumé court, environ 1 500 jetons/);
  assert.strictEqual(lancer(projet(false), "--compaction", {}), "");
  const r = spawnSync(process.execPath, [SCRIPT, "--debut"], { cwd: projet(), input: "pas du json", encoding: "utf8", env: { ...process.env, PULSE_RELAIS_DIR: NOTES } });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(r.stdout, "");
});
