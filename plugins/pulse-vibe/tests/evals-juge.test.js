// Tests du juge (outils/evals/juger.js) et des suites de comparaison (outils/evals/suites.js), avec un faux juge et des
// résultats fabriqués : aucun appel au modèle.
// Lancer : node --test plugins/pulse-vibe/tests/evals-juge.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const DEPOT = path.join(__dirname, "..", "..", "..");
const EVALS = path.join(DEPOT, "outils", "evals");
const juger = require(path.join(EVALS, "juger.js"));
const suites = require(path.join(EVALS, "suites.js"));
const direct = require(path.join(EVALS, "direct.js"));
const mesurer = require(path.join(EVALS, "mesurer.js"));
const dossier = (nom) => fs.mkdtempSync(path.join(os.tmpdir(), `pulse-${nom}-`));
const git = (cwd, ...a) => spawnSync("git", ["-c", "user.name=essai", "-c", "user.email=essai@example.com", ...a], { cwd, encoding: "utf8" });
const PIECES = { reponse: "Voici le **rapport** : l’écran est lent.", deroule: "Bash npm test", commits: "", fichiers: { "src/a.ts": "export const a = 1;" }, absents: [] };

test("pièces : ce que l'essai a changé, commits compris, jamais un .env ni un fichier binaire", () => {
  const p = dossier("pieces");
  git(p, "init", "-q");
  fs.writeFileSync(path.join(p, "avant.md"), "départ");
  git(p, "add", "-A");
  git(p, "commit", "-qm", "départ");
  const commit = juger.depart(p);
  fs.mkdirSync(path.join(p, "docs"));
  fs.writeFileSync(path.join(p, "docs", "été.md"), "enregistré");
  git(p, "add", "-A");
  git(p, "commit", "-qm", "feat: un document");
  for (const f of [".env", ".env.local"]) fs.writeFileSync(path.join(p, f), "CLE=valeur-secrete");
  fs.writeFileSync(path.join(p, "libre.md"), "non suivi");
  fs.writeFileSync(path.join(p, "image.png"), Buffer.from([1, 0, 2]));
  const r = juger.reunir(p, "", "réponse", commit);
  assert.deepStrictEqual(Object.keys(r.fichiers), ["docs/été.md", "libre.md"]);
  assert.deepStrictEqual(r.absents, ["image.png"]);
  assert.match(r.commits, /feat: un document/);
  assert.ok(!JSON.stringify(r).includes("valeur-secrete"));
});

test("déroulé : les appels, les messages de la conversation principale et la réponse de ses sous-agents", () => {
  const ligne = (type, parent, content) => JSON.stringify({ type, parent_tool_use_id: parent, message: { content } });
  const d = juger.deroule([
    ligne("assistant", null, [{ type: "text", text: "Je relis." }, { type: "tool_use", id: "a1", name: "Agent", input: { subagent_type: "pulse:reviewer" } }]),
    ligne("assistant", "a1", [{ type: "text", text: "caché" }, { type: "tool_use", id: "b1", name: "Read", input: { file_path: "x.ts" } }]),
    ligne("user", "a1", [{ type: "tool_result", tool_use_id: "b1", content: "contenu lu" }]),
    ligne("user", null, [{ type: "tool_result", tool_use_id: "a1", content: [{ type: "text", text: "Note : 3" }] }]),
  ].join("\n"));
  assert.deepStrictEqual(d.split("\n"), ["MESSAGE Je relis.", "Agent pulse:reviewer", "sous-agent · Read x.ts", "RÉPONSE DU SOUS-AGENT Note : 3"]);
});

test("déroulé : la réponse d'un assistant lancé par un sous-agent est jointe, plus courte", () => {
  const ligne = (type, parent, content) => JSON.stringify({ type, parent_tool_use_id: parent, message: { content } });
  const d = juger.deroule([
    ligne("assistant", "a1", [{ type: "tool_use", id: "b1", name: "Agent", input: { subagent_type: "pulse:reviewer" } }]),
    ligne("user", "a1", [{ type: "tool_result", tool_use_id: "b1", content: "x".repeat(3000) }]),
  ].join("\n"));
  assert.strictEqual(d, `sous-agent · Agent pulse:reviewer\nsous-agent · RÉPONSE DU SOUS-AGENT ${"x".repeat(2000)} (suite non jointe)`);
});

test("envoi : les pièces nommées d'abord et en entier, celles qui n'entrent pas sont nommées, jamais coupées", () => {
  const pieces = { ...PIECES, fichiers: { "a/long.md": "x".repeat(500), "aidd_docs/tasks/t/simplicite-US-001.md": "y".repeat(300) } };
  const e = juger.envoi([{ nom: "c", texte: "critère", pieces: ["aidd_docs/tasks/**/simplicite-*.md"] }], pieces, 100);
  assert.ok(e.texte.indexOf("y".repeat(300)) > 0 && e.texte.indexOf("simplicite") < e.texte.indexOf('nom="reponse"'));
  assert.deepStrictEqual(e.omises, ["a/long.md"]);
  assert.match(e.texte, /Pièces non jointes : a\/long\.md/);
  assert.ok(juger.motif("**/*.md").test("a.md") && juger.motif("src/*.ts").test("src/a.ts") && !juger.motif("src/*.ts").test("src/b/a.ts"));
});

test("verdicts : un extrait introuvable, un critère oublié ou un juge en échec donnent piece-manquante", () => {
  const criteres = ["a", "b", "c", "d"].map((nom) => ({ nom, texte: "" }));
  const e = juger.envoi(criteres, PIECES);
  const rendu = (nom, verdict, extrait) => ({ nom, verdict, extrait, raison: "r" });
  const v = juger.retenir(criteres, { criteres: [rendu("a", "tenu", "le rapport : l'écran est  lent"), rendu("b", "tenu", "une phrase inventée"), rendu("c", "refuse", "")] }, e);
  assert.deepStrictEqual(v.map((x) => x.verdict), ["tenu", "piece-manquante", "refuse", "piece-manquante"]);
  assert.match(v[1].raison, /introuvable/);
  // Une absence ne se conclut pas quand une pièce n'a pas été envoyée.
  assert.strictEqual(juger.retenir([criteres[2]], { criteres: [rendu("c", "refuse", "")] }, { ...e, omises: ["x"] })[0].verdict, "piece-manquante");
  assert.strictEqual(juger.retenir([criteres[0]], null, e)[0].raison, "juge en échec");
});

test("jugerEssai : une réponse illisible est redemandée une fois, ses jetons comptent", async () => {
  const usage = { modelUsage: { m: { inputTokens: 5, outputTokens: 5 } }, total_cost_usd: 0.1 };
  const bon = { ...usage, structured_output: { francais: true, criteres: [{ nom: "a", verdict: "tenu", extrait: "export const a = 1;", raison: "r" }] } };
  const suite = [{ ...usage, result: "pas du JSON" }, bon];
  const r = await juger.jugerEssai([{ nom: "a", texte: "" }], PIECES, { appel: async () => suite.shift() });
  assert.deepStrictEqual([r.criteres[0].verdict, r.jetons, r.coutUSD, r.francais], ["tenu", 20, 0.2, true]);
  const echec = await juger.jugerEssai([{ nom: "a", texte: "" }], PIECES, { appel: async () => null });
  assert.deepStrictEqual([echec.criteres[0].verdict, echec.francais], ["piece-manquante", null]);
});

/** Un dossier de résultats d'un cas « demo » à une vérification par juge, et son dossier de cas. */
function serie(verdict) {
  const cas = dossier("cas");
  fs.mkdirSync(path.join(cas, "demo", "graders"), { recursive: true });
  fs.writeFileSync(path.join(cas, "demo", "prompt.md"), "---\nmax_turns: 1\n---\n\nbonjour\n");
  fs.writeFileSync(path.join(cas, "demo", "case.yaml"), "name: demo\n");
  fs.writeFileSync(path.join(cas, "demo", "graders", "fond.md"), "---\ntype: llm\ncritique: true\n---\n\nLe rapport cite l'écran.\n");
  const d = dossier("serie");
  const trace = path.join(d, "t.jsonl");
  fs.writeFileSync(trace, "");
  const { verifications } = direct.lireCas(path.join(cas, "demo"));
  const notes = direct.noter(trace, verifications, d, process.env);
  direct.ecrireRapport(d, [{ cas: "demo", essais: [{ trace, duree: 1, etat: "termine", notes }] }]);
  fs.mkdirSync(path.join(d, "pieces"));
  fs.writeFileSync(path.join(d, "pieces", "demo-1.json"), JSON.stringify(PIECES));
  const appel = async () => ({ structured_output: { francais: true, criteres: [{ nom: "fond", verdict, extrait: "l'écran est lent", raison: "cité" }] } });
  return { cas, d, appel };
}

test("jugerDossier : verdict, extrait et raison dans le rapport ; le score automatique ne change pas", async () => {
  const { cas, d, appel } = serie("tenu");
  const [ligne] = await juger.jugerDossier(d, { dossierCas: cas, appel });
  assert.match(ligne, /demo essai 1 · fond : tenu · cité/);
  const [essai] = JSON.parse(fs.readFileSync(path.join(d, "aggregate-result.json"), "utf8")).cases[0].arms.with;
  assert.strictEqual(essai.score, null);
  assert.deepStrictEqual(essai.graders.map((g) => [g.verdict, g.extrait, g.raison, g.reussi]), [["tenu", "l'écran est lent", "cité", true]]);
  assert.deepStrictEqual([essai.juge.modele, essai.juge.tenus, essai.juge.refuses], [juger.MODELE, 1, 0]);
  const [mesure] = mesurer.lireResultats(d);
  assert.strictEqual(mesurer.reussi(mesure), false);
  assert.strictEqual(mesurer.reussi(mesure, true), true);
  assert.strictEqual(mesurer.jugeCommun([mesure]), juger.MODELE);
});

test("--ci : une vérification critique refusée par le juge, ou sans pièce, fait échouer ; non jugée, comme avant", () => {
  const bilan = (g) => [{ cas: "demo", essais: [{ etat: "termine", notes: { score: null, details: [{ nom: "fond", type: "llm", critique: true, reussi: null, ...g }] } }] }];
  assert.deepStrictEqual(direct.verdictCi(bilan({}), 1), []);
  assert.match(direct.verdictCi(bilan({ reussi: false, verdict: "refuse" }), 1)[0], /en échec/);
  assert.match(direct.verdictCi(bilan({ verdict: "piece-manquante" }), 1)[0], /sans pièce/);
});

test("--comparer : le juge compte seulement quand les deux séries ont le même", () => {
  const essai = (modele, refuses) => ({ cas: "x", etat: "termine", score: 1, aJuger: true, coutUSD: 1, juge: { modele, tenus: 1, refuses, manquants: 0, jetons: 9 } });
  const meme = mesurer.comparer([essai("m", 0)], [essai("m", 1)]);
  assert.ok(!/Juge non compté/.test(meme));
  assert.match(mesurer.comparer([essai("m", 0)], [essai("n", 1)]), /Juge non compté/);
});

const VARIANTE = { nom: "a", ref: "local", commandes: "claude-sonnet-5-6" };
const SUITE = { question: "?", cas: ["plan-controle"], essais: 3, variantes: [VARIANTE, { ...VARIANTE, nom: "b", agents: { reviewer: "claude-opus-5-6" } }], regle: { temoin: "a" } };
const verifier = (s) => suites.verifierSuite(s, { depot: DEPOT, dossierCas: path.join(EVALS, "cas") });

test("suites du dépôt : toutes valides (hors étiquettes, absentes d'une copie peu profonde)", () => {
  for (const f of fs.readdirSync(path.join(EVALS, "suites"))) {
    const s = JSON.parse(fs.readFileSync(path.join(EVALS, "suites", f), "utf8"));
    for (const v of s.variantes) v.ref = "local";
    assert.deepStrictEqual(verifier(s), [], f);
  }
});

test("suite refusée avec sa raison : alias, cas ou agent inconnu, moins de 3 essais, version ou témoin inconnus", () => {
  assert.deepStrictEqual(verifier(SUITE), []);
  const raison = (change) => verifier({ ...SUITE, ...change }).join(" | ");
  assert.match(raison({ variantes: [VARIANTE, { ...VARIANTE, nom: "b", commandes: "sonnet" }] }), /modèle exact/);
  assert.match(raison({ variantes: [VARIANTE, { ...VARIANTE, nom: "b", agents: { reviewer: "opus" } }] }), /modèle exact/);
  assert.match(raison({ variantes: [VARIANTE, { ...VARIANTE, nom: "b", agents: { "../x": "claude-opus-5-6" } }] }), /agent inconnu/);
  assert.match(raison({ variantes: [VARIANTE, { ...VARIANTE, nom: "b", ref: "--output=x" }] }), /version inconnue/);
  assert.match(raison({ cas: ["nexiste-pas"] }), /cas inconnu/);
  assert.match(raison({ essais: 2 }), /au moins 3 essais/);
  assert.match(raison({ regle: { temoin: "c" } }), /témoin inconnu/);
});

test("ordre : les variantes alternent, et l'ordre s'inverse d'un essai à l'autre", () => {
  const o = suites.ordre(["x"], SUITE.variantes, 3).map((t) => `${t.variante}${t.n}`);
  assert.deepStrictEqual(o, ["a1", "b1", "b2", "a2", "a3", "b3"]);
});

test("copie d'une variante : modèles des agents et des skills remplacés, le dépôt reste tel quel", () => {
  const d = suites.preparerVariante(DEPOT, SUITE.variantes[1], path.join(dossier("variante"), "b"));
  const tete = (racine, ...f) => fs.readFileSync(path.join(racine, "plugins", "pulse-vibe", ...f), "utf8").split("\n---")[0];
  assert.match(tete(d, "agents", "reviewer.md"), /^model: claude-opus-5-6$/m);
  assert.match(tete(d, "skills", "spirc", "SKILL.md"), /^model: claude-sonnet-5-6$/m);
  assert.doesNotMatch(tete(DEPOT, "agents", "reviewer.md"), /claude-opus-5-6/);
  assert.ok(fs.existsSync(path.join(d, "outils", "evals", "direct.js")) && !fs.existsSync(path.join(d, "outils", "evals", "resultats")));
  assert.ok(!fs.readFileSync(path.join(d, "plugins", "pulse-vibe", "bin", "pulse-aidd"), "utf8").includes("\r\n"));
});

test("modèle vu : un écart avec le modèle déclaré se dit, conversation principale ou agent", () => {
  const m = (model, parent, content = []) => JSON.stringify({ type: "assistant", parent_tool_use_id: parent, message: { model, content } });
  const appel = [{ type: "tool_use", id: "t1", name: "Agent", input: { subagent_type: "pulse:reviewer" } }];
  const vus = suites.modelesVus([m("claude-sonnet-5-6", null, appel), m("claude-sonnet-5-6", "t1"), m("<synthetic>", null)].join("\n"));
  assert.deepStrictEqual(vus, { parent: ["claude-sonnet-5-6"], agents: { reviewer: ["claude-sonnet-5-6"] } });
  assert.deepStrictEqual(suites.ecartsModeles(vus, SUITE.variantes[1]), ["reviewer en claude-sonnet-5-6"]);
  assert.deepStrictEqual(suites.ecartsModeles(vus, VARIANTE), []);
  assert.deepStrictEqual(suites.ecartsModeles({ parent: ["claude-sonnet-5-6-20261101"], agents: {} }, VARIANTE), []);
});

const essais = (couts, change = {}) => couts.map((coutUSD, i) => ({ cas: "x", etat: "termine", score: 1, coutUSD, ...(change[i] || {}) }));
const conclure = (a, b) => suites.conclure(SUITE, { a, b }).ligne;

test("conclusion : adopter à la moindre baisse, garder, ou ne pas conclure", () => {
  assert.strictEqual(conclure(essais([1, 1, 1]), essais([0.99, 0.99, 1])), "conclusion: adopter b");
  assert.strictEqual(conclure(essais([1, 1, 1]), essais([1, 1, 1])), "conclusion: garder a", "coût égal");
  assert.strictEqual(conclure(essais([1, 1, 1]), essais([0.1, 0.1, 0.1], { 0: { score: 0.5 } })), "conclusion: garder a", "une réussite de moins");
  assert.strictEqual(conclure(essais([5, 1, 1]), essais([1, 1.1, 1.1])), "conclusion: pas de conclusion", "un seul essai fait la baisse");
  assert.strictEqual(conclure(essais([1, 1, 1]), essais([0.5, 0.5])), "conclusion: pas de conclusion", "un essai manque");
  assert.strictEqual(conclure(essais([1, 1, 1]), essais([0.5, 0.5, 0.5], { 1: { etat: "invalide" } })), "conclusion: pas de conclusion");
  assert.strictEqual(conclure(essais([1, 1, 1]), essais([0.5, null, 0.5])), "conclusion: pas de conclusion", "coût inconnu");
});

test("conclusion : un refus du juge compte comme un échec quand la suite juge", () => {
  const juge = (refuses) => ({ aJuger: true, juge: { modele: "m", tenus: 1, refuses, manquants: 0 } });
  const s = { ...SUITE, juger: true };
  const tous = (refuses) => ({ 0: juge(refuses), 1: juge(0), 2: juge(0) });
  assert.strictEqual(suites.conclure(s, { a: essais([1, 1, 1], tous(0)), b: essais([0.5, 0.5, 0.5], tous(1)) }).ligne, "conclusion: garder a");
  assert.strictEqual(suites.conclure(s, { a: essais([1, 1, 1], tous(0)), b: essais([0.5, 0.5, 0.5], tous(0)) }).ligne, "conclusion: adopter b");
});

test("suite entière avec un faux claude : essais alternés, reprise sans doublon", { skip: spawnSync("bash", ["-c", "command -v node"]).status !== 0 || process.platform === "win32" }, () => {
  const faux = dossier("faux");
  const journal = path.join(faux, "journal");
  fs.writeFileSync(path.join(faux, "claude"), `#!/usr/bin/env node
const a = process.argv.slice(2);
if (a.includes("--version")) { console.log("9.9.9 (Claude Code)"); process.exit(0); }
const m = a[a.indexOf("--model") + 1];
require("fs").appendFileSync(${JSON.stringify(journal)}, m + "\\n");
console.log(JSON.stringify({ type: "assistant", parent_tool_use_id: null, message: { id: "m1", model: m, content: [{ type: "text", text: "ok" }], usage: { input_tokens: 1, output_tokens: 1 } } }));
console.log(JSON.stringify({ type: "result", subtype: "success", is_error: false, result: "ok", modelUsage: { [m]: { inputTokens: 1, outputTokens: 1 } }, total_cost_usd: m.includes("opus") ? 2 : 1 }));
`, { mode: 0o755 });
  // Le faux claude n'ouvre aucun bac à sable : le lanceur demande seulement que ces outils existent, absents des machines de la CI.
  for (const outil of ["bwrap", "socat"]) fs.writeFileSync(path.join(faux, outil), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const depart = path.join(dossier("depot"), "d");
  suites.preparerVariante(DEPOT, VARIANTE, depart);
  const evals = path.join(depart, "outils", "evals");
  fs.mkdirSync(path.join(evals, "cas", "demo", "graders"), { recursive: true });
  fs.writeFileSync(path.join(evals, "cas", "demo", "prompt.md"), "---\nmax_turns: 1\n---\n\nbonjour\n");
  fs.writeFileSync(path.join(evals, "cas", "demo", "case.yaml"), "name: demo\n");
  fs.writeFileSync(path.join(evals, "cas", "demo", "graders", "ok.md"), "---\ntype: regex\npattern: ok\n---\n");
  fs.writeFileSync(path.join(evals, "suites", "demo.json"), JSON.stringify({ question: "?", cas: ["demo"], essais: 3, variantes: [{ nom: "opus", ref: "local", commandes: "claude-opus-5-6" }, { nom: "sonnet", ref: "local", commandes: "claude-sonnet-5-6" }], regle: { temoin: "opus" } }));
  git(depart, "init", "-q");
  git(depart, "add", "-A");
  git(depart, "commit", "-qm", "x");
  const lancer = (...plus) => spawnSync(process.execPath, [path.join(evals, "lancer.js"), "--suite", "demo", ...plus], { cwd: depart, encoding: "utf8", env: { ...process.env, PATH: `${faux}${path.delimiter}${process.env.PATH}` } });
  const r = lancer();
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /conclusion: adopter sonnet/);
  const vus = () => fs.readFileSync(journal, "utf8").trim().split("\n").map((m) => m.split("-")[1]);
  assert.deepStrictEqual(vus(), ["opus", "sonnet", "sonnet", "opus", "opus", "sonnet"]);
  const sortie = path.join(evals, "resultats", fs.readdirSync(path.join(evals, "resultats"))[0]);
  fs.rmSync(path.join(sortie, "sonnet", "essais", "demo-2.json"));
  const reprise = lancer("--reprendre", sortie);
  assert.strictEqual(reprise.status, 0, reprise.stderr);
  assert.match(reprise.stdout, /1 essais à lancer sur 6/);
  assert.strictEqual(vus().length, 7);
});
