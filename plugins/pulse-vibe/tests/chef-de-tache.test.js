// Le chef de tâche (agents/task-lead.md, skills/spirc/references/boucle-chef.md) : quand il sert, ce qu'il a le droit de faire,
// et un bilan que la conversation principale sait lire.
// Lancer : node --test plugins/pulse-vibe/tests/chef-de-tache.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const lire = (...p) => fs.readFileSync(path.join(RACINE, ...p), "utf8");
const { boucleDe } = require(path.join(RACINE, "scripts", "realisation.js"));
const CHEF = lire("agents", "task-lead.md");
const BOUCLE = lire("skills", "spirc", "references", "boucle-chef.md");
const CAS = { commande: "spirc", rythme: "complet", autonome: true, devant: false, serie: false };

test("boucle : le chef pour une US autonome en rythme complet dans Claude Code, la conversation partout ailleurs", () => {
  const claude = { CLAUDECODE: "1" };
  assert.strictEqual(boucleDe(CAS, claude), "chef");
  assert.strictEqual(boucleDe(CAS, {}), "directe", "autre outil que Claude Code");
  assert.strictEqual(boucleDe(CAS, { ...claude, PULSE_CHEF_OFF: "1" }), "directe");
  for (const autre of [{ autonome: false }, { rythme: "rapide" }, { devant: true }, { serie: true }, { commande: "implement" }])
    assert.strictEqual(boucleDe({ ...CAS, ...autre }, claude), "", JSON.stringify(autre));
});

test("realisation debut : répond qui mène les tâches, le garde au marqueur et au rappel", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-chef-"));
  const lancer = (env, ...args) => spawnSync(process.execPath, [path.join(RACINE, "scripts", "realisation.js"), ...args], { cwd: d, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "", CLAUDECODE: "", PULSE_CHEF_OFF: "", ...env } }).stdout;
  const debut = ["debut", "US-003", "--commande", "spirc", "--rythme", "complet", "--autonome"];
  assert.match(lancer({ CLAUDECODE: "1" }, ...debut), /^boucle: chef$/m);
  assert.match(lancer({}), /^boucle: chef$/m);
  assert.match(require(path.join(RACINE, "scripts", "realisation.js")).rappel(d), /spirc\/boucle-chef\.md/);
  assert.match(lancer({}, ...debut), /^boucle: directe$/m);
  assert.doesNotMatch(lancer({ CLAUDECODE: "1" }, ...debut, "--serie"), /boucle/);
  assert.doesNotMatch(lancer({}), /^boucle:/m);
});

test("le chef lance des assistants, n'écrit pas de code et ne commite pas ; le verrou des tests figés lui reste ouvert", () => {
  assert.match(CHEF, /^tools: Agent, Read, Write, Edit, Grep, Glob, Bash$/m);
  assert.match(CHEF, /^model: sonnet$/m);
  assert.match(CHEF, /Your own writes stay in `aidd_docs\/tasks\/`/);
  assert.match(CHEF, /\*\*The caller commits\.\*\*/);
  for (const [, agent] of CHEF.matchAll(/`pulse:([a-z-]+)`/g)) assert.ok(fs.existsSync(path.join(RACINE, "agents", `${agent}.md`)), agent);
  assert.ok(!require(path.join(RACINE, "scripts", "fin-de-tour.js")).AGENTS_QUI_ECRIVENT.includes("task-lead"));
});

test("le chef garde un contexte court : une étape par message, les références au besoin seulement, chaque contrôle présent", () => {
  assert.ok(CHEF.length < 8000, `${CHEF.length} caractères`);
  assert.match(CHEF, /as \*\*one\*\* message/);
  assert.doesNotMatch(CHEF, /pulse-aidd reference [^`]*(boucle|deleguer|regles-taches|regles-relecture|examen|filet)\.md/, "ces règles tiennent dans ses étapes");
  for (const controle of ["rouge attendu", "vert attendu", "tests-figes figer", "pulse:reviewer", "pulse:verifier", "Control review", "tache terminer"]) assert.ok(CHEF.includes(controle), controle);
  assert.match(BOUCLE, /commit of a task and the launch of the next task lead leave in \*\*one\*\* message/);
});

test("bilan : chaque résultat du chef a sa suite, et chaque ligne citée par la boucle existe dans le bilan", () => {
  const forme = CHEF.slice(CHEF.lastIndexOf("```\nRESULTAT"));
  const resultats = /RESULTAT: ([^\n]+)/.exec(forme)[1].split("|").map((r) => r.trim());
  assert.deepStrictEqual(resultats, ["pret", "decision", "bloque", "aide", "indisponible"]);
  for (const r of resultats) assert.match(BOUCLE, new RegExp(`^\\| \`${r}\` \\|`, "m"), r);
  const lignes = [...forme.matchAll(/^([A-Z-]+):/gm)].map((m) => m[1]);
  for (const cite of ["COMMIT", "POURQUOI", "DECISION", "FICHIERS", "CHOIX", "A-RETENIR", "A-SIGNALER"]) {
    assert.ok(lignes.includes(cite), cite);
    assert.ok(BOUCLE.includes(cite), `boucle-chef.md : ${cite}`);
  }
});

test("autorisations : ce que le chef lance est autorisé dans le projet, les autorisations du skill ne lui parvenant pas", () => {
  const source = lire("scripts", "autorisations.js");
  for (const c of ["tache *", "realisation *", "revue *", "reference *", "tests-figes *", "preuve *", "modele *"]) assert.ok(source.includes(`"${c}"`), c);
});
