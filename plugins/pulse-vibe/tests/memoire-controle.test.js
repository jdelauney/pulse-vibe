// Tests du contrôle automatique de la mémoire (scripts/memoire-controle.js : pulse-aidd memoire --controle et --a-revoir).
// Lancer : node --test plugins/pulse-vibe/tests/memoire-controle.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const SCRIPT = path.join(__dirname, "..", "scripts", "memoire-controle.js");
const { REGLES, constatsFichier, aRevoir, entreesAncrees } = require(SCRIPT);
const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-memoire-controle-"));
test.after(() => fs.rmSync(BASE, { recursive: true, force: true }));

let n = 0;
function projet(fichiers) {
  const d = fs.mkdtempSync(path.join(BASE, `p${++n}-`));
  for (const [f, contenu] of Object.entries({ "src/lib/prix.ts": "export {};\n", ...fichiers })) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.writeFileSync(path.join(d, f), contenu);
  }
  return d;
}
const TECH = "aidd_docs/memory/technical.md";
const regles = (d, f = TECH) => constatsFichier(d, f).map((c) => c.regle);
const git = (d, ...args) => spawnSync("git", args, { cwd: d, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", ...git.env } });

test("chaque règle a sa gravité, sa raison et sa correction", () => {
  for (const [code, r] of Object.entries(REGLES)) {
    assert.ok(["à corriger", "avertissement"].includes(r.gravite), code);
    assert.ok(r.pourquoi && r.correction, code);
  }
});

// Une fixture qui déclenche chaque règle, et une qui ne la déclenche pas.
const CAS = {
  M1: [`- ${"mot ".repeat(90)}\n`, "- Les prix sont en centimes.\n"],
  M2: ["- Le calcul est dans `src/lib/tva.ts`.\n", "- Le calcul est dans `src/lib/prix.ts` ; voir `next/font/google`.\n"],
  M3: ["- Nom : {{NOM}}\n", "- Nom : Boutique\n"],
  M4: [`- Clé de test : ${["sk", "live", "4eC39HqLyjWDarjtT1zdp7dc"].join("_")}\n`, "- La clé se range dans .env.\n"],
  M6: ["## Conventions propres au projet\n\n- On utilise Next 16.4 pour les pages.\n", "## Décisions techniques\n\n- 2026-12-01 · Passage à Next 16.4. Pourquoi : cache. (US-002)\n"],
  M7: ["## Pièges et leçons\n\n<!-- Une ligne par piège. Supprimer ce commentaire à la première entrée. -->\n- Les dates sont en UTC.\n", "## Pièges et leçons\n\n<!-- Une ligne par piège. Supprimer ce commentaire à la première entrée. -->\n"],
  M8: ["## Décisions techniques\n\n- Base Neon retenue.\n", "## Décisions techniques\n\n- 2026-12-01 · Base Neon retenue. Pourquoi : offre gratuite. (décision de la personne)\n- 2026-11-01 · Connexion par e-mail : voir internal/decisions/0001-connexion.md\n"],
};

for (const [code, [declenche, sain]] of Object.entries(CAS)) {
  test(`${code} : se déclenche sur son cas, et seulement sur lui`, () => {
    assert.ok(regles(projet({ [TECH]: declenche })).includes(code), `${code} attendu`);
    assert.ok(!regles(projet({ [TECH]: sain })).includes(code), `${code} inattendu`);
  });
}

test("M5 : même phrase longue dans deux fichiers de mémoire, ou dans docs/technical.md", () => {
  const phrase = "- Les montants sont toujours stockés en centimes entiers dans la base pour éviter les erreurs d'arrondi.\n";
  assert.ok(regles(projet({ [TECH]: phrase, "aidd_docs/memory/project.md": phrase })).includes("M5"));
  assert.ok(regles(projet({ [TECH]: phrase, "docs/technical.md": `# T\n\n${phrase}` })).includes("M5"));
  assert.ok(!regles(projet({ [TECH]: phrase, "aidd_docs/memory/project.md": "- Autre chose.\n" })).includes("M5"));
});

test("bloc de code ignoré ; constats triés par ligne, avec le fichier et la ligne", () => {
  const d = projet({ [TECH]: "```\n{{exemple}}\n```\n- Nom : {{NOM}}\n- Voir `src/absent.ts`.\n" });
  const c = constatsFichier(d, TECH);
  assert.deepStrictEqual(c.map((x) => x.ou), ["technical.md:4", "technical.md:5"]);
  assert.match(c[0].message, /^M3 .* → remplir/);
});

test("pulse-aidd memoire --controle : bilan sur toute la mémoire, README.md laissé de côté", () => {
  const d = projet({ [TECH]: "- Nom : {{NOM}}\n", "aidd_docs/memory/README.md": "{{ignoré}}\n" });
  const r = spawnSync("node", [SCRIPT, "--controle"], { cwd: d, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: "" } });
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /fichiers: 1/);
  assert.match(r.stdout, /- à corriger · technical\.md:1 · M3/);
  assert.match(r.stdout, /bilan: à corriger/);
});

test("entreesAncrees : fichiers et date, ou date d'une décision", () => {
  const e = entreesAncrees("- Prix en centimes. (fichiers : src/lib/prix.ts, `src/db/schema.ts` ; 2026-11-01)\n- 2026-10-01 · Neon. Pourquoi : gratuit. (fichiers : drizzle.config.ts)\n- Sans date (fichiers : a.ts)\n");
  assert.deepStrictEqual(e.map((x) => [x.fichiers, x.date]), [[["src/lib/prix.ts", "src/db/schema.ts"], "2026-11-01"], [["drizzle.config.ts"], "2026-10-01"]]);
});

test("--a-revoir : fichier modifié après la date de l'entrée, ou supprimé ; modifié avant : non", () => {
  const d = projet({ "src/a.ts": "a\n", "src/b.ts": "b\n" });
  git(d, "init", "-q");
  git(d, "add", "src");
  git.env = { GIT_COMMITTER_DATE: "2026-01-01T12:00:00" };
  git(d, "commit", "-q", "-m", "départ");
  git.env = {};

  fs.mkdirSync(path.join(d, "aidd_docs", "memory"), { recursive: true });
  const hier = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  fs.writeFileSync(
    path.join(d, TECH),
    `- Règle sur a. (fichiers : src/a.ts ; ${hier})\n- Règle sur b. (fichiers : src/b.ts ; 2025-12-01)\n- Règle sur c. (fichiers : src/c.ts ; ${hier})\n`,
  );
  fs.writeFileSync(path.join(d, "src/b.ts"), "b2\n");
  git(d, "add", "src/b.ts");
  git(d, "commit", "-q", "-m", "b change");
  const liste = aRevoir(d);
  assert.deepStrictEqual(liste.map((x) => x.ou), ["technical.md:2", "technical.md:3"]);
  assert.match(liste[0].raison, /src\/b\.ts modifié le \d{4}-\d{2}-\d{2}/);
  assert.match(liste[1].raison, /src\/c\.ts supprimé/);
});

test("--a-revoir sans Git ou sans entrée ancrée : liste vide", () => {
  assert.deepStrictEqual(aRevoir(projet({ [TECH]: "- Règle. (fichiers : src/a.ts ; 2026-01-01)\n" })), [], "hors dépôt Git : rien");

  assert.deepStrictEqual(aRevoir(projet({ [TECH]: "- Règle sans ancrage.\n" })), []);
});
