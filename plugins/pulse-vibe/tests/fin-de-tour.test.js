// Tests du contrôle de fin de tour (scripts/fin-de-tour.js, hooks Stop et SubagentStop).
// Lancer : node --test plugins/pulse-vibe/tests/fin-de-tour.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-fin-"));
process.env.PULSE_TOURS_DIR = path.join(BASE, "etat");
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));
const tour = require("../scripts/tour");

const SCRIPT = path.join(__dirname, "..", "scripts", "fin-de-tour.js");
const REGLE = "- Les montants s'écrivent en centimes. — Contrôle : interdit `parseFloat(` dans `src/`\n";
const CLE_STRIPE = "sk_live_" + "4eC39HqLyjWDarjtT1zdp7dc";

let n = 0;
const session = () => `s${++n}`;

function projet({ pulse = true, regles = REGLE } = {}) {
  const d = fs.mkdtempSync(path.join(BASE, "proj-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.writeFileSync(path.join(d, "CLAUDE.md"), pulse ? "# P\n\n<!-- pulse_profil:debut -->\n<!-- pulse_profil:fin -->\n" : "# P\n");
  fs.mkdirSync(path.join(d, "aidd_docs", "memory"), { recursive: true });
  fs.writeFileSync(path.join(d, "aidd_docs", "memory", "technical.md"), `# Technique\n\n## Conventions propres au projet\n\n${regles}`);
  return d;
}
const ecrire = (d, f, contenu) => {
  fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
  fs.writeFileSync(path.join(d, f), contenu);
};
// Note les fichiers comme le hook PostToolUse (sous la clé de l'agent et sous celle de la session).
const noter = (d, entree, ...fichiers) => {
  for (const f of fichiers) tour.noter({ ...entree, tool_input: { file_path: path.join(d, f) } }, tour.racineGit(d));
};
const lancer = (d, entree, env = {}) => {
  const r = spawnSync("node", [SCRIPT], { cwd: d, input: JSON.stringify({ cwd: d, hook_event_name: "Stop", ...entree }), encoding: "utf8", env: { ...process.env, ...env } });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(r.stderr, "");
  return r.stdout ? JSON.parse(r.stdout) : null;
};
const releve = (d, entree) => {
  const { fichiers, relances } = tour.lireTour(entree, tour.racineGit(d));
  return { fichiers, relances };
};

const PLAN_EN_COURS = "# Plan – X – US-001 A\n\n## Tâches\n\n- [~] **T1 – Une tâche** · US-001\n  - Objectif : x\n";
const PLAN_A_FAIRE = PLAN_EN_COURS.replace("[~]", "[ ]");
const technique = (commandes) =>
  `# Technique\n\n## Commandes du projet\n\n| Action | Commande |\n|---|---|\n| Lancer en local | \`npm run dev\` |\n| Contrôles automatiques (lint, format, types) | ${commandes} |\n`;
const MARQUEUR = "aidd_docs/tasks/realisation.json";
const marqueur = (d, maj = new Date().toISOString()) => ecrire(d, MARQUEUR, JSON.stringify({ us: "US-001", commande: "spirc", rythme: "complet", maj }));
function avecControles(d, commandes, plan = PLAN_EN_COURS, { realisation = true } = {}) {
  ecrire(d, "aidd_docs/tasks/e/PLAN-SPEC-US-001-x.md", plan);
  ecrire(d, "docs/technical.md", technique(commandes));
  if (realisation) marqueur(d);
}
// Un contrôle qui échoue en nommant un fichier dans sa sortie. Les commandes des tests évitent « ; », « & », « | », « < »
// et « > » : une commande hors des autorisations du projet n'est jamais lancée (raisonRefus d'autorisations.js).
const echoue = (fichier) => `\`node -e "console.log('${fichier}:1:1 erreur'), process.exit(1)"\``;

test("hors projet Pulse : aucune sortie", () => {
  const d = projet({ pulse: false });
  const e = { session_id: session() };
  ecrire(d, "src/a.js", "parseFloat(x)\n");
  noter(d, e, "src/a.js");
  assert.strictEqual(lancer(d, e), null);
});

test("relevé vide : aucune sortie, même si un fichier non relevé enfreint une règle", () => {
  const d = projet();
  ecrire(d, "src/a.js", "parseFloat(x)\n");
  assert.strictEqual(lancer(d, { session_id: session() }), null);
});

test("entrée invalide ou session inconnue : silencieux", () => {
  const d = projet();
  for (const x of ["pas du json", "", "null", "{}"]) {
    const r = spawnSync("node", [SCRIPT], { cwd: d, input: x, encoding: "utf8" });
    assert.strictEqual(r.status, 0);
    assert.strictEqual(r.stdout + r.stderr, "");
  }
});

test("fichier relevé qui enfreint une règle : bloqué, la raison cite la règle, le fichier et la ligne", () => {
  const d = projet();
  const e = { session_id: session() };
  ecrire(d, "src/prix.js", "const a = 1;\nconst b = parseFloat(x);\n");
  noter(d, e, "src/prix.js");
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /Les montants s'écrivent en centimes/);
  assert.match(s.reason, /src\/prix\.js/);
  assert.match(s.reason, /ligne 2/);
  assert.match(s.reason, /relancez le contrôle cité \(ou `pulse-aidd verifier` pour une clé\)/);
  assert.match(s.reason, /une phrase simple/);
  assert.strictEqual(releve(d, e).relances, 1);
  assert.deepStrictEqual(releve(d, e).fichiers, ["src/prix.js"]);
});

test("fichier relevé avec une clé secrète : bloqué, sans recopier la clé", () => {
  const d = projet();
  const e = { session_id: session() };
  ecrire(d, "lib/paiement.js", `const k = "${CLE_STRIPE}";\n`);
  noter(d, e, "lib/paiement.js");
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /lib\/paiement\.js/);
  assert.match(s.reason, /Stripe/);
  assert.ok(!s.reason.includes(CLE_STRIPE));
});

test("troisième blocage du même tour : plus de blocage, contexte sans « terminé », relevé effacé", () => {
  const d = projet();
  const e = { session_id: session() };
  ecrire(d, "src/prix.js", "parseFloat(x)\n");
  noter(d, e, "src/prix.js");
  assert.strictEqual(lancer(d, e).decision, "block");
  assert.strictEqual(lancer(d, { ...e, stop_hook_active: true }).decision, "block");
  assert.strictEqual(releve(d, e).relances, 2);
  const s = lancer(d, { ...e, stop_hook_active: true });
  assert.strictEqual(s.decision, undefined);
  assert.strictEqual(s.hookSpecificOutput.hookEventName, "Stop");
  assert.match(s.hookSpecificOutput.additionalContext, /src\/prix\.js/);
  assert.match(s.hookSpecificOutput.additionalContext, /reste à corriger/);
  assert.match(s.hookSpecificOutput.additionalContext, /terminé/);
  assert.deepStrictEqual(releve(d, e), { fichiers: [], relances: 0 });
});

test("contrôle qui passe : relevé et compteur effacés", () => {
  const d = projet();
  const e = { session_id: session() };
  ecrire(d, "src/prix.js", "parseFloat(x)\n");
  noter(d, e, "src/prix.js");
  assert.strictEqual(lancer(d, e).decision, "block");
  ecrire(d, "src/prix.js", "const centimes = 100;\n");
  assert.strictEqual(lancer(d, e), null);
  assert.deepStrictEqual(releve(d, e), { fichiers: [], relances: 0 });
});

test("fichier relevé puis supprimé, dossier, binaire ou sous aidd_docs/ : ignoré, le contrôle passe", () => {
  const d = projet({ regles: REGLE + "- Pas de TODO. — Contrôle : interdit `TODO` dans `*.md`, `*.bin`\n" });
  const e = { session_id: session() };
  ecrire(d, "src/parti.js", "parseFloat(x)\n");
  ecrire(d, "aidd_docs/notes.md", "TODO parseFloat(\n");
  ecrire(d, "src/image.bin", Buffer.concat([Buffer.from("TODO parseFloat("), Buffer.from([0, 1, 2])]));
  fs.mkdirSync(path.join(d, "src", "dossier"), { recursive: true });
  noter(d, e, "src/parti.js", "aidd_docs/notes.md", "src/image.bin", "src/dossier");
  fs.unlinkSync(path.join(d, "src", "parti.js"));
  assert.strictEqual(lancer(d, e), null);
  assert.deepStrictEqual(releve(d, e), { fichiers: [], relances: 0 });
});

test("SubagentStop : agent qui n'écrit pas → aucune sortie ; implementer → contrôle de son seul relevé", () => {
  const d = projet();
  const s = session();
  const relecteur = { session_id: s, agent_id: "rev1", agent_type: "pulse:reviewer", hook_event_name: "SubagentStop" };
  const auteur = { session_id: s, agent_id: "imp1", agent_type: "pulse:implementer", hook_event_name: "SubagentStop" };
  const autre = { session_id: s, agent_id: "imp2", agent_type: "pulse:implementer", hook_event_name: "SubagentStop" };
  ecrire(d, "src/a.js", "parseFloat(x)\n");
  ecrire(d, "src/b.js", "const b = 1;\n");
  noter(d, relecteur, "src/a.js");
  assert.strictEqual(lancer(d, relecteur), null);
  noter(d, auteur, "src/a.js");
  noter(d, autre, "src/b.js");
  const sortie = lancer(d, auteur);
  assert.strictEqual(sortie.decision, "block");
  assert.match(sortie.reason, /src\/a\.js/);
  assert.strictEqual(releve(d, auteur).relances, 1);
  assert.strictEqual(lancer(d, autre), null);
  assert.deepStrictEqual(releve(d, autre), { fichiers: [], relances: 0 });
  // Le relevé de la session n'est jamais réécrit par un sous-agent.
  assert.deepStrictEqual(releve(d, { session_id: s }), { fichiers: ["src/a.js", "src/b.js"], relances: 0 });
});

test("SubagentStop : troisième blocage → contexte de l'agent, son relevé effacé", () => {
  const d = projet();
  const e = { session_id: session(), agent_id: "fix1", agent_type: "pulse:fixer", hook_event_name: "SubagentStop" };
  ecrire(d, "src/a.js", "parseFloat(x)\n");
  noter(d, e, "src/a.js");
  lancer(d, e);
  lancer(d, e);
  const s = lancer(d, e);
  assert.strictEqual(s.hookSpecificOutput.hookEventName, "SubagentStop");
  assert.deepStrictEqual(releve(d, e), { fichiers: [], relances: 0 });
  assert.deepStrictEqual(releve(d, { session_id: e.session_id }).fichiers, ["src/a.js"]);
});

test("contrôles rapides : tâche en cours et contrôle qui échoue → bloqué avec les 40 dernières lignes", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, '`node -e "Array.from({ length: 60 }, function (_, i) { console.log(\'src/ok.js ligne \' + (i + 1)) }), process.exit(1)"` (corriger : `node -e "process.exit(1)"`)');
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /ligne 60/);
  assert.match(s.reason, /ligne 21\b/);
  assert.doesNotMatch(s.reason, /ligne 20\b/);
});

test("contrôles rapides : sans tâche en cours, rien n'est lancé", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, '`node -e "process.exit(1)"`', PLAN_A_FAIRE);
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
});

test("contrôles rapides : seules les commandes hors parenthèses sont lancées, dans l'ordre", () => {
  const d = projet();
  const e = { session_id: session() };
  const trace = path.join(d, "trace.txt").replace(/\\/g, "/");
  const cmd = (x) => `\`node -e "require('fs').appendFileSync('${trace}', '${x}')"\``;
  avecControles(d, `${cmd("a")} et ${cmd("b")} (corriger le format : ${cmd("c")})`);
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
  assert.strictEqual(fs.readFileSync(trace, "utf8"), "ab");
});

test("contrôles rapides : « aucune » ou relevé vide → rien n'est lancé", () => {
  const d = projet();
  avecControles(d, "aucune");
  const e = { session_id: session() };
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
  const d2 = projet();
  avecControles(d2, '`node -e "process.exit(1)"`');
  assert.strictEqual(lancer(d2, { session_id: session() }), null);
});

test("contrôles rapides : commande introuvable (code 127 ou script manquant) → sautée", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, '`node -e "process.exit(127)"` et `node -e "console.error(\'npm error Missing script: check\'), process.exit(1)"` et `commande-pulse-inexistante-xyz`');
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
});

test("contrôles rapides : commande plus longue que le délai → sautée", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, '`node -e "setTimeout(function () { process.exit(1) }, 10000)"`');
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  const debut = Date.now();
  assert.strictEqual(lancer(d, e, { PULSE_FIN_DE_TOUR_DELAI: "1" }), null);
  assert.ok(Date.now() - debut < 6000, `${Date.now() - debut} ms`);
});

test("worktree : règles et relevé du worktree, pas ceux du dépôt principal", () => {
  const d = projet({ regles: "" });
  spawnSync("git", ["add", "-A"], { cwd: d });
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"], { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  const w = path.join(d, ".claude", "worktrees", "essai");
  assert.strictEqual(spawnSync("git", ["worktree", "add", "-q", "-b", "essai", w], { cwd: d, encoding: "utf8" }).status, 0);
  ecrire(w, "aidd_docs/memory/technical.md", `# Technique\n\n## Conventions propres au projet\n\n${REGLE}`);
  ecrire(w, "src/prix.js", "parseFloat(x)\n");
  const e = { session_id: session() };
  noter(w, e, "src/prix.js");
  assert.deepStrictEqual(releve(d, e).fichiers, []);
  const s = lancer(w, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /src\/prix\.js/);
  assert.strictEqual(releve(w, e).relances, 1);
});

test("SubagentStop de test-writer : règles et secrets contrôlés, contrôles rapides non lancés (tests d'abord)", () => {
  const d = projet();
  const e = { session_id: session(), agent_id: "tw1", agent_type: "pulse:test-writer", hook_event_name: "SubagentStop" };
  avecControles(d, echoue("tests/a.test.js"));
  ecrire(d, "tests/a.test.js", "const a = 1;\n");
  noter(d, e, "tests/a.test.js");
  assert.strictEqual(lancer(d, e), null);
  ecrire(d, "src/prix.js", "parseFloat(x)\n");
  noter(d, e, "src/prix.js");
  assert.strictEqual(lancer(d, e).decision, "block");
  // implementer et fixer : contrôles rapides lancés.
  const f = { session_id: session(), agent_id: "fx1", agent_type: "pulse:fixer", hook_event_name: "SubagentStop" };
  noter(d, f, "tests/a.test.js");
  assert.strictEqual(lancer(d, f).decision, "block");
});

test("SubagentStop : type d'agent sans préfixe (implementer) reconnu", () => {
  const d = projet();
  const e = { session_id: session(), agent_id: "imp9", agent_type: "implementer", hook_event_name: "SubagentStop" };
  ecrire(d, "src/prix.js", "parseFloat(x)\n");
  noter(d, e, "src/prix.js");
  assert.strictEqual(lancer(d, e).decision, "block");
  const r = { session_id: session(), agent_id: "rev9", agent_type: "reviewer", hook_event_name: "SubagentStop" };
  noter(d, r, "src/prix.js");
  assert.strictEqual(lancer(d, r), null);
});

test("blocage, puis écriture faite après ce premier blocage : reprise au Stop suivant, le relevé garde les deux fichiers", () => {
  const d = projet();
  const e = { session_id: session() };
  ecrire(d, "src/prix.js", "parseFloat(x)\n");
  noter(d, e, "src/prix.js");
  assert.strictEqual(lancer(d, e).decision, "block");
  ecrire(d, "src/prix.js", "const c = 1;\n");
  noter(d, e, "src/autre.js");
  ecrire(d, "src/autre.js", "parseFloat(y)\n");
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /src\/autre\.js/);
  assert.deepStrictEqual(releve(d, e).fichiers.sort(), ["src/autre.js", "src/prix.js"]);
});

test("contrôles rapides : « Missing script » loin de la fin de la sortie → bloqué", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, '`node -e "console.log(\'Missing script: x\'), Array.from({ length: 10 }, function (_, i) { console.log(\'src/ok.js erreur \' + i) }), process.exit(1)"`');
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e).decision, "block");
});

test("contrôles rapides : code 9009 (commande inconnue de cmd.exe) → sautée", { skip: process.platform !== "win32" }, () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, '`node -e "process.exit(9009)"`');
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
});

test("plan illisible : les règles sont contrôlées quand même", () => {
  const d = projet();
  const e = { session_id: session() };
  fs.mkdirSync(path.join(d, "aidd_docs", "tasks", "e", "PLAN-SPEC-US-002-dossier.md"), { recursive: true });
  ecrire(d, "src/prix.js", "parseFloat(x)\n");
  noter(d, e, "src/prix.js");
  assert.strictEqual(lancer(d, e).decision, "block");
});

test("contrôles rapides : échec qui nomme un fichier du tour → bloqué (chemin relatif ou absolu avec \\)", () => {
  const d = projet();
  const e = { session_id: session() };
  // Sous Windows, le chemin absolu avec des \ (doublés dans la chaîne JavaScript) ; ailleurs, tel quel.
  const brut = path.join(tour.racineGit(d), "src", "ok.js");
  const absolu = process.platform === "win32" ? brut.split("\\").join("\\\\") : brut;
  avecControles(d, `\`node -e "console.log('${absolu}'), console.log('  3:5  error  x'), process.exit(1)"\``);
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e).decision, "block");
  const d2 = projet();
  const e2 = { session_id: session() };
  avecControles(d2, echoue("./src/ok.js"));
  ecrire(d2, "src/ok.js", "const a = 1;\n");
  noter(d2, e2, "src/ok.js");
  assert.strictEqual(lancer(d2, e2).decision, "block");
});

test("contrôles rapides : échec qui nomme seulement un autre fichier → pas de blocage", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, `${echoue("src/autre.js")} et ${echoue("lib/src/ok.jsx")} et \`node -e "process.exit(1)"\``);
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
});

test("contrôles rapides : sans marqueur de réalisation, ou marqueur périmé, rien n'est lancé", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, echoue("src/ok.js"), PLAN_EN_COURS, { realisation: false });
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
  marqueur(d, new Date(Date.now() - 7 * 3600 * 1000).toISOString());
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
  marqueur(d);
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e).decision, "block");
});

test("contrôles rapides : tâche [~] en pause (sous-ligne « En pause ») → rien n'est lancé ; une autre [~] active → lancé", () => {
  const d = projet();
  const e = { session_id: session() };
  const enPause = PLAN_EN_COURS.replace("  - Objectif : x\n", "  - Objectif : x\n  - En pause : Q1 (votre décision)\n");
  avecControles(d, echoue("src/ok.js"), enPause);
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
  ecrire(d, "aidd_docs/tasks/e/PLAN-SPEC-US-001-x.md", enPause + "- [~] **T2 – Une autre** · US-001\n  - Objectif : y\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e).decision, "block");
});

test("contrôles rapides : titre « ## Taches » sans accent reconnu", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, echoue("src/ok.js"), PLAN_EN_COURS.replace("## Tâches", "## Taches"));
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e).decision, "block");
});

test("contrôles rapides : seulement des fichiers sous docs/ ou aidd_docs/ → rien n'est lancé", () => {
  const d = projet();
  const e = { session_id: session() };
  avecControles(d, `${echoue("docs/a.md")} et ${echoue("aidd_docs/b.md")}`);
  ecrire(d, "docs/a.md", "# A\n");
  ecrire(d, "aidd_docs/b.md", "# B\n");
  noter(d, e, "docs/a.md", "aidd_docs/b.md");
  assert.strictEqual(lancer(d, e), null);
});

test("contrôles rapides : une commande qui réécrit les fichiers est sautée", () => {
  const d = projet();
  const e = { session_id: session() };
  const trace = path.join(d, "trace.txt").split("\\").join("/");
  const ecrit = (suite) => `\`node -e "require('fs').appendFileSync('${trace}', 'x')" -- ${suite}\``;
  avecControles(d, [ecrit("--write"), ecrit("--fix"), ecrit("format"), ecrit("fmt"), ecrit("lint:fix")].join(" et "));
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js");
  assert.strictEqual(lancer(d, e), null);
  assert.ok(!fs.existsSync(trace), "aucune commande qui réécrit n'a été lancée");
});

test("worktree noté depuis la session principale : règles du worktree, chemin relatif au worktree", () => {
  const d = projet({ regles: "" });
  spawnSync("git", ["add", "-A"], { cwd: d });
  assert.strictEqual(spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "init"], { cwd: d }).status, 0);
  const w = path.join(d, ".claude", "worktrees", "principal");
  assert.strictEqual(spawnSync("git", ["worktree", "add", "-q", "-b", "principal", w], { cwd: d }).status, 0);
  ecrire(w, "aidd_docs/memory/technical.md", `# Technique\n\n## Conventions propres au projet\n\n${REGLE}`);
  ecrire(w, "src/prix.js", "parseFloat(x)\n");
  const e = { session_id: session() };
  noter(d, e, ".claude/worktrees/principal/src/prix.js"); // noté avec la racine de la session principale
  assert.deepStrictEqual(releve(d, e).fichiers, [".claude/worktrees/principal/src/prix.js"]);
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /Les montants/);
  assert.match(s.reason, /^- src\/prix\.js, ligne 1/m);
});

test("contrôles rapides : lus comme la preuve (cellule sans accents graves = la commande, « — » = aucune) ; une commande hors des autorisations n'est jamais lancée", () => {
  const controle = "require('fs').appendFileSync('trace.txt', 'x'), console.log('src/ok.js:1:1 erreur'), process.exit(1)\n";
  const essai = (cellule) => {
    const d = projet();
    const e = { session_id: session() };
    avecControles(d, cellule);
    ecrire(d, "controle.js", controle);
    ecrire(d, "src/ok.js", "const a = 1;\n");
    noter(d, e, "src/ok.js");
    return { s: lancer(d, e), lance: fs.existsSync(path.join(d, "trace.txt")) };
  };
  const nue = essai("node controle.js");
  assert.strictEqual(nue.s && nue.s.decision, "block", "cellule sans accents graves : la commande est lancée");
  assert.ok(nue.lance);
  for (const cellule of ["—", "node controle.js et node controle.js", "`node controle.js && node controle.js`", "`node controle.js $(node controle.js)`"]) {
    const r = essai(cellule);
    assert.strictEqual(r.s, null, cellule);
    assert.ok(!r.lance, `${cellule} : rien n'est lancé`);
  }
});

test("textes longs : la raison reste sous la place d'un hook (texte-hook.js), chaque contrôle avec la fin de sa sortie", () => {
  const { TEXTE_HOOK_MAX } = require("../scripts/texte-hook");
  const d = projet();
  const e = { session_id: session() };
  const long = (n) => `\`node -e "Array.from({ length: ${n} }, function (_, i) { console.log('src/ok.js ligne ' + (i + 1) + ' ' + 'x'.repeat(400)) }), process.exit(1)"\``;
  avecControles(d, [40, 41, 42, 43, 44].map(long).join(" "));
  const fichiers = Array.from({ length: 5 }, (_, i) => `src/prix${i}.js`);
  for (const f of fichiers) ecrire(d, f, "const b = parseFloat(x);\n");
  ecrire(d, "src/ok.js", "const a = 1;\n");
  noter(d, e, "src/ok.js", ...fichiers);
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.ok(s.reason.length <= TEXTE_HOOK_MAX, String(s.reason.length));
  assert.match(s.reason, /ligne 40 x/);
  assert.match(s.reason, /ligne 41 x/);
  assert.match(s.reason, /^- …$/m);
});

test("défaut « IA » bloquant (defauts.js) dans un fichier écrit : bloqué ; défaut 🟠 seul : pas de blocage", () => {
  const d = projet({ regles: "" });
  const e = { session_id: session() };
  ecrire(d, "src/titre.tsx", 'export const T = () => <h1 className="bg-clip-text text-transparent">Titre</h1>;\n');
  noter(d, e, "src/titre.tsx");
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /src\/titre\.tsx, ligne 1 : Texte en dégradé de couleur/);
  const d2 = projet({ regles: "" });
  const e2 = { session_id: session() };
  ecrire(d2, "src/page.tsx", "export const P = () => <p>Lorem ipsum</p>;\n");
  noter(d2, e2, "src/page.tsx");
  assert.strictEqual(lancer(d2, e2), null);
});

// Un pack de pile d'essai : son module signale « interditPack( » en 🔴 et « aRevoir( » en 🟠.
const MODULE_PACK = `module.exports.constats = (racine, fichier, contenu, { graves }) => contenu.split("\\n").flatMap((l, i) => [
  ...(l.includes("interditPack(") ? [{ gravite: "🔴", ligne: i + 1, code: "interdit", message: fichier + ", ligne " + (i + 1) + " : interditPack refusé (sécurité)." }] : []),
  ...(!graves && l.includes("aRevoir(") ? [{ gravite: "🟠", ligne: i + 1, code: "revoir", message: "à revoir" }] : []),
]);\n`;
function avecPack(d) {
  ecrire(d, "docs/technical.md", "# Technique\n\n**Pack de pile Pulse** : essai\n");
  ecrire(d, "../pack-essai.js", MODULE_PACK);
  require("../scripts/controles-pack").noter(tour.racineGit(d), path.join(d, "..", "pack-essai.js"));
}
const commiter = (d) => {
  spawnSync("git", ["add", "-A"], { cwd: d });
  spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "x"], { cwd: d });
};

test("contrôles du pack (ligne controles: de son info) : un 🔴 apporté par le tour bloque ; 🟠 seul, ou 🔴 déjà commité : pas de blocage", () => {
  const d = projet({ regles: "" });
  avecPack(d);
  const e = { session_id: session() };
  ecrire(d, "src/a.ts", "interditPack(x);\n");
  noter(d, e, "src/a.ts");
  const s = lancer(d, e);
  assert.strictEqual(s.decision, "block");
  assert.match(s.reason, /src\/a\.ts, ligne 1 : interditPack refusé/);

  const d2 = projet({ regles: "" });
  avecPack(d2);
  ecrire(d2, "src/b.ts", "interditPack(ancien);\n");
  commiter(d2);
  const e2 = { session_id: session() };
  ecrire(d2, "src/b.ts", "interditPack(ancien);\naRevoir(y);\nconst z = 1;\n");
  noter(d2, e2, "src/b.ts");
  assert.strictEqual(lancer(d2, e2), null);
});

test("pack déclaré dont le module est introuvable : aucun contrôle de pack, sans erreur", () => {
  const d = projet({ regles: "" });
  ecrire(d, "docs/technical.md", "# Technique\n\n**Pack de pile Pulse** : absent-ici\n");
  const e = { session_id: session() };
  ecrire(d, "src/a.ts", "interditPack(x);\n");
  noter(d, e, "src/a.ts");
  assert.strictEqual(lancer(d, e), null);
});

test("erreur corrigée pendant une réalisation : rappel d'inscrire le piège, une fois par tâche, sans bloquer", () => {
  const d = projet();
  const e = { session_id: session() };
  const SORTIE = path.join(__dirname, "..", "scripts", "sortie-courte.js");
  const lancement = (evenement, commande, options = {}) => {
    const r = spawnSync(process.execPath, [SORTIE], { cwd: d, input: JSON.stringify({ ...e, cwd: d, hook_event_name: evenement, tool_name: "Bash", tool_input: { command: commande, ...options }, tool_response: { stdout: "ok", stderr: "" } }), encoding: "utf8" });
    assert.strictEqual(r.status, 0, r.stderr);
  };
  lancement("PostToolUseFailure", "npx vitest run");
  lancement("PostToolUse", "npx vitest run");
  assert.strictEqual(lancer(d, e), null, "sans réalisation en cours : pas de rappel");
  marqueur(d);
  lancement("PostToolUseFailure", "pulse-aidd preuve etat --exiger suite");
  lancement("PostToolUse", "pulse-aidd preuve etat --exiger suite");
  assert.strictEqual(lancer(d, e), null, "une preuve pas encore à jour relève de la démarche, pas d'un piège du projet");
  lancement("PostToolUseFailure", "npx vitest run");
  lancement("PostToolUse", "npx vitest run", { run_in_background: true });
  assert.strictEqual(lancer(d, e), null, "une commande partie en arrière-plan n'a pas encore réussi");
  lancement("PostToolUse", "npx vitest run");
  const sortie = lancer(d, e);
  assert.ok(!sortie.decision, "le rappel ne bloque pas");
  assert.match(sortie.hookSpecificOutput.additionalContext, /erreur vient d'être corrigée \(« npx vitest run »/);
  assert.match(sortie.hookSpecificOutput.additionalContext, /Pièges et leçons/);
  lancement("PostToolUseFailure", "npx tsc --noEmit");
  lancement("PostToolUse", "npx tsc --noEmit");
  assert.strictEqual(lancer(d, e), null, "même tâche : un seul rappel");
});

test("erreur corrigée et constat dans le même tour : le rappel rejoint la raison du blocage ; deux réussites seules : rien", () => {
  const d = projet();
  const e = { session_id: session() };
  marqueur(d);
  tour.noterControle(e, tour.racineGit(d), "reussite", "npm test");
  tour.noterControle(e, tour.racineGit(d), "reussite", "npm test");
  assert.deepStrictEqual(tour.erreursCorrigees(e, tour.racineGit(d)), []);
  tour.noterControle(e, tour.racineGit(d), "echec", "npm test");
  tour.noterControle(e, tour.racineGit(d), "reussite", "npm test");
  ecrire(d, "src/a.js", "parseFloat(x)\n");
  noter(d, e, "src/a.js");
  const sortie = lancer(d, e);
  assert.strictEqual(sortie.decision, "block");
  assert.match(sortie.reason, /parseFloat[\s\S]*erreur vient d'être corrigée/);
});

test("nouveau composant hors du dossier de son niveau : bloqué ; déjà dans le dernier commit ou bien rangé : rien", () => {
  const git = (d, ...a) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: d, encoding: "utf8" });
  const essai = (fichier, { commite = false } = {}) => {
    const d = projet();
    const entree = { session_id: session() };
    ecrire(d, fichier, "export const A = () => null;\n");
    if (commite) {
      git(d, "add", "-A");
      assert.strictEqual(git(d, "commit", "-q", "-m", "x").status, 0);
    }
    noter(d, entree, fichier);
    return JSON.stringify(lancer(d, entree));
  };
  assert.match(essai("src/features/window/main-window.tsx"), /LRS/);
  assert.doesNotMatch(essai("src/features/window/main-window.tsx", { commite: true }), /LRS/);
  assert.doesNotMatch(essai("src/features/window/sections/main-window.tsx"), /LRS/);
});
