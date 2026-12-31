// Tests des garde-fous en panne (panne.js) : « je n'ai pas pu vérifier » se dit, et ne vaut jamais « rien à signaler ».
// Lancer depuis la racine du dépôt : node --test plugins/pulse-vibe/tests/panne.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPTS = path.join(__dirname, "..", "scripts");
const PACK = path.join(__dirname, "..", "..", "pulse-vibe-next", "scripts");
const { decider, GARDES } = require("../scripts/garde");
const { panne, aRisque, recentes } = require("../scripts/panne");
const SECRET = ["sk", "test", "4eC39HqLyjWDarjtT1zdp7dc"].join("_");

function projet(claude = "# Projet\n\n<!-- pulse_profil:debut -->\n") {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-panne-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "CLAUDE.md"), claude);
  return d;
}
const bash = (command, cwd, session_id = "s1") => ({ tool_name: "Bash", tool_input: { command }, cwd, session_id });
const journal = (d) => fs.readFileSync(path.join(d, ".git", "pulse-pannes.jsonl"), "utf8");
const casse = (nom) => [nom, () => { throw new SyntaxError(`illisible : ${SECRET}`); }];

/** Lance un hook dont un module du cœur plante : le module est remplacé avant le chargement. */
function lancer(script, entree, module, remplacement) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-casse-"));
  const avant = path.join(d, "avant.js");
  const cible = JSON.stringify(path.join(path.dirname(script), module));
  fs.writeFileSync(avant, `const m = require(${cible}); Object.assign(m, ${remplacement});`);
  const r = spawnSync(process.execPath, ["-r", avant, script], { input: typeof entree === "string" ? entree : JSON.stringify(entree), cwd: entree.cwd, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout) : null;
}

test("chaque garde-fou de garde.js rend une panne quand il plante, jamais null", () => {
  for (const [module, dossier] of [...GARDES.map((m) => [m, SCRIPTS]), ["./garde", PACK]]) {
    const rendues = ["Bash", "Write"].map((outil) => {
      const entree = { tool_name: outil, cwd: os.tmpdir(), get tool_input() { throw new SyntaxError(SECRET); } };
      const { evaluer } = require(path.join(dossier, module));
      const r = evaluer(entree);
      if (r === null) return false; // outil que ce garde-fou ne regarde pas
      assert.ok(r.panne && r.panne.garde, `${module} (${outil})`);
      assert.strictEqual(r.panne.erreur, "SyntaxError");
      assert.ok(!JSON.stringify(r).includes(SECRET));
      return true;
    });
    assert.ok(rendues.some(Boolean), `${module} : une panne passe pour « rien à signaler »`);
  }
});

test("panne des secrets : accord demandé avant un appel à risque, à chaque fois ; ailleurs, un message puis plus rien", () => {
  const d = projet();
  const g = [casse("garde-secrets")];
  for (let i = 0; i < 2; i++) assert.strictEqual(decider(bash("git commit -m x", d), d, g).hookSpecificOutput.permissionDecision, "ask");
  const e = projet();
  const premiere = decider(bash("ls", e), e, g);
  assert.match(premiere.systemMessage, /contrôle en panne, des secrets/);
  assert.match(premiere.hookSpecificOutput.additionalContext, /n'a rien vérifié/);
  assert.strictEqual(premiere.hookSpecificOutput.permissionDecision, undefined, "l'appel suit les autorisations habituelles");
  assert.strictEqual(decider(bash("ls", e), e, g), null);
  assert.ok(decider(bash("ls", e, "s2"), e, g).systemMessage, "une autre session est prévenue");
});

test("panne d'un autre garde-fou : jamais de demande d'accord ; un refus et une demande des autres l'emportent", () => {
  const d = projet();
  assert.ok(decider(bash("git push", d), d, [casse("paquets")]).systemMessage);
  const refus = decider(bash("git push", d), d, [casse("garde-secrets"), ["x", () => ({ decision: "deny", raison: "non" })]]);
  assert.strictEqual(refus.hookSpecificOutput.permissionDecision, "deny");
  assert.strictEqual(refus.hookSpecificOutput.permissionDecisionReason, "non");
});

test("commande réécrite : gardée avec une panne sans risque, jamais accordée avec une panne à risque", () => {
  const d = projet();
  const reecrite = (commande) => ["garde-commandes", () => ({ decision: "allow", commande, contexte: "c" })];
  const r = decider(bash("x | head", d), d, [reecrite("x"), casse("garde-secrets")]);
  assert.deepStrictEqual([r.hookSpecificOutput.permissionDecision, r.hookSpecificOutput.updatedInput.command, Boolean(r.systemMessage)], ["allow", "x", true]);
  const s = decider(bash("cat .env | head", d), d, [reecrite("cat .env"), casse("garde-secrets")]);
  assert.strictEqual(s.hookSpecificOutput.permissionDecision, "ask");
});

test("le journal ne garde ni commande, ni contenu, ni message, ni dossier du poste ; il reste court", () => {
  const d = projet();
  try {
    JSON.parse(`${SECRET} {`);
  } catch (e) {
    decider(bash(`git add ${SECRET}`, d), d, [["garde-secrets", () => panne("garde-secrets", e)]]);
  }
  decider(bash(`echo ${SECRET}`, d), d, [casse("paquets")]);
  const texte = journal(d);
  assert.ok(!texte.includes(SECRET) && !texte.includes("illisible") && !texte.includes("git add"));
  assert.ok(!/[\\/]/.test(texte.replace(/\\n/g, "")), texte);
  assert.match(texte, /"lieu":"panne\.test\.js:\d+"/);
  for (let i = 0; i < 60; i++) decider(bash("ls", d, `n${i}`), d, [casse("paquets")]);
  assert.strictEqual(journal(d).trim().split("\n").length, 50);
});

test("aRisque : secrets, Git, suppression, mise en ligne ; pas une lecture ordinaire", () => {
  const e = (tool_name, tool_input) => aRisque({ tool_name, tool_input });
  for (const c of ["cat .env", "git -C x commit -m y", "rm -rf dist", "Remove-Item a", "npm publish", "vercel deploy", "x --force"]) assert.ok(e("Bash", { command: c }), c);
  for (const c of ["ls -la", "git status", "npm test", "node form.js"]) assert.ok(!e("Bash", { command: c }), c);
  assert.ok(e("Write", { file_path: "a.js", content: `const k = "${SECRET}"` }));
  assert.ok(e("MultiEdit", { file_path: "a.js", edits: [{ new_string: SECRET }] }));
  assert.ok(!e("Write", { file_path: "a.js", content: "const total = prix * quantite;" }));
  assert.ok(e("Read", { file_path: "/p/.env.local" }) && !e("Read", { file_path: "/p/a.js" }));
});

test("hook garde.js : un module qui plante ; entrée illisible dite dans un projet Pulse seulement", () => {
  const d = projet();
  const hook = path.join(SCRIPTS, "garde.js");
  const jette = "{ evaluer() { throw new TypeError('x'); } }";
  assert.strictEqual(lancer(hook, bash("git push", d), "garde-secrets", jette).hookSpecificOutput.permissionDecision, "ask");
  const ailleurs = projet("# Sans Pulse\n");
  assert.strictEqual(lancer(hook, bash("git push", ailleurs), "garde-secrets", jette), null);
  const illisible = (cwd) => spawnSync(process.execPath, [hook], { input: "pas du json", cwd, encoding: "utf8" }).stdout;
  assert.match(illisible(d), /systemMessage/);
  assert.strictEqual(illisible(ailleurs), "");
});

test("fin de tour : un contrôle qui plante est dit, les autres continuent, la fin du tour n'est pas retenue par lui", () => {
  const d = projet();
  const env = { ...process.env };
  const ecrire = (nom, contenu) => {
    fs.writeFileSync(path.join(d, nom), contenu);
    spawnSync(process.execPath, [path.join(SCRIPTS, "apres-ecriture.js")], { input: JSON.stringify({ hook_event_name: "PostToolUse", tool_name: "Write", tool_input: { file_path: path.join(d, nom) }, cwd: d, session_id: "f1" }), cwd: d, env, encoding: "utf8" });
  };
  const fin = () => lancer(path.join(SCRIPTS, "fin-de-tour.js"), { hook_event_name: "Stop", session_id: "f1", cwd: d }, "defauts", "{ constats() { throw new TypeError('x'); } }");
  ecrire("a.js", "const a = 1;\n");
  const r = fin();
  assert.match(r.systemMessage, /contrôle en panne, de fin de tour/);
  assert.strictEqual(r.decision, undefined);
  ecrire("b.js", `const k = "${SECRET}";\n`);
  assert.strictEqual(fin().decision, "block", "le contrôle des secrets tourne encore");
});

test("pulse-aidd pannes et l'état du projet les montrent ; la copie du pack est identique", () => {
  const d = projet();
  const lire = () => spawnSync(process.execPath, [path.join(SCRIPTS, "panne.js")], { cwd: d, encoding: "utf8" }).stdout.trim();
  assert.strictEqual(lire(), "pannes: aucune");
  decider(bash("ls", d), d, [casse("garde-secrets")]);
  assert.match(lire(), /^panne: \d{4}-\d{2}-\d{2} · contrôle des secrets · SyntaxError · panne\.test\.js:\d+ · Pulse \d+\.\d+\.\d+$/);
  assert.match(spawnSync(process.execPath, [path.join(SCRIPTS, "etat.js"), "--tableau"], { cwd: d, encoding: "utf8" }).stdout, /^pannes: 1$/m);
  fs.appendFileSync(path.join(d, ".git", "pulse-pannes.jsonl"), `${JSON.stringify({ date: "2020-01-01T00:00:00Z", garde: "paquets" })}\n`);
  assert.strictEqual(recentes(d).length, 1);
  assert.strictEqual(fs.readFileSync(path.join(PACK, "panne.js"), "utf8"), fs.readFileSync(path.join(SCRIPTS, "panne.js"), "utf8"));
});
