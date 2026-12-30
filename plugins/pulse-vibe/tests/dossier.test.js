// Tests de `pulse-aidd dossier` (scripts/dossier.js) et de `pulse-aidd avant-commit` (scripts/avant-commit.js) : ce
// qu'une commande lit en un seul appel, sans secret affiché et sans document coupé en silence.
// Lancer : node --test plugins/pulse-vibe/tests/dossier.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { dossier } = require(path.join(RACINE, "scripts", "dossier.js"));
const { avantCommit } = require(path.join(RACINE, "scripts", "avant-commit.js"));

const PLAN = (statut) => `# PLAN-SPEC-US-002\n\n**Statut** : validé\n- **Envoi** : à la fin\n\n## Tâches\n\n- [${statut}] **T7 – Ajouter** · US-002\n  - Fichiers : à créer : \`src/a.js\`\n`;

function projet(fichiers) {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-dossier-"));
  for (const [f, texte] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(racine, f)), { recursive: true });
    fs.writeFileSync(path.join(racine, f), texte);
  }
  const git = (...a) => spawnSync("git", ["-c", "user.name=Essai", "-c", "user.email=essai@example.com", ...a], { cwd: racine, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  return { racine, git };
}

const BASE = {
  ".gitignore": ".env\n",
  ".env": "CLE=valeur-privee\n",
  "docs/prd.md": "# PRD de test\n",
  "docs/technical.md": "# Technique de test\n",
  "aidd_docs/tasks/liste/US-001-voir.md": "# US-001 Voir la liste\n",
  "aidd_docs/tasks/liste/SPEC-US-001-voir.md": "# SPEC-US-001\n\n**Statut** : verrouillée\n",
  "aidd_docs/tasks/liste/PLAN-SPEC-US-002-ajouter.md": PLAN(" "),
  "src/index.js": "1;\n",
};

test("dossier : l'US, sa spec et les documents entiers ; les absents, les autres plans et la plus grande tâche", () => {
  const { racine } = projet(BASE);
  const s = dossier(racine, "US-001");
  for (const attendu of ["# US-001 Voir la liste", "# SPEC-US-001", "# PRD de test", "# Technique de test", "plus-grande-tache: T7", "PLAN-SPEC-US-002-ajouter.md", "src/index.js"]) assert.ok(s.includes(attendu), attendu);
  assert.match(s, /^absents: plan, .*docs\/brief\.md/m);
});

test("dossier : ni le nom ni le contenu d'un fichier d'environnement", () => {
  const { racine } = projet({ ...BASE, ".gitignore": "" });
  assert.doesNotMatch(dossier(racine, "US-001"), /valeur-privee|\.env/);
});

test("dossier : un document trop long est nommé à lire, jamais coupé", () => {
  const { racine } = projet({ ...BASE, "docs/prd.md": `# PRD de test\n${"mot ".repeat(9000)}` });
  const s = dossier(racine, "US-001");
  assert.match(s, /^à lire avec Read .*docs\/prd\.md/m);
  assert.doesNotMatch(s, /# PRD de test/);
  assert.ok(s.length < 30000);
});

test("dossier : une US sans fichier est dite absente", () => {
  const { racine } = projet(BASE);
  assert.match(dossier(racine, "US-009"), /^absents: fichier de l'US, spec, plan/m);
});

test("avant-commit : branche, modifications, .gitignore et tâche en cours avec sa relecture", () => {
  const { racine, git } = projet({ ...BASE, "aidd_docs/tasks/liste/PLAN-SPEC-US-002-ajouter.md": PLAN("~") });
  git("add", "docs/prd.md");
  git("remote", "add", "origin", "https://essai:jeton-prive@example.com/a.git");
  const s = avantCommit(racine);
  for (const attendu of [/^branche: main$/m, /\.env exclu$/m, /^\?\? src\/index\.js$/m, /^deja-prepare:\n.*prd\.md/m, /^us: US-002$/m, /^derniere-tache: oui$/m, /^tache: T7$/m, /^reprendre: examen$/m]) assert.match(s, attendu);
  assert.doesNotMatch(s, /jeton-prive|valeur-privee/);
});

test("avant-commit : un fichier d'environnement non exclu ou suivi est dit", () => {
  const { racine, git } = projet({ ...BASE, ".gitignore": "" });
  git("add", "-f", ".env");
  const s = avantCommit(racine);
  assert.match(s, /\.env non exclu$/m);
  assert.match(s, /^env-suivis: \.env$/m);
  assert.match(s, /^taches-en-cours: aucune$/m);
});

test("avant-commit : hors d'un dépôt Git", () => {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-dossier-"));
  assert.strictEqual(avantCommit(racine), "depot: absent");
});
