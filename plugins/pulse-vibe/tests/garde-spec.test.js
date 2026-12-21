// Tests du garde-fou des specs validées (scripts/garde-spec.js, appelé par garde.js).
// Lancer : node --test plugins/pulse-vibe/tests/garde-spec.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const { evaluer, apres, seulStatutRemplace } = require("../scripts/garde-spec");
const HOOK = path.join(__dirname, "..", "scripts", "garde.js");

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-garde-spec-"));
process.env.PULSE_DOCUMENTS_DIR = path.join(BASE, "documents");
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));
fs.mkdirSync(path.join(BASE, ".git"));
fs.writeFileSync(path.join(BASE, "CLAUDE.md"), "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n");
const DOSSIER = path.join(BASE, "aidd_docs", "tasks", "groupe");
fs.mkdirSync(DOSSIER, { recursive: true });

const SPEC = (statut) => `# Spec – US-001\n\n**Statut** : ${statut}\n\n## 1. Intention\n\nAjouter un article.\n`;
let n = 0;
function spec(contenu, nom = `SPEC-US-00${++n}-ajouter.md`) {
  const f = path.join(DOSSIER, nom);
  fs.writeFileSync(f, contenu);
  return f;
}
const edit = (f, old_string, new_string, extra = {}) => ({ tool_name: "Edit", tool_input: { file_path: f, old_string, new_string, ...extra }, cwd: BASE });

test("spec verrouillée modifiée : accord demandé, en mots simples", () => {
  const f = spec(SPEC("verrouillée le 2026-12-01"));
  const d = evaluer(edit(f, "Ajouter un article.", "Ajouter deux articles."));
  assert.strictEqual(d.decision, "ask");
  assert.match(d.raison, /spec validée/);
  assert.match(d.raison, new RegExp(path.basename(f)));
  assert.doesNotMatch(d.raison, /aidd_docs/);
});

test("spec en brouillon, fichier absent, autre fichier : rien", () => {
  assert.strictEqual(evaluer(edit(spec(SPEC("brouillon")), "Ajouter un article.", "Autre.")), null);
  assert.strictEqual(evaluer({ tool_name: "Write", tool_input: { file_path: path.join(DOSSIER, "SPEC-US-099-neuve.md"), content: SPEC("brouillon") }, cwd: BASE }), null);
  const plan = path.join(DOSSIER, "PLAN-SPEC-US-001-ajouter.md");
  fs.writeFileSync(plan, SPEC("verrouillée le 2026-12-01"));
  assert.strictEqual(evaluer(edit(plan, "Ajouter un article.", "Autre.")), null);
  const ailleurs = path.join(BASE, "docs", "SPEC-US-001-x.md");
  fs.mkdirSync(path.dirname(ailleurs), { recursive: true });
  fs.writeFileSync(ailleurs, SPEC("verrouillée le 2026-12-01"));
  assert.strictEqual(evaluer(edit(ailleurs, "Ajouter un article.", "Autre.")), null);
});

test("seule la ligne Statut passe à « remplacée par » : rien ; passage au brouillon : accord demandé", () => {
  const f = spec(SPEC("verrouillée le 2026-12-01"));
  assert.strictEqual(evaluer(edit(f, "verrouillée le 2026-12-01", "remplacée par US-007 le 2026-12-07")), null);
  assert.strictEqual(evaluer(edit(f, "verrouillée le 2026-12-01", "brouillon")).decision, "ask");
  assert.strictEqual(seulStatutRemplace(SPEC("verrouillée le 2026-12-01"), SPEC("remplacée par US-007 le 2026-12-07").replace("un article", "deux articles")), false);
});

test("Write qui remplace tout le fichier, MultiEdit, fins de ligne CRLF et BOM", () => {
  const f = spec(`﻿${SPEC("verrouillée le 2026-12-01").replace(/\n/g, "\r\n")}`);
  assert.strictEqual(evaluer({ tool_name: "Write", tool_input: { file_path: f, content: SPEC("verrouillée le 2026-12-01").replace("un article", "deux") }, cwd: BASE }).decision, "ask");
  assert.strictEqual(evaluer({ tool_name: "Write", tool_input: { file_path: f, content: SPEC("verrouillée le 2026-12-01") }, cwd: BASE }), null, "contenu identique");
  const multi = { tool_name: "MultiEdit", tool_input: { file_path: f, edits: [{ old_string: "verrouillée le 2026-12-01", new_string: "remplacée par US-009 le 2026-12-07" }] }, cwd: BASE };
  assert.strictEqual(evaluer(multi), null);
  multi.tool_input.edits.push({ old_string: "Ajouter un article.", new_string: "Autre." });
  assert.strictEqual(evaluer(multi).decision, "ask");
});

test("modification introuvable (l'outil échouera seul), chemin relatif, désactivation", () => {
  const f = spec(SPEC("verrouillée le 2026-12-01"));
  assert.strictEqual(evaluer(edit(f, "absent", "x")), null);
  const relatif = path.relative(BASE, f);
  assert.strictEqual(evaluer(edit(relatif, "Ajouter un article.", "Autre.")).decision, "ask");
  process.env.PULSE_GARDE_SPEC_OFF = "1";
  try {
    assert.strictEqual(evaluer(edit(f, "Ajouter un article.", "Autre.")), null);
  } finally {
    delete process.env.PULSE_GARDE_SPEC_OFF;
  }
  assert.strictEqual(apres({ tool_name: "Edit", tool_input: { old_string: "a", new_string: "b", replace_all: true } }, "a a"), "b b");
});

test("par le point d'entrée garde.js : décision « ask » en sortie du hook", () => {
  const f = spec(SPEC("verrouillée le 2026-12-01"));
  const r = spawnSync("node", [HOOK], { input: JSON.stringify(edit(f, "Ajouter un article.", "Autre.")), encoding: "utf8", env: { ...process.env } });
  assert.strictEqual(r.status, 0);
  assert.strictEqual(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "ask");
});
