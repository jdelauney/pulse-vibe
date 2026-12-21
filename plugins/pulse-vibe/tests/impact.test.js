// Tests de `pulse-aidd impact` (scripts/impact.js) : ce qu'un changement touche, d'après un faux module de pack posé sur
// le projet « reservation » ; sans pack, le bilan est « inconnu » et n'affiche jamais « 0 touché ».
// Lancer : node --test plugins/pulse-vibe/tests/impact.test.js
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { analyser, formater, principal } = require(path.join(RACINE, "scripts", "impact.js"));

const FICHIERS = [
  "src/core/reservations/regles.ts", "src/core/reservations/reserver.ts", "src/core/reservations/tri.ts",
  "src/core/reservations/__tests__/reserver.test.ts", "src/actions/reserver.ts", "src/lib/planning.ts",
  "app/layout.tsx", "app/reserver/page.tsx", "app/aide/page.tsx", "app/planning/page.tsx", "src/orphelin.ts",
];

const MODULE = `
exports.collecter = () => ({
  elements: [
    { id: "table:reservations", type: "table", titre: "reservations", sources: [{ chemin: "drizzle/meta/0000_snapshot.json" }] },
    { id: "action:reserver", type: "action", titre: "Réserver", sources: [{ chemin: "src/actions/reserver.ts", ligne: 1 }], relations: [{ vers: "table:reservations", nature: "ecrit" }] },
    { id: "lecture:planning", type: "lecture", titre: "Planning", sources: [{ chemin: "src/lib/planning.ts", ligne: 1 }], relations: [{ vers: "table:reservations", nature: "lit" }] },
    { id: "ecran:/reserver", type: "ecran", titre: "Réserver un créneau", sources: [{ chemin: "app/reserver/page.tsx" }] },
    { id: "ecran:/aide", type: "ecran", titre: "Aide", sources: [{ chemin: "app/aide/page.tsx" }] },
    { id: "ecran:/planning", type: "ecran", titre: "Le planning", sources: [{ chemin: "app/planning/page.tsx" }] },
  ],
  fichiers: {
    "src/core/reservations/reserver.ts": ["src/core/reservations/regles.ts"],
    "src/actions/reserver.ts": ["src/core/reservations/reserver.ts"],
    "src/core/reservations/__tests__/reserver.test.ts": ["src/core/reservations/reserver.ts"],
    "app/reserver/page.tsx": ["src/actions/reserver.ts"],
    "app/aide/page.tsx": ["app/reserver/page.tsx", "src/core/reservations/tri.ts"],
    "app/planning/page.tsx": ["src/lib/planning.ts"],
  },
  dependances: {
    imports: {
      "src/core/reservations/reserver.ts": [{ vers: "src/core/reservations/regles.ts", ligne: 1 }],
      "src/actions/reserver.ts": [{ vers: "src/core/reservations/reserver.ts", ligne: 1 }],
      "app/reserver/page.tsx": [{ vers: "src/actions/reserver.ts", ligne: 1 }],
      "app/aide/page.tsx": [{ vers: "src/core/reservations/tri.ts", ligne: 1 }],
      "app/planning/page.tsx": [{ vers: "src/lib/planning.ts", ligne: 1 }],
    },
    enveloppes: { "app/layout.tsx": ["app/reserver/page.tsx", "app/aide/page.tsx", "app/planning/page.tsx"] },
  },
});
`;

function projet(corps = MODULE) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-impact-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  for (const f of FICHIERS) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), "// test : US-002 – réserver\n");
  }
  const pack = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pulse-impact-module-")), "index.js");
  fs.writeFileSync(pack, corps);
  return { d, pack };
}

test("impact : importeurs directs, puis écrans et actions de proche en proche, tests et US", () => {
  const { d, pack } = projet();
  const r = analyser(d, ["src/core/reservations/regles.ts"], { pack });
  assert.deepStrictEqual(r.directs, ["src/core/reservations/reserver.ts"]);
  assert.deepStrictEqual(r.atteints.map((e) => [e.id, e.pas]), [["action:reserver", 2], ["ecran:/reserver", 3]]);
  assert.deepStrictEqual(r.tests, ["src/core/reservations/__tests__/reserver.test.ts"]);
  assert.ok(r.us.some((u) => u.id === "US-002"), JSON.stringify(r.us));
  assert.strictEqual(r.bilan, "calculé");
});

test("impact : un lien d'une page vers une autre n'est pas une dépendance ; un voisin non relié est dit à côté", () => {
  const { d, pack } = projet();
  const r = analyser(d, ["src/core/reservations/regles.ts"], { pack });
  assert.ok(!r.atteints.some((e) => e.id === "ecran:/aide"));
  assert.deepStrictEqual(r.aCote, ["src/core/reservations/tri.ts"]);
});

test("impact : le code relié par la même table est signalé, sans être rangé à côté", () => {
  const { d, pack } = projet();
  assert.deepStrictEqual(analyser(d, ["src/actions/reserver.ts"], { pack }).memeTable, [{ chemin: "src/lib/planning.ts", table: "reservations" }]);
});

test("impact table:<nom> : tout le code qui la lit ou l'écrit, puis ses écrans", () => {
  const { d, pack } = projet();
  const r = analyser(d, ["table:reservations"], { pack });
  assert.deepStrictEqual(r.directs.filter((f) => !f.startsWith("app/")), ["src/actions/reserver.ts", "src/lib/planning.ts"]);
  assert.deepStrictEqual(r.atteints.filter((e) => e.sorte === "écran").map((e) => e.id).sort(), ["ecran:/planning", "ecran:/reserver"]);
});

test("impact : un gabarit commun touche tous les écrans qu'il enveloppe", () => {
  const { d, pack } = projet();
  assert.strictEqual(analyser(d, ["app/layout.tsx"], { pack }).atteints.length, 3);
});

test("impact : sans pack, inconnu et jamais « 0 » ; avec un module en erreur, la raison", () => {
  const { d } = projet();
  const sans = formater(analyser(d, ["src/core/reservations/regles.ts"], {}));
  assert.match(sans, /^bilan: inconnu$/m);
  assert.match(sans, /chercher les usages avec Grep/);
  assert.doesNotMatch(sans, /^(direct|atteint|test|us|a-cote): 0$/m);
  const casse = projet("exports.collecter = () => { throw new Error('panne'); };");
  assert.match(formater(analyser(casse.d, ["src/actions/reserver.ts"], { pack: casse.pack })), /raison: .*panne/);
});

test("impact : cible absente, orpheline, hors du projet ou US sans plan : partiel ou inconnu, avec la raison", () => {
  const { d, pack } = projet();
  assert.strictEqual(analyser(d, ["src/orphelin.ts"], { pack }).bilan, "inconnu");
  const r = analyser(d, ["src/actions/reserver.ts", "src/absent.ts", "../ailleurs.ts", "US-099"], { pack });
  assert.strictEqual(r.bilan, "partiel");
  for (const x of ["src/absent.ts (absent du projet)", "../ailleurs.ts (hors du projet)", "US-099 (aucun plan)"]) assert.ok(r.raison.includes(x), r.raison);
});

test("impact US-XXX : les fichiers « à modifier » du plan, sans l'US demandée dans la liste des US touchées", () => {
  const { d, pack } = projet();
  const dossier = path.join(d, "aidd_docs", "tasks", "essai");
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, "PLAN-SPEC-US-050-essai.md"), "# Plan\n\n## Tâches\n\n- [ ] **T90 – Changer la règle** · US-050\n  - Fichiers : à créer : `src/neuf.ts` · à modifier : `src/core/reservations/regles.ts`\n");
  fs.writeFileSync(path.join(dossier, "US-050-essai.md"), "# US-050 – Essai\n");
  const r = analyser(d, ["US-050"], { pack });
  assert.deepStrictEqual(r.cibles, ["src/core/reservations/regles.ts"]);
  assert.ok(!r.us.some((u) => u.id === "US-050"));
});

test("pulse-aidd impact : sans cible, l'usage ; depuis bash, le code 0", () => {
  assert.match(principal([]), /^erreur: indiquez ce qui change/);
  const { d } = projet();
  const r = spawnSync("bash", [path.join(RACINE, "bin", "pulse-aidd").replace(/\\/g, "/"), "impact", "src/actions/reserver.ts"], { cwd: d, encoding: "utf8" });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.match(r.stdout, /^cible: src\/actions\/reserver\.ts\n[\s\S]*bilan: inconnu/);
});
