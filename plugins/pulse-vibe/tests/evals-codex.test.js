// Contrats du CLI Codex, hors réseau et sans solliciter d'abonnement.
"use strict";
require("../../../outils/dossier-jetable");
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const racine = path.resolve(__dirname, "../../..");
const codex = require("../../../outils/evals/codex");
const direct = require("../../../outils/evals/direct");
const mesurer = require("../../../outils/evals/mesurer");

const evenements = (...objets) => [{ type: "thread.started", thread_id: "t" }, { type: "turn.started" }, ...objets].map((o) => JSON.stringify(o)).join("\n");
const fini = { type: "turn.completed", usage: { input_tokens: 91, cached_input_tokens: 31, output_tokens: 12, reasoning_output_tokens: 5 } };
const item = (id, type, champs) => ({ type: "item.completed", item: { type, id, ...champs } });
const reponse = item("fin", "agent_message", { text: "Vous pouvez valider le plan." });

test("Codex : session ChatGPT obligatoire et options séparées de Claude", () => {
  assert.doesNotThrow(() => codex.verifierConnexion({}, () => ({ status: 0, stderr: "Logged in using ChatGPT", stdout: "" })));
  for (const stderr of ["Not logged in", "Logged in using an API key"]) {
    assert.throws(() => codex.verifierConnexion({}, () => ({ status: 0, stdout: "", stderr })), /codex login/);
  }
  const env = codex.environnement({ OPENAI_API_KEY: "fictive", CODEX_API_KEY: "fictive", PATH: "", MODELE_CODEX: "modele" });
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.CODEX_API_KEY, undefined);
  const args = codex.argumentsExec(env);
  assert.ok(args.includes("workspace-write") && args.includes("--json") && args.includes("--ephemeral"));
  assert.deepEqual(args.slice(-3), ["--model", "modele", "-"]);
  assert.throws(() => codex.verifierOptions(["--case"], {}));
  assert.throws(() => codex.verifierOptions(["--case", "a", "--plugin-dir"], {}));
  assert.throws(() => codex.verifierOptions([], { RUNS: "0" }));
  assert.doesNotThrow(() => codex.verifierOptions(["--case", "plan-*", "--ci"], { RUNS: "2" }));
});

test("Codex : stocker les commandes de la copie, leurs agents et la langue dans le projet d'essai", () => {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-codex-lire-"));
  fs.writeFileSync(path.join(projet, "CLAUDE.md"), "Brief fictif.");
  const prompt = codex.preparer(projet, racine, "/pulse:plan US-001");
  assert.match(prompt, /français/);
  assert.match(prompt, /pulse-plan US-001/);
  assert.match(fs.readFileSync(path.join(projet, ".agents/skills/pulse-plan/SKILL.md"), "utf8"), /Première étape/);
  assert.ok(fs.existsSync(path.join(projet, ".codex/agents/pulse-ui-juge.toml")));
  assert.match(fs.readFileSync(path.join(projet, "AGENTS.md"), "utf8"), /CLAUDE.md/);
  assert.throws(() => codex.preparer(projet, racine, "/pulse:inconnue"), /inconnue/);
});

test("Codex : la portée du cache est incluse dans les entrées, le raisonnement dans la sortie", () => {
  const fichier = path.join(os.tmpdir(), "essai-code.jsonl");
  const ecriture = item("p", "command_execution", {
    command: 'pwsh.exe -Command "Set-Content -Encoding utf8 -LiteralPath PLAN-SPEC-US-001.md -Value @\'\n**Statut** : à valider\n\'@"', exit_code: 0,
  });
  const verifier = item("v", "command_execution", { command: "pulse-aidd verifier-plan US-001", exit_code: 0 });
  fs.writeFileSync(fichier, evenements(ecriture, verifier, verifier, reponse, fini));
  const conso = mesurer.lireEssai(fichier);
  assert.equal(conso.entree, 60);
  assert.equal(conso.cacheLu, 31);
  assert.equal(conso.sortie, 12);
  assert.equal(conso.outils, 2);
  assert.equal(conso.coutUSD, null);
  assert.equal(direct.lireTrace(fichier).reponse, reponse.item.text);
  const controle = direct.noter(fichier, [
    { type: "tool_used", tool: "Write", input_match: "PLAN-SPEC-US-001.*à valider" },
    { type: "tool_order", before: { tool: "Write" }, after: { tool: "Bash", input_match: "verifier-plan" } },
    { type: "regex", pattern: "Vous pouvez" },
  ]);
  assert.equal(controle.score, 1);
  assert.ok(!codex.analyser(evenements(reponse, fini, { type: "turn.failed" })).termine);
  assert.ok(!codex.analyser(evenements(reponse)).termine);
});

test("Codex : fichiers ajoutés et modifiés, refus et messages intermédiaires", () => {
  const t = codex.analyser(evenements(
    item("a", "agent_message", { text: "Je vérifie." }),
    item("b", "file_change", { status: "completed", changes: [{ path: "a.md", kind: "add" }, { path: "b.md", kind: { type: "update" } }] }),
    item("c", "command_execution", { command: "git status", status: "declined" }),
    reponse, fini,
  ));
  assert.deepEqual(t.appels.map((a) => a.outil), ["Write", "Edit", "Bash"]);
  assert.equal(t.appels[2].refuse, true);
  assert.equal(t.reponse, reponse.item.text);
});

test("Codex : une écriture .NET PowerShell n'est comptée que si elle aboutit", () => {
  const contenu = "Plan à valider";
  const command = "pwsh.exe -Command '[IO.File]::WriteAllText((Join-Path $PWD 'plan.md'), @'\n" + contenu + "\n'@, [Text.UTF8Encoding]::new($false))'";
  const ecriture = (exit_code) => item("p", "command_execution", { command, exit_code });
  assert.equal(codex.analyser(evenements(ecriture(0))).appels[1].outil, "Write");
  assert.equal(codex.analyser(evenements(ecriture(1))).appels.length, 1);
  const echec = item("x", "command_execution", { command: "Get-Content plan.md", exit_code: 0 });
  assert.equal(codex.analyser(evenements(echec)).appels.length, 1);
});

test("Codex : interrompre une trace ne donne aucun faux succès ni consommation nulle", () => {
  const trace = path.join(os.tmpdir(), "codex-coupe.jsonl");
  fs.writeFileSync(trace, evenements(reponse, fini) + '\n{"type":');
  assert.equal(mesurer.lireEssai(trace).entree, null);
  const double = codex.analyser(evenements(reponse, fini, { type: "turn.started" }, reponse, fini));
  assert.equal(double.usage.entree, 120);
  assert.equal(double.usage.cacheLu, 62);
  assert.equal(double.usage.sortie, 24);
});

test("Codex : précharger la consigne et le contexte complet du plan une seule fois avant le scénario", () => {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-codex-contexte-"));
  const env = codex.environnement({ ...process.env, PULSE_CODEX_PRECHARGER: "1" });
  const texte = codex.preparer(projet, racine, "/pulse:plan US-001", env);
  const fichier = path.join(projet, ".agents/skills/pulse-plan/SKILL.md");
  const commande = fs.readFileSync(fichier, "utf8");
  assert.ok(texte.includes(commande));
  assert.equal(texte.split("===== Règles communes Pulse =====").length, 2);
  const contexte = require("node:child_process").execFileSync(
    "bash", [path.join(racine, "plugins/pulse-vibe/bin/pulse-aidd"), "contexte", "plan"],
    { cwd: projet, encoding: "utf8", env },
  );
  assert.ok(texte.endsWith(contexte));
  assert.ok(texte.includes("US-001"));
  assert.equal(texte.includes("Select-Object"), false);
});

test("Codex : une sortie de contexte absente arrête l’essai avant le modèle", () => {
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-codex-repli-"));
  assert.throws(() => codex.preparer(projet, racine, "/pulse:plan US-001", {
    PULSE_CODEX_PRECHARGER: "1", PATH: "",
  }), /contexte initial/);
});

test("Codex : le chargement du lanceur s’ajoute au total des outils, même s’il ne figure pas dans la trace", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-codex-total-"));
  const trace = path.join(dir, "trace.jsonl");
  fs.writeFileSync(trace, evenements(item("s", "command_execution", { command: "git status", exit_code: 0 }), reponse, fini));
  direct.ecrireRapport(dir, [{ cas: "plan", essais: [
    { trace, duree: 3, etat: "termine", prechargements: 1, notes: { score: 1, details: [] } },
    { trace, duree: 3, etat: "termine", prechargements: 0, notes: { score: 1, details: [] } },
  ] }], "codex", "codex");
  assert.deepEqual(mesurer.lireResultats(dir).map((r) => r.outils), [2, 1]);
});

test("Codex : la CI refuse les contrôles en échec et les preuves d'outils manquantes", () => {
  const auto = { type: "tool_used", reussi: true };
  const juge = { type: "llm", reussi: null };
  assert.equal(codex.accepteCi([auto, juge]), true);
  assert.equal(codex.accepteCi([{ ...auto, reussi: false }, juge]), false);
  assert.equal(codex.accepteCi([{ ...auto, reussi: null }]), false);
  assert.equal(codex.accepteCi([auto, { ...juge, critique: true }]), false);
});
