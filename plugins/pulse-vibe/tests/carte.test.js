// Tests de `pulse-aidd carte` (scripts/carte.js) : la carte d'une tâche, tirée du plan, de l'impact (faux module de
// pack posé sur le projet « reservation ») et des décisions de la mémoire ; sans pack, le bilan est « inconnu ».
// Lancer : node --test plugins/pulse-vibe/tests/carte.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { carte, formater, principal } = require(path.join(RACINE, "scripts", "carte.js"));

const FICHIERS = [
  "src/core/reservations/reserver.ts", "src/core/reservations/regles.ts", "src/core/reservations/__tests__/reserver.test.ts",
  "src/actions/reserver.ts", "src/actions/annuler.action.ts", "app/reserver/page.tsx", "app/planning/page.tsx", "src/lib/planning.ts",
];

const MODULE = `
exports.collecter = () => ({
  elements: [
    { id: "table:reservations", type: "table", titre: "reservations", sources: [{ chemin: "drizzle/meta/0000_snapshot.json" }] },
    { id: "action:reserver", type: "action", titre: "Réserver", sources: [{ chemin: "src/actions/reserver.ts", ligne: 1 }], relations: [{ vers: "table:reservations", nature: "ecrit" }] },
    { id: "lecture:planning", type: "lecture", titre: "Planning", sources: [{ chemin: "src/lib/planning.ts", ligne: 1 }], relations: [{ vers: "table:reservations", nature: "lit" }] },
    { id: "ecran:/reserver", type: "ecran", titre: "Réserver un créneau", sources: [{ chemin: "app/reserver/page.tsx" }] },
    { id: "ecran:/planning", type: "ecran", titre: "Le planning", sources: [{ chemin: "app/planning/page.tsx" }] },
  ],
  fichiers: {
    "src/core/reservations/reserver.ts": ["src/core/reservations/regles.ts"],
    "src/actions/reserver.ts": ["src/core/reservations/reserver.ts"],
    "src/core/reservations/__tests__/reserver.test.ts": ["src/core/reservations/reserver.ts"],
    "app/reserver/page.tsx": ["src/actions/reserver.ts"],
    "app/planning/page.tsx": ["src/lib/planning.ts"],
  },
  dependances: {
    imports: {
      "src/core/reservations/reserver.ts": [{ vers: "src/core/reservations/regles.ts", ligne: 1 }],
      "src/actions/reserver.ts": [{ vers: "src/core/reservations/reserver.ts", ligne: 1 }],
      "app/reserver/page.tsx": [{ vers: "src/actions/reserver.ts", ligne: 1 }],
      "app/planning/page.tsx": [{ vers: "src/lib/planning.ts", ligne: 1 }],
    },
    enveloppes: {},
  },
});
`;

const PLAN = `# Plan – US-002

## Tâches

- [ ] **T1 – Limiter les réservations** · US-002
  - Objectif : une personne ne réserve pas deux fois le même créneau
  - Fichiers : à créer : \`src/actions/limiter.action.ts\`, \`src/core/reservations/limite.ts\` · à modifier : \`src/core/reservations/regles.ts\`, \`src/actions/reserver.ts\`
  - Vérification : US-002 critère 1 – réserver deux fois : un message le refuse
`;

function projet({ module = MODULE, decision = true } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-carte-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  for (const f of FICHIERS) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), "// test : US-002 – réserver\n");
  }
  fs.writeFileSync(path.join(d, "aidd_docs/tasks/ateliers/PLAN-SPEC-US-002-reserver.md"), PLAN);
  if (decision) {
    fs.mkdirSync(path.join(d, "aidd_docs/memory/internal/decisions"), { recursive: true });
    fs.writeFileSync(path.join(d, "aidd_docs/memory/internal/decisions/0001-creneaux.md"), "# Créneaux\n\nLes règles vivent dans src/core/reservations.\n");
    fs.writeFileSync(path.join(d, "aidd_docs/memory/internal/decisions/0002-autre.md"), "# Autre\n\nRien sur ces fichiers.\n");
  }
  const pack = module && path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-carte-module-")), "index.js");
  if (module) fs.writeFileSync(pack, module);
  return { d, pack };
}

test("carte : importeurs des fichiers à modifier, voisin à suivre pour chaque fichier à créer, tests, table et décisions", () => {
  const { d, pack } = projet();
  const c = carte(d, "US-2", "t1", { pack });
  assert.strictEqual(c.tache, "T1 – Limiter les réservations · US-002");
  assert.strictEqual(c.bilan, "calculé");
  const parChemin = Object.fromEntries(c.aModifier.map((e) => [e.chemin, e.importeurs]));
  assert.deepStrictEqual(parChemin["src/core/reservations/regles.ts"], ["src/core/reservations/reserver.ts"]);
  assert.deepStrictEqual(parChemin["src/actions/reserver.ts"], ["app/reserver/page.tsx"]);
  assert.deepStrictEqual(c.aCreer.map((e) => e.modele), ["src/actions/annuler.action.ts", "src/core/reservations/regles.ts"], "même genre de fichier d'abord (.action.ts)");
  assert.deepStrictEqual(c.tests, ["src/core/reservations/__tests__/reserver.test.ts"]);
  assert.deepStrictEqual(c.memeTable, [{ chemin: "src/lib/planning.ts", table: "reservations" }]);
  assert.ok(!c.us.some((u) => u.id === "US-002"), "l'US de la tâche n'est pas sa propre voisine");
  assert.deepStrictEqual(c.decisions, [{ chemin: "aidd_docs/memory/internal/decisions/0001-creneaux.md", cite: "src/core/reservations" }]);
  const texte = formater(c);
  assert.match(texte, /^- src\/actions\/reserver\.ts · importé par app\/reserver\/page\.tsx$/m);
  assert.match(texte, /^- src\/actions\/limiter\.action\.ts · style de src\/actions\/annuler\.action\.ts$/m);
  assert.match(texte, /^tests-existants: 1$/m);
  assert.match(texte, /^decisions: 1$/m);
  assert.ok(texte.split("\n").length < 30, "une carte reste courte");
});

test("carte sans pack : bilan inconnu, jamais « 0 test » ; les fichiers et les décisions restent", () => {
  const { d } = projet({ module: null });
  const texte = formater(carte(d, "US-002", "T1"));
  assert.match(texte, /^bilan: inconnu$/m);
  assert.match(texte, /^raison: .*Grep/m);
  assert.doesNotMatch(texte, /tests-existants: 0|us-voisines: 0|importé par/);
  assert.match(texte, /^- src\/core\/reservations\/regles\.ts$/m);
  assert.match(texte, /^decisions: 1$/m);
});

test("carte : US sans plan, tâche absente, arguments manquants : une raison, jamais d'échec", () => {
  const { d, pack } = projet({ decision: false });
  assert.match(principal(["US-009", "T1", "--pack", pack], d), /bilan: inconnu\nraison: US-009 n'a pas de plan/);
  assert.match(principal(["US-002", "T7", "--pack", pack], d), /n'a pas de tâche T7/);
  assert.match(principal(["US-002"], d), /^erreur: indiquez l'US et la tâche/);
  assert.doesNotMatch(principal(["US-002", "T1", "--pack", pack], d), /^decisions:/m);
});

test("carte : un motif du plan se déplie en fichiers ; un test qui cite un fichier par son nom compte, même hors du graphe", () => {
  const { d, pack } = projet({ decision: false });
  const plan = path.join(d, "aidd_docs/tasks/ateliers/PLAN-SPEC-US-002-reserver.md");
  fs.writeFileSync(plan, PLAN.replace("à modifier : `src/core/reservations/regles.ts`, `src/actions/reserver.ts`", "à modifier : `src/actions/*`"));
  fs.mkdirSync(path.join(d, "__tests__"), { recursive: true });
  fs.writeFileSync(path.join(d, "__tests__/annulation.test.ts"), 'const m = await import("@/actions/annuler.action");\n');
  spawnSync("git", ["add", "-A"], { cwd: d });
  const c = carte(d, "US-002", "T1", { pack });
  assert.deepStrictEqual(c.aModifier.map((e) => e.chemin), ["src/actions/annuler.action.ts", "src/actions/reserver.ts"]);
  assert.ok(c.tests.includes("__tests__/annulation.test.ts"), c.tests.join(", "));
  assert.match(formater(c), /^- src\/actions\/reserver\.ts · importé par app\/reserver\/page\.tsx$/m);
});
