// `pulse-pile-next migration annuler` (scripts/migration.js) : retire les migrations générées depuis le dernier commit, rien d'autre.
// Lancer : node --test plugins/pulse-vibe-next/tests/migration.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const { annuler } = require("../scripts/migration.js");

const CLAUDE = "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n";
const ANCIEN = '{ "entries": [0] }\n';

function projet({ commit = true, sous = "" } = {}) {
  const depot = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-migration-"));
  const d = path.join(depot, sous);
  const ecrire = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  ecrire("CLAUDE.md", CLAUDE);
  ecrire("docs/technical.md", "**Pack de pile Pulse** : next\n");
  ecrire("drizzle/0000_debut.sql", "CREATE TABLE a (id int);\n");
  ecrire("drizzle/meta/0000_snapshot.json", "{}\n");
  ecrire("drizzle/meta/_journal.json", ANCIEN);
  git("init", "-q");
  git("config", "core.autocrlf", "false");
  if (commit) { git("add", "."); git("commit", "-qm", "depart"); }
  return { d, ecrire, git, lire: (f) => fs.readFileSync(path.join(d, f), "utf8"), la: (f) => fs.existsSync(path.join(d, f)) };
}

for (const sous of ["", "application"])
  test(`annule les migrations nouvelles et remet le registre, préparées pour un commit comprises${sous ? " (projet dans un sous-dossier)" : ""}`, () => {
    const p = projet({ sous });
    p.ecrire("drizzle/0001_a.sql", "ALTER TABLE a ADD b int;\n");
    p.ecrire("drizzle/meta/0001_snapshot.json", "{}\n");
    p.ecrire("drizzle/meta/_journal.json", '{ "entries": [0, 1, 2] }\n');
    p.ecrire("drizzle/notes.md", "à garder\n");
    p.ecrire("src/a.ts", "export {};\n");
    p.git("add", "drizzle/0001_a.sql", "drizzle/meta/_journal.json", "src/a.ts");
    const { code, texte } = annuler(p.d);
    assert.strictEqual(code, 0, texte);
    assert.match(texte, /^annulees: 1$/m);
    assert.match(texte, /^suite: npm run db:generate/m);
    assert.ok(!p.la("drizzle/0001_a.sql") && !p.la("drizzle/meta/0001_snapshot.json"));
    assert.ok(p.la("drizzle/0000_debut.sql") && p.la("drizzle/meta/0000_snapshot.json") && p.la("drizzle/notes.md"));
    assert.strictEqual(p.lire("drizzle/meta/_journal.json"), ANCIEN);
    assert.strictEqual(p.git("diff", "--cached", "--relative", "--name-only").trim(), "src/a.ts", "le reste de l'index ne bouge pas");
    const copie = path.join(p.d, /^copie: (.+)$/m.exec(texte)[1]);
    assert.match(fs.readFileSync(path.join(copie, "drizzle", "0001_a.sql"), "utf8"), /ADD b/);
    assert.match(fs.readFileSync(path.join(copie, "drizzle", "meta", "_journal.json"), "utf8"), /0, 1, 2/);
    assert.match(annuler(p.d).texte, /^annulees: 0$/m, "relancée : plus rien à faire");
  });

test("registre qui nomme un fichier disparu : remis, sans toucher aux migrations enregistrées, même modifiées", () => {
  const p = projet();
  p.ecrire("drizzle/meta/_journal.json", '{ "entries": [0, 3] }\n');
  p.ecrire("drizzle/0000_debut.sql", "modifiée\n");
  assert.match(annuler(p.d).texte, /^registre: remis/m);
  assert.strictEqual(p.lire("drizzle/meta/_journal.json"), ANCIEN);
  assert.strictEqual(p.lire("drizzle/0000_debut.sql"), "modifiée\n");
});

test("sans commit, rien ne change : code 1 et la raison", () => {
  const p = projet({ commit: false });
  const r = annuler(p.d);
  assert.strictEqual(r.code, 1);
  assert.match(r.texte, /aucun commit/);
  assert.ok(p.la("drizzle/0000_debut.sql"));
});

test("aucun garde-fou n'arrête la commande que le refus propose : ni celui du pack, ni celui du cœur", () => {
  const p = projet();
  const entree = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "pulse-aidd pile migration annuler" }, cwd: p.d });
  for (const plugin of ["pulse-vibe-next", "pulse-vibe"]) {
    const r = spawnSync(process.execPath, [path.join(__dirname, "..", "..", plugin, "scripts", "garde.js")], { input: entree, cwd: p.d, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: p.d } });
    assert.strictEqual(r.stdout.trim(), "", plugin);
  }
});
