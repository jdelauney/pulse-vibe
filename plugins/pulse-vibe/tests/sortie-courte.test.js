// Tests de la sortie courte des tests, contrôles et constructions (scripts/sortie-courte.js, hook PostToolUse Bash).
// Lancer : node --test plugins/pulse-vibe/tests/sortie-courte.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "sortie-courte.js");
const { estControle, vueCourte } = require(SCRIPT);

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-sortie-courte-"));

function projet({ pulse = true, technical = "" } = {}) {
  const d = fs.mkdtempSync(path.join(BASE, "proj-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "CLAUDE.md"), pulse ? "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n" : "# P\n");
  if (technical) {
    fs.mkdirSync(path.join(d, "docs"));
    fs.writeFileSync(path.join(d, "docs", "technical.md"), technical);
  }
  return d;
}

const LONGUE = [
  "RUN v3.2.0",
  ...Array.from({ length: 80 }, (_, i) => ` ✓ src/f${i}.test.ts (3 tests) 12ms`),
  " ⚠ src/lent.test.ts: warning: test lent",
  "",
  " Test Files  81 passed (81)",
  "      Tests  243 passed (243)",
  "   Duration  4.21s",
].join("\n");

const lancer = (d, commande, reponse) => {
  const r = spawnSync(process.execPath, [SCRIPT], {
    cwd: d,
    input: JSON.stringify({ cwd: d, hook_event_name: "PostToolUse", tool_name: "Bash", tool_input: { command: commande }, tool_response: reponse }),
    encoding: "utf8",
  });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stderr, "");
  return r.stdout ? JSON.parse(r.stdout) : null;
};

test("commandes reconnues : outils de test, de contrôle et de construction, et les commandes du projet ; jamais pulse-aidd", () => {
  const d = projet({ technical: "## Commandes du projet\n\n| Action | Commande |\n|---|---|\n| Tester | `node verifier-tout.js` |\n" });
  for (const c of ["npm test", "npm run build", "pnpm lint", "npx vitest run src/a.test.ts", "npx playwright test", "npx tsc --noEmit", "yarn typecheck", "bun run test:e2e", "python -m pytest -q", "next build", "node verifier-tout.js", "node verifier-tout.js --vite"])
    assert.ok(estControle(c, d), c);
  for (const c of ["git diff", "cat src/a.ts", "pulse-aidd tests --tout", "npm install", "node autre.js", "ls -la", "npm run dev"]) assert.ok(!estControle(c, d), c);
});

test("vue courte : rien sous 40 lignes ; au-delà, problèmes, bilan, dernières lignes et chemin du fichier complet", () => {
  assert.strictEqual(vueCourte("ok\n".repeat(40), "x"), null);
  const v = vueCourte(LONGUE, "/d/sortie.txt");
  assert.match(v, /^\[Sortie raccourcie par Pulse : 86 lignes\. La sortie complète est dans \/d\/sortie\.txt/);
  assert.match(v, /warning: test lent/);
  assert.match(v, /Tests {2}243 passed/);
  assert.doesNotMatch(v, /src\/f40\.test\.ts/);
  assert.ok(v.length < 1500, String(v.length));
  assert.match(vueCourte("x".repeat(5000), "c"), /Sortie raccourcie/);
});

test("hook : sortie longue d'un test réussi rangée dans le dossier Git, remplacée par la vue courte, autres champs gardés", () => {
  const d = projet();
  const s = lancer(d, "npx vitest run", { stdout: LONGUE, stderr: "", interrupted: false, isImage: false });
  const sortie = s.hookSpecificOutput.updatedToolOutput;
  assert.strictEqual(s.hookSpecificOutput.hookEventName, "PostToolUse");
  assert.strictEqual(sortie.interrupted, false);
  assert.strictEqual(sortie.stderr, "");
  const chemin = /est dans (\S+) :/.exec(sortie.stdout)[1];
  assert.ok(chemin.includes("/.git/pulse-sorties/"), chemin);
  assert.strictEqual(fs.readFileSync(chemin, "utf8"), LONGUE);
});

test("hook : laissé tel quel hors projet Pulse, pour une sortie courte, une autre commande, une clé secrète ou une réponse sans stdout", () => {
  const long = { stdout: LONGUE, stderr: "" };
  assert.strictEqual(lancer(projet({ pulse: false }), "npm test", long), null);
  assert.strictEqual(lancer(projet(), "npm test", { stdout: "3 passed", stderr: "" }), null);
  assert.strictEqual(lancer(projet(), "git log", long), null);
  assert.strictEqual(lancer(projet(), "npm test", { stdout: `${LONGUE}\nSTRIPE=sk_live_${"4eC39HqLyjWDarjtT1zdp7dc"}`, stderr: "" }), null);
  assert.strictEqual(lancer(projet(), "npm test", { stdout: LONGUE, interrupted: true }), null);
  assert.strictEqual(lancer(projet(), "npm test", "texte"), null);
});

test("hook : seules les 20 dernières sorties complètes sont gardées", () => {
  const d = projet();
  for (let i = 0; i < 23; i++) lancer(d, "npm test", { stdout: LONGUE, stderr: "" });
  const dossier = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-path", "pulse-sorties"], { cwd: d, encoding: "utf8" }).stdout.trim();
  assert.strictEqual(fs.readdirSync(dossier).length, 20);
});
