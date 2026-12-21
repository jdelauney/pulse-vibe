// Tests des dépendances de la visite (scripts/overview/graphe.js, lot K) : boucles d'imports (Tarjan itératif, boucle
// la plus courte), sens à vérifier d'après les règles d'un pack, groupes et liens ; et leur passage dans l'inventaire
// par la collecte (meta.code.dependances, meta.code.complexite : 10 au plus, au-dessus de 10).
// Lancer : node --test plugins/pulse-vibe/tests/overview-graphe.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { dependances, boucles } = require(path.join(RACINE, "scripts", "overview", "graphe.js"));
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));

const SENS = [
  { depuis: "src/core/", interdit: [{ paquets: ["drizzle-orm"], libelle: "Drizzle" }, { dossier: "src/db/", libelle: "db/" }] },
  { depuis: "src/lib/", interdit: [{ dossier: "src/core/", saufTypes: true, libelle: "la logique métier de core/" }] },
  { depuis: "src/adapters/", interdit: [{ dossier: "src/db/", libelle: "db/" }], sauf: [{ depuis: "src/adapters/auth/", dossier: "src/db/" }] },
  { depuis: "src/features/", interdit: [{ dossier: "app/", libelle: "app/" }] },
];

test("boucles : deux fichiers, trois fichiers, aucune ; la boucle la plus courte est suivie", () => {
  assert.deepStrictEqual(boucles({ a: ["b"], b: ["a"] }), [{ fichiers: ["a", "b"], chemin: ["a", "b", "a"] }]);
  assert.deepStrictEqual(boucles({ a: ["b"], b: ["c"], c: ["a"] }), [{ fichiers: ["a", "b", "c"], chemin: ["a", "b", "c", "a"] }]);
  assert.deepStrictEqual(boucles({ a: ["b", "c"], b: ["c"], c: [] }), []);
  // a → b → c → d → a, et un raccourci c → a : la plus courte passe par trois fichiers.
  assert.deepStrictEqual(boucles({ a: ["b"], b: ["c"], c: ["d", "a"], d: ["a"] })[0].chemin, ["a", "b", "c", "a"]);
});

test("boucles : 5 000 fichiers en chaîne puis bouclés, sans dépasser la pile d'appels", () => {
  const g = {};
  for (let i = 0; i < 5000; i++) g[`f${i}`] = [`f${i + 1}`];
  g.f5000 = ["f0"];
  const [b] = boucles(g);
  assert.strictEqual(b.fichiers.length, 5001);
  assert.strictEqual(b.chemin.length, 5002);
});

test("dépendances : core → Drizzle et core → db signalés ; features → core, types de core dans lib, exception d'auth non signalés", () => {
  const d = dependances({
    imports: {
      "src/core/factures/facture.rules.ts": [{ vers: "src/db/factures/facture.table.ts", ligne: 3 }],
      "src/features/factures/actions/creer.action.ts": [{ vers: "src/core/factures/facture.rules.ts", ligne: 2 }],
      "src/lib/format.ts": [{ vers: "src/core/factures/facture.entity.ts", ligne: 1, types: true }],
      "src/lib/calcul.ts": [{ vers: "src/core/factures/facture.rules.ts", ligne: 5 }],
      "src/adapters/auth/auth.adapter.ts": [{ vers: "src/db/compte/auth.table.ts", ligne: 4 }],
      "src/adapters/email/email.adapter.ts": [{ vers: "src/db/compte/auth.table.ts", ligne: 6 }],
    },
    paquets: { "src/core/factures/facture.rules.ts": [{ nom: "drizzle-orm", ligne: 1 }], "src/db/factures/facture.table.ts": [{ nom: "drizzle-orm", ligne: 1 }] },
    groupes: {},
    sens: SENS,
  });
  assert.deepStrictEqual(d.sens.map((s) => `${s.de}:${s.ligne} → ${s.vers}`), [
    "src/adapters/email/email.adapter.ts:6 → src/db/compte/auth.table.ts",
    "src/core/factures/facture.rules.ts:1 → drizzle-orm",
    "src/core/factures/facture.rules.ts:3 → src/db/factures/facture.table.ts",
    "src/lib/calcul.ts:5 → src/core/factures/facture.rules.ts",
  ]);
  assert.strictEqual(d.sens[1].regle, "src/core/ laisse de côté Drizzle");
});

test("dépendances : groupes, liens comptés entre groupes, groupe entièrement fourni par Pulse ; entrée vide", () => {
  const d = dependances({
    imports: {
      "app/page.tsx": [{ vers: "src/features/f/a.ts", ligne: 1 }, { vers: "src/lib/u.ts", ligne: 2 }],
      "src/features/f/a.ts": [{ vers: "src/features/f/b.ts", ligne: 1 }, { vers: "src/lib/u.ts", ligne: 2 }],
      "src/features/f/b.ts": [{ vers: "src/lib/u.ts", ligne: 1 }],
    },
    groupes: { "app/page.tsx": "app", "src/features/f/a.ts": "src/features/f", "src/features/f/b.ts": "src/features/f", "src/lib/u.ts": "src/lib" },
    fourni: ["src/lib/u.ts"],
  });
  assert.deepStrictEqual(d.groupes.map((g) => [g.id, g.fichiers.length, Boolean(g.fourni)]), [["app", 1, false], ["src/features/f", 2, false], ["src/lib", 1, true]]);
  assert.deepStrictEqual(d.liens, [{ de: "app", vers: "src/features/f", nombre: 1 }, { de: "app", vers: "src/lib", nombre: 1 }, { de: "src/features/f", vers: "src/lib", nombre: 2 }]);
  assert.deepStrictEqual(dependances(null), { groupes: [], liens: [], boucles: [], sens: [], fichiers: 0 });
});

test("collecte : meta.code reçoit les dépendances et les 10 fonctions les plus complexes au-dessus de 10", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-graphe-"));
  spawnSync("git", ["init", "-q"], { cwd: d });
  fs.mkdirSync(path.join(d, "docs"));
  fs.writeFileSync(path.join(d, "docs", "brief.md"), "# Brief\n\nUne application.\n");
  const mod = path.join(d, "module-pack.js");
  const cx = Array.from({ length: 14 }, (_, i) => ({ chemin: `src/f${i}.ts`, nom: `f${i}`, ligne: 1, valeur: 5 + i }));
  cx.push({ chemin: "C:/absolu.ts", nom: "x", ligne: 1, valeur: 40 });
  fs.writeFileSync(mod, `exports.collecter = () => (${JSON.stringify({ elements: [], dependances: { imports: { "src/a.ts": [{ vers: "src/b.ts", ligne: 1 }], "src/b.ts": [{ vers: "src/a.ts", ligne: 2 }] }, groupes: { "src/a.ts": "src", "src/b.ts": "src" } }, complexite: cx })});`);
  const meta = new Collecte(d, { pack: mod }).lancer().toJSON().meta;
  assert.strictEqual(meta.code.dependances.boucles.length, 1);
  assert.deepStrictEqual(meta.code.dependances.boucles[0].etapes, [{ de: "src/a.ts", vers: "src/b.ts", ligne: 1 }, { de: "src/b.ts", vers: "src/a.ts", ligne: 2 }]);
  assert.deepStrictEqual(meta.code.complexite.map((c) => c.valeur), [18, 17, 16, 15, 14, 13, 12, 11], "au-dessus de 10, chemin absolu écarté");
});
