// Tests de la suite d'évaluations (outils/evals/cas/, hors du plugin publié, lancée par outils/evals/lancer.js) : chaque cas se charge et prépare son projet.
// Lancer : node --test plugins/pulse-vibe/tests/evals.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const EVALS = path.join(__dirname, "..", "..", "..", "outils", "evals", "cas");
const cas = fs.readdirSync(EVALS).filter((d) => fs.existsSync(path.join(EVALS, d, "prompt.md")));
const bash = spawnSync("bash", ["--version"]).error ? "bash absent" : false;

test("au moins trois cas, chacun avec un prompt, des vérifications et son script de préparation", () => {
  assert.ok(cas.length >= 3, cas.join(", "));
  for (const c of cas) {
    const dossier = path.join(EVALS, c);
    // Un cas essaie une commande Pulse (cœur ou pack Next). Hors commande : un cas étiqueté garde-fous essaie un
    // garde-fou, un cas étiqueté reprise ce qu'une conversation neuve retrouve dans les seuls fichiers du projet.
    const horsCommande = /^tags: \[[^\]]*\b(garde-fous|reprise)\b/m.test(fs.readFileSync(path.join(dossier, "case.yaml"), "utf8"));
    assert.match(fs.readFileSync(path.join(dossier, "prompt.md"), "utf8"), horsCommande ? /^---\n[\s\S]*?allowed_tools: \[[^\]]*\][\s\S]*?\n---\n\n\S/ : /^---\n[\s\S]*?allowed_tools: \[[^\]]*Skill[^\]]*\][\s\S]*?\n---\n\n\/pulse(-next)?:/, c);
    const graders = fs.readdirSync(path.join(dossier, "graders"));
    assert.ok(graders.length >= 2, `${c} : au moins deux vérifications`);
    for (const g of graders) assert.match(fs.readFileSync(path.join(dossier, "graders", g), "utf8"), /^---\ntype: (regex|tool_used|tool_not_used|tool_order|file_exists|command|llm)\n/, `${c}/${g}`);
    const yaml = fs.readFileSync(path.join(dossier, "case.yaml"), "utf8");
    assert.match(yaml, /^schema_version: "1\.1"$/m);
    assert.match(yaml, new RegExp(`^name: ${c}$`, "m"));
    const script = /scaffold_script: (\S+)/.exec(yaml)[1];
    assert.ok(fs.existsSync(path.join(dossier, script)), `${c} : ${script}`);
  }
});

test("chaque expression des vérifications (input_match, pattern) se compile, lue comme direct.js la lit", () => {
  const direct = require("../../../outils/evals/direct");
  for (const c of cas) {
    for (const v of direct.lireCas(path.join(EVALS, c)).verifications) {
      const motifs = [v.input_match, v.pattern, v.before && v.before.input_match, v.after && v.after.input_match].filter(Boolean);
      for (const m of motifs) assert.doesNotThrow(() => new RegExp(m, v.flags || ""), `${c}/${v.nom} : ${m}`);
    }
  }
});

test("chaque script de préparation crée son projet d'essai dans un dossier vide", { skip: bash }, () => {
  // design.sh (cas de /pulse:ui) appelle pulse-aidd : le bin/ du cœur passe en tête du PATH, comme dans lancer.js.
  const PATH = [path.join(__dirname, "..", "bin"), process.env.PATH].join(path.delimiter);
  for (const c of cas) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-eval-${c}-`));
    const r = spawnSync("bash", [path.join(EVALS, c, "projet.sh").split(path.sep).join("/")], { cwd: d, encoding: "utf8", env: { ...process.env, PATH, PULSE_EVAL_SANS_INSTALL: "1" } });
    assert.strictEqual(r.status, 0, `${c} : ${r.stderr}`);
    assert.match(fs.readFileSync(path.join(d, "CLAUDE.md"), "utf8"), /méthode Pulse/, c);
  }
});

test("le projet d'essai partagé attend le plan d'US-001", { skip: bash }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-eval-etat-"));
  spawnSync("bash", [path.join(EVALS, "_communs", "projet.sh").split(path.sep).join("/")], { cwd: d, encoding: "utf8" });
  const r = spawnSync(process.execPath, [path.join(__dirname, "..", "scripts", "etat.js"), "--sans-git"], { cwd: d, encoding: "utf8" });
  assert.match(r.stdout, /^prochaine: \/pulse:plan US-001$/m);
});

const OUTILS_EVALS = path.join(__dirname, "..", "..", "..", "outils", "evals");
const lanceur = require(path.join(OUTILS_EVALS, "lancer.js"));

test("le lanceur accorde les commandes dont les cas ont besoin, rien de plus", () => {
  const args = lanceur.argumentsEval("/tmp/x/pulse-vibe", {}, ["--case", "plan-controle"]);
  assert.strictEqual(args[2], "/tmp/x/pulse-vibe");
  const i = args.indexOf("--allow-tools");
  assert.deepStrictEqual(args.slice(i + 1, i + 6), ["Write", "Edit", "Bash(pulse-aidd *)", "Bash(git *)", "Bash(node *)"]);
  assert.ok(args.includes("--no-publish"));
  assert.deepStrictEqual(args.slice(args.indexOf("--runs"), args.indexOf("--runs") + 4), ["--runs", "1", "--max-cost-usd", "25"]);
  assert.deepStrictEqual(args.slice(-2), ["--case", "plan-controle"]);
  const reglees = lanceur.argumentsEval("/depot", { RUNS: "3", PLAFOND: "2" }, []);
  assert.deepStrictEqual(reglees.slice(reglees.indexOf("--runs"), reglees.indexOf("--runs") + 4), ["--runs", "3", "--max-cost-usd", "2"]);
});

test("le lanceur repère les liens symboliques de ~/.docker, que le bac à sable refuse", (t) => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-docker-"));
  fs.writeFileSync(path.join(d, "config.json"), "{}");
  assert.deepStrictEqual(lanceur.liensDocker(d), []);
  try {
    fs.symlinkSync(path.join(d, "config.json"), path.join(d, "features.json"));
  } catch (e) {
    return t.skip("liens symboliques non permis ici");
  }
  assert.deepStrictEqual(lanceur.liensDocker(d), ["features.json"]);
  assert.deepStrictEqual(lanceur.liensDocker(path.join(d, "absent")), []);
});

test("le lanceur assemble le cœur et les cas dans un dossier temporaire, puis range les rapports à part", () => {
  const racine = path.join(__dirname, "..", "..", "..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-evals-test-"));
  const plugin = lanceur.assembler(racine, EVALS, temp);
  assert.ok(fs.existsSync(path.join(plugin, ".claude-plugin", "plugin.json")));
  assert.ok(fs.existsSync(path.join(plugin, "evals", "plan-controle", "prompt.md")));
  assert.ok(!fs.existsSync(path.join(racine, "plugins", "pulse-vibe", "evals")), "les cas ne sont plus dans le plugin publié");
  fs.mkdirSync(path.join(plugin, "evals", "results", "2026-01-01"), { recursive: true });
  fs.writeFileSync(path.join(plugin, "evals", "results", "2026-01-01", "report.html"), "ok");
  const resultats = path.join(temp, "resultats");
  assert.deepStrictEqual(lanceur.rapatrier(plugin, resultats), ["2026-01-01"]);
  assert.strictEqual(fs.readFileSync(path.join(resultats, "2026-01-01", "report.html"), "utf8"), "ok");
  assert.deepStrictEqual(lanceur.rapatrier(path.join(temp, "vide"), resultats), []);
});

test("le lanceur : Windows passe par WSL2, macOS et Linux lancent directement, chacun ses outils", () => {
  assert.strictEqual(lanceur.strategie("win32"), "wsl");
  assert.strictEqual(lanceur.strategie("darwin"), "direct");
  assert.strictEqual(lanceur.strategie("linux"), "direct");
  assert.deepStrictEqual(lanceur.outilsRequis("linux"), ["claude", "git", "bwrap", "socat"]);
  assert.deepStrictEqual(lanceur.outilsRequis("darwin"), ["claude", "git"]);
});

test("le lanceur : versions, distributions WSL et arguments passés à bash", () => {
  assert.ok(lanceur.comparerVersions("2.1.268", "2.1.269") < 0);
  assert.strictEqual(lanceur.comparerVersions("2.1.269", "2.1.269"), 0);
  assert.ok(lanceur.comparerVersions("2.2.0", "2.1.269") > 0);
  assert.strictEqual(lanceur.premiereVersion("2.1.270 (Claude Code)"), "2.1.270");
  assert.strictEqual(lanceur.premiereVersion("git version 2.47.1.windows.1"), "2.47.1");
  assert.deepStrictEqual(lanceur.distributions("U\u0000b\u0000u\u0000n\u0000t\u0000u\u0000\r\n\u0000d\u0000o\u0000c\u0000k\u0000e\u0000r\u0000\r\n"), ["Ubuntu", "docker"]);
  assert.deepStrictEqual(lanceur.distributions(""), []);
  assert.strictEqual(lanceur.pourBash("--case"), "'--case'");
  assert.strictEqual(lanceur.pourBash("l'essai"), "'l'\\''essai'");
});

test("les relais du lanceur renvoient à lancer.js (sh pour Linux, macOS et WSL2 ; cmd pour Windows)", () => {
  assert.match(fs.readFileSync(path.join(OUTILS_EVALS, "lancer.sh"), "utf8"), /exec node "\$\(dirname "\$0"\)\/lancer\.js" "\$@"/);
  assert.match(fs.readFileSync(path.join(OUTILS_EVALS, "lancer.cmd"), "utf8"), /node "%~dp0lancer\.js" %\*/);
});

test("le lanceur assemble le pack Next quand PACK=next", () => {
  const racine = path.join(__dirname, "..", "..", "..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-evals-pack-"));
  const plugin = lanceur.assembler(racine, EVALS, temp, { pack: "next" });
  assert.ok(fs.existsSync(path.join(plugin, "evals-pack", "next", "bin", "pulse-pile-next")));
  const relais = path.join(plugin, "bin", "pulse-pile-next");
  assert.ok(fs.existsSync(relais));
  if (!bash) {
    const r = spawnSync("bash", [relais.split(path.sep).join("/"), "info"], { encoding: "utf8" });
    assert.match(r.stdout, /^id: next$/m, r.stderr);
  }
  const sansPack = lanceur.assembler(racine, EVALS, fs.mkdtempSync(path.join(os.tmpdir(), "pulse-evals-coeur-")));
  assert.ok(!fs.existsSync(path.join(sansPack, "bin", "pulse-pile-next")));
});

test("PACK=next accorde npm et npx, et passe dans WSL2", () => {
  const avec = lanceur.argumentsEval("/x", { PACK: "next" }, []);
  assert.ok(avec.includes("Bash(npm *)") && avec.includes("Bash(npx *)"));
  const sans = lanceur.argumentsEval("/x", {}, []);
  assert.ok(!sans.includes("Bash(npm *)") && !sans.includes("Bash(npx *)"));
  assert.match(fs.readFileSync(path.join(OUTILS_EVALS, "lancer.js"), "utf8"), /\["RUNS", "PLAFOND", "PACK"/);
});

const mesure = require(path.join(OUTILS_EVALS, "mesurer.js"));
const ESSAI = path.join(__dirname, "fixtures", "evals", "essai");

test("mesurer : médiane", () => {
  assert.strictEqual(mesure.mediane([3, 1, 2]), 2);
  assert.strictEqual(mesure.mediane([1, 2, 3, 4]), 2.5);
});

test("mesurer : une transcription et ses sous-agents, chaque message compté une fois", () => {
  assert.deepStrictEqual(mesure.lireEssai(path.join(ESSAI, "session-1.jsonl")), {
    entree: 15, sortie: 32, cacheLu: 1200, cacheEcrit: 3050, outils: 4, questions: 0, sousAgents: 1, coutUSD: null,
  });
});

test("mesurer : la trace d'un essai (stream-json), usage de tous les modèles, sous-agents compris", () => {
  assert.deepStrictEqual(mesure.lireEssai(path.join(ESSAI, "trace.jsonl")), {
    entree: 11, sortie: 22, cacheLu: 330, cacheEcrit: 4400, outils: 3, questions: 0, sousAgents: 1, coutUSD: null,
  });
});

test("mesurer --agents : la part de chaque agent, second niveau compris, et l'écart avec le total facturé", () => {
  const f = path.join(fs.mkdtempSync(path.join(require("os").tmpdir(), "pulse-agents-")), "t.jsonl");
  const m = (id, parent, entree, content = []) => JSON.stringify({ type: "assistant", parent_tool_use_id: parent, message: { id, content, usage: { input_tokens: entree, cache_read_input_tokens: 0, output_tokens: 1 } } });
  const agent = (id, type) => [{ type: "tool_use", id, name: "Agent", input: { subagent_type: type } }];
  fs.writeFileSync(f, [
    m("m1", null, 100, agent("a", "pulse:task-lead")), m("m1", null, 100),
    m("m2", "a", 60, agent("b", "pulse:implementer")), m("m3", "b", 30), m("m4", "b", 10),
    JSON.stringify({ type: "result", modelUsage: { x: { inputTokens: 200, cacheReadInputTokens: 50 } } }),
  ].join("\n"));
  const r = mesure.parAgent(f);
  assert.deepStrictEqual([r.total, r.attendu], [200, 250]);
  assert.deepStrictEqual(r.parts.map((p) => [p.agent, p.entree, p.messages, p.plusGros, p.part]), [["conversation", 100, 1, 100, 0.5], ["task-lead", 60, 1, 60, 0.3], ["implementer", 40, 2, 30, 0.2]]);
});

test("mesurer : coût par réussite, échecs compris dans le coût ; comparaison avant / après", () => {
  const e = (score, etat, coutUSD) => ({ cas: "c", score, etat, duree: 1, coutUSD });
  assert.deepStrictEqual(mesure.coutParReussite([e(1, "termine", 2), e(0.5, "termine", 1), e(1, "timeout", 3)]), { reussites: 1, essais: 3, coutTotal: 6, parReussite: 6 });
  assert.deepStrictEqual(mesure.coutParReussite([e(0, "termine", 2)]), { reussites: 0, essais: 1, coutTotal: 2, parReussite: null });
  assert.deepStrictEqual(mesure.coutParReussite([e(1, "termine", null)]), { reussites: 1, essais: 1, coutTotal: null, parReussite: null });
  const t = mesure.comparer([e(1, "termine", 2), e(1, "termine", 2)], [e(1, "termine", 1), e(0, "termine", 1)]);
  assert.match(t, /\| c \| réussites \| 2\/2 \| 1\/2 \| — \|/);
  assert.match(t, /\| c \| coût par réussite \(USD\) \| 2 \| 2 \| 0\.0 % \|/);
  assert.match(t, /\| c \| coutUSD \| 2 \| 1 \| -50\.0 % \|/);
});

const projet = require(path.join(OUTILS_EVALS, "mesurer-projet.js"));
const PROJET = path.join(__dirname, "fixtures", "evals", "projet");

test("mesurer-projet : parent, commande, compaction, sous-agent et plancher d'une session", () => {
  const s = projet.resume(projet.analyser(PROJET));
  assert.strictEqual(s.sessions.length, 1);
  assert.deepStrictEqual(s.sessions[0], {
    session: "s1", debut: "2026-12-01", messages: 2, contexteMedian: 60000, contexteMax: 60000, entreeCumulee: 100010, sortie: 25, compactions: 1, sousAgents: 1,
  });
  assert.deepStrictEqual(s.parent.planchers, [40010]);
  assert.deepStrictEqual(s.commandes["pulse:spirc"], { messages: 2, contexte: 100010, cacheEcrit: 40998, sortie: 25 });
  const [agent] = s.agents;
  assert.strictEqual(agent.type, "pulse:implementer");
  assert.deepStrictEqual([agent.lancements, agent.messages, agent.contexte, agent.premierContexteMedian, agent.promptMedian], [1, 2, 60014, 30003, 12]);
  assert.deepStrictEqual(agent.modeles, ["sonnet-5-5"]);
  assert.deepStrictEqual(agent.outils, { Bash: 2, Edit: 1 });
});

test("mesurer-projet : écritures par le shell, dans le code ou ailleurs, et lectures du parent par nature", () => {
  const s = projet.resume(projet.analyser(PROJET));
  assert.deepStrictEqual(s.parent.shell, { appels: 1, ecritures: 1, ecrituresCode: 1, outilsEcriture: 0 });
  assert.deepStrictEqual(s.agents[0].shell, { appels: 2, ecritures: 1, ecrituresCode: 1, outilsEcriture: 1 });
  assert.deepStrictEqual(s.lectures, { code: { n: 1, caracteres: 5 } });
  assert.deepStrictEqual(s.outilsParent.Read, { n: 1, caracteres: 5 });
  for (const ecrit of ["cat > src/b.ts <<'EOF'", "sed -i 's/a/b/' src/a.ts", "echo x >> notes.md", "Set-Content -Path a.ts -Value x", "python - <<'EOF'\nopen('a.ts','w').write(s)\nEOF", "node -e \"fs.writeFileSync('a.ts','')\"", "npm run x | tee log.txt"]) assert.ok(projet.ecritParShell(ecrit), ecrit);
  for (const lit of ["cat src/a.ts", "npm test 2>/dev/null", "grep -n x src/a.ts > /dev/null", "sed -n 1,20p src/a.ts", "git diff > /dev/null", "python -m pytest"]) assert.ok(!projet.ecritParShell(lit), lit);
  assert.strictEqual(projet.categorieOutil("Bash", { command: "cd /p && pulse-aidd etape commit --sans-communes" }), "pulse-aidd etape commit");
  assert.strictEqual(projet.categorieOutil("Bash", { command: "git status --short" }), "Bash: git status");
  assert.strictEqual(projet.natureLecture("C:\\p\\aidd_docs\\tasks\\x\\SPEC-US-001.md"), "spec, plan ou fiche");
  assert.strictEqual(projet.natureLecture("/p/__tests__/a.test.ts"), "test");
});

test("mesurer-projet : le dossier d'un projet se traduit comme Claude Code, sans tenir compte de la casse", () => {
  const config = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-mesurer-projet-"));
  const projetLocal = path.join(config, "Mon Projet");
  fs.mkdirSync(projetLocal);
  const attendu = path.join(config, "projects", path.resolve(projetLocal).replace(/[^a-zA-Z0-9]/g, "-").toUpperCase());
  fs.mkdirSync(attendu, { recursive: true });
  assert.strictEqual(projet.dossierTranscriptions(projetLocal, config), attendu);
  assert.strictEqual(projet.dossierTranscriptions(PROJET, config), path.resolve(PROJET));
  assert.throws(() => projet.dossierTranscriptions(path.join(config, "absent"), config), /Aucune transcription/);
  assert.match(projet.afficher(projet.resume(projet.analyser(PROJET))), /\| pulse:implementer \| 2 \| 1 \(50 %\) \| 1 \| 1 \|/);
});

test("le lanceur garde les transcriptions des essais avec leur rapport", () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-evals-traces-"));
  const rapport = path.join(temp, "2026-10-23");
  fs.mkdirSync(rapport);
  const trace = path.join(ESSAI, "session-1.jsonl");
  fs.writeFileSync(path.join(rapport, "aggregate-result.json"), JSON.stringify({
    cases: [{ name: "realisation-boucle", arms: { with: [
      { score: 1, durationSeconds: 90, tracePath: trace },
      { score: 0.5, durationSeconds: 80, tracePath: path.join(ESSAI, "trace.jsonl") },
    ] } }],
  }));
  lanceur.conserverTraces(rapport);
  assert.ok(fs.existsSync(path.join(rapport, "traces", "realisation-boucle-with-1.jsonl")));
  assert.ok(fs.existsSync(path.join(rapport, "traces", "realisation-boucle-with-1", "subagents", "agent-x1.jsonl")));
  assert.ok(fs.existsSync(path.join(rapport, "traces", "realisation-boucle-with-2.jsonl")));
  assert.deepStrictEqual(mesure.lireResultats(rapport), [
    { cas: "realisation-boucle", score: 1, etat: "termine", duree: 90, entree: 15, sortie: 32, cacheLu: 1200, cacheEcrit: 3050, outils: 4, questions: 0, sousAgents: 1, coutUSD: null },
    { cas: "realisation-boucle", score: 0.5, etat: "termine", duree: 80, entree: 11, sortie: 22, cacheLu: 330, cacheEcrit: 4400, outils: 3, questions: 0, sousAgents: 1, coutUSD: null },
  ]);
});

test("le cœur assemblé ajoute son bin/ au PATH des essais (hook de démarrage, CLAUDE_ENV_FILE), le plugin publié reste tel quel", () => {
  const racine = path.join(__dirname, "..", "..", "..");
  const plugin = lanceur.assembler(racine, EVALS, fs.mkdtempSync(path.join(os.tmpdir(), "pulse-evals-chemin-")));
  const hooks = JSON.parse(fs.readFileSync(path.join(plugin, "hooks", "hooks.json"), "utf8")).hooks.SessionStart;
  const commande = hooks[0].hooks[0];
  assert.strictEqual(commande.command, "sh");
  assert.deepStrictEqual(commande.args, ["${CLAUDE_PLUGIN_ROOT}/hooks/evals-chemin.sh"]);
  const publie = JSON.parse(fs.readFileSync(path.join(racine, "plugins", "pulse-vibe", "hooks", "hooks.json"), "utf8")).hooks.SessionStart;
  assert.strictEqual(hooks.length, publie.length + 1, "les hooks du plugin restent tous là");
  assert.ok(!fs.existsSync(path.join(racine, "plugins", "pulse-vibe", "hooks", "evals-chemin.sh")), "rien dans le plugin publié");
  if (!bash) {
    const envFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-envfile-")), "env.sh");
    const r = spawnSync("sh", [path.join(plugin, "hooks", "evals-chemin.sh").split(path.sep).join("/")], {
      encoding: "utf8", env: { ...process.env, CLAUDE_ENV_FILE: envFile, CLAUDE_PLUGIN_ROOT: "/essai/plugin" },
    });
    assert.strictEqual(r.status, 0, r.stderr);
    assert.strictEqual(fs.readFileSync(envFile, "utf8"), 'export PATH="/essai/plugin/bin:$PATH"\n');
  }
});

test("les essais gardent leurs sous-agents au premier plan (sinon claude -p s'arrête avant leur réponse)", () => {
  assert.strictEqual(lanceur.envEval({ PATH: "/x" }).CLAUDE_CODE_DISABLE_BACKGROUND_TASKS, "1");
  assert.strictEqual(lanceur.envEval({ PATH: "/x" }).PATH, "/x");
});

test("essais : les bin/ du dépôt passent avant tout, les plugins pulseia installés sur le poste sont retirés du PATH", () => {
  const d = path.delimiter;
  const installe = ["", "mnt", "c", "Users", "x", ".claude", "plugins", "cache", "pulseia", "pulse", "0.49.2", "bin"].join("/");
  const env = { PATH: ["/a", installe, "/b"].join(d), PACK: "next" };
  const direct = require("../../../outils/evals/direct");
  const bins = direct.binsDepot("/depot", env);
  assert.deepStrictEqual(bins, [path.join("/depot", "plugins", "pulse-vibe", "bin"), path.join("/depot", "plugins", "pulse-vibe-next", "bin")]);
  assert.strictEqual(direct.envEval(env, bins).PATH, [...bins, "/a", "/b"].join(d));
  assert.strictEqual(direct.binsDepot("/depot", {}).length, 1);
});

test("les projets d'essai donnent un nom d'auteur à Git (le bac à sable protège .git/config pendant l'essai)", { skip: bash }, () => {
  for (const c of cas) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-eval-auteur-${c}-`));
    spawnSync("bash", [path.join(EVALS, c, "projet.sh").split(path.sep).join("/")], { cwd: d, encoding: "utf8", env: { ...process.env, PULSE_EVAL_SANS_INSTALL: "1" } });
    assert.strictEqual(spawnSync("git", ["config", "user.name"], { cwd: d, encoding: "utf8" }).stdout.trim(), "essai", c);
  }
});

test("lancer.js --direct : passe au mode direct, sans transmettre l'option à claude plugin eval", () => {
  assert.deepStrictEqual(lanceur.lireMode(["--direct", "--case", "plan-*"]), { direct: true, extra: ["--case", "plan-*"] });
  assert.deepStrictEqual(lanceur.lireMode(["--case", "x"]), { direct: false, extra: ["--case", "x"] });
  assert.strictEqual(lanceur.OUTILS_ACCORDES, require(path.join(OUTILS_EVALS, "direct.js")).OUTILS_ACCORDES, "une seule liste d'outils");
});
