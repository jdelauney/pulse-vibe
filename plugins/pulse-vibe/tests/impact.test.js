// Tests de `pulse-aidd impact` (scripts/impact.js) : ce qu'un changement touche, d'après un faux module de pack posé sur
// le projet « reservation » ; sans pack, le bilan est « inconnu » et n'affiche jamais « 0 touché ».
// Lancer : node --test plugins/pulse-vibe/tests/impact.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { analyser, formater, phrase, principal } = require(path.join(RACINE, "scripts", "impact.js"));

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

const git = (d, ...args) => spawnSync("git", ["-c", "user.email=a@b.c", "-c", "user.name=essai", ...args], { cwd: d, encoding: "utf8" });
function projetEnregistre(corps) {
  const p = projet(corps);
  git(p.d, "add", "-A");
  assert.strictEqual(git(p.d, "commit", "-q", "-m", "départ").status, 0);
  return p;
}
const lancerIci = (d, pack, ...args) => principal(["--changements", ...args, "--pack", pack], d);

test("impact --changements : la page qui dépend du changement est à réessayer, sa voisine non ; un test inchangé est dit inchangé", () => {
  const { d, pack } = projetEnregistre();
  assert.match(lancerIci(d, pack), /^bilan: aucun$/m, "rien de changé");
  assert.doesNotMatch(lancerIci(d, pack, "--phrase"), /a-reessayer/, "rien de changé : aucune phrase");
  fs.appendFileSync(path.join(d, "src/core/reservations/regles.ts"), "// changé\n");
  const sortie = lancerIci(d, pack);
  assert.match(sortie, /^cible: src\/core\/reservations\/regles\.ts$/m);
  assert.match(sortie, /^a-reessayer: Ce changement touche aussi la page « Réserver un créneau » : réessayez-la\.$/m);
  assert.match(sortie, /reserver\.test\.ts · inchangé/);
  assert.doesNotMatch(sortie, /planning|Aide/);
  fs.appendFileSync(path.join(d, "src/core/reservations/__tests__/reserver.test.ts"), "// changé\n");
  assert.match(lancerIci(d, pack), /reserver\.test\.ts · modifié aussi/);
  assert.deepStrictEqual(lancerIci(d, pack, "--phrase").split("\n").map((l) => l.split(":")[0]), ["a-reessayer", "bilan"]);
});

test("impact --changements : --us écarte les écrans de cette US ; un écran changé lui-même n'est pas « touché aussi »", () => {
  const { d, pack } = projetEnregistre();
  fs.appendFileSync(path.join(d, "src/core/reservations/regles.ts"), "// changé\n");
  // L'écran est relié à US-002 par le test étiqueté qui l'ouvre.
  const avecTest = projetEnregistre(MODULE.replace('"app/reserver/page.tsx": ["src/actions/reserver.ts"],', '"app/reserver/page.tsx": ["src/actions/reserver.ts"],\n    "e2e/reserver.spec.ts": ["app/reserver/page.tsx"],'));
  fs.appendFileSync(path.join(avecTest.d, "src/core/reservations/regles.ts"), "// changé\n");
  assert.match(lancerIci(avecTest.d, avecTest.pack, "--phrase"), /Réserver un créneau/);
  assert.match(lancerIci(avecTest.d, avecTest.pack, "--phrase", "--us", "US-2"), /^a-reessayer: aucune autre page repérée$/m);
  assert.match(lancerIci(avecTest.d, avecTest.pack, "--phrase", "--us", "US-001"), /Réserver un créneau/);
  fs.appendFileSync(path.join(d, "app/reserver/page.tsx"), "// changé\n");
  assert.match(lancerIci(d, pack, "--phrase"), /aucune autre page repérée/);
});

test("impact --changements : fichier supprimé → partiel ; document ou fichier neuf que rien n'utilise → aucun ; sans pack → inconnu, sans phrase", () => {
  const { d, pack } = projetEnregistre();
  fs.appendFileSync(path.join(d, "docs/brief.md"), "\nUne phrase.\n");
  fs.writeFileSync(path.join(d, "src/neuf.ts"), "");
  assert.match(lancerIci(d, pack), /^bilan: aucun$/m);
  fs.rmSync(path.join(d, "src/orphelin.ts"));
  fs.appendFileSync(path.join(d, "src/core/reservations/regles.ts"), "// changé\n");
  assert.match(lancerIci(d, pack), /bilan: partiel\nraison: src\/orphelin\.ts \(absent du projet\)/);
  const sans = principal(["--changements", "--phrase"], d);
  assert.match(sans, /^bilan: inconnu/);
  assert.doesNotMatch(sans, /a-reessayer/);
});

test("impact --changements --depuis : compte les enregistrements faits depuis ce commit et le travail en cours ; commit inconnu ou absent → inconnu", () => {
  const { d, pack } = projetEnregistre();
  const depart = git(d, "rev-parse", "HEAD").stdout.trim();
  assert.match(lancerIci(d, pack, "--phrase", "--depuis", depart), /^bilan: aucun$/m, "rien depuis le départ");
  fs.appendFileSync(path.join(d, "src/core/reservations/regles.ts"), "// changé\n");
  assert.match(lancerIci(d, pack, "--phrase", "--depuis", depart), /Réserver un créneau/, "travail en cours compris");
  git(d, "commit", "-qam", "feat(T1): règles");
  fs.writeFileSync(path.join(d, "docs/note.md"), "une note\n");
  git(d, "add", "-A");
  git(d, "commit", "-qm", "docs: note");
  assert.match(lancerIci(d, pack, "--phrase"), /^bilan: aucun$/m, "tout est enregistré : sans --depuis, rien à dire");
  assert.match(lancerIci(d, pack, "--phrase", "--depuis", depart), /^a-reessayer: .*Réserver un créneau.*réessayez-la\.\nbilan: calculé$/);
  for (const faux of ["abcdef1", "--output=vole.txt"]) assert.match(lancerIci(d, pack, "--phrase", "--depuis", faux), /^bilan: inconnu\nraison: le commit « .* » est introuvable/);
  assert.ok(!fs.existsSync(path.join(d, "vole.txt")), "une option de Git ne passe jamais pour un commit");
  assert.match(principal(["--pack", pack, "--changements", "--depuis"], d), /indiquez le commit de départ/);
});

test("impact : la phrase nomme trois pages au plus, et tait une adresse à trou", () => {
  const p = (titre, adresse) => ({ titre, adresse });
  assert.strictEqual(phrase([]), "");
  assert.strictEqual(phrase([p("Planning", "/planning")]), "Ce changement touche aussi la page « Planning » (/planning) : réessayez-la.");
  assert.strictEqual(phrase([p("A", "/a"), p("Fiche", "/a/:id")]), "Ce changement touche aussi les pages « A » (/a) et « Fiche » : réessayez-les.");
  assert.match(phrase(["A", "B", "C", "D", "E"].map((t) => p(t))), /« A », « B », « C » et 2 autres : réessayez-les\.$/);
});

test("la fiche de test demande les pages à réessayer, test groupé compris ; /pulse:implement et /pulse:spirc peuvent les calculer", () => {
  const lire = (...p) => fs.readFileSync(path.join(__dirname, "..", ...p), "utf8");
  assert.match(lire("templates", "smoke-test.md"), /pulse-aidd impact --changements --phrase --us <US-XXX>.*--depuis <départ>/);
  for (const c of ["implement", "spirc"]) assert.match(lire("skills", c, "SKILL.md"), /^allowed-tools:.*Bash\(pulse-aidd impact \*\)/m, c);
});
