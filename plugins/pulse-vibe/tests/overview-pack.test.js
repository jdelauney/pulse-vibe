// Tests du contrat entre la visite et le module d'un pack de pile (scripts/overview/pack.js, SourcePack et rattachement
// de collecter.js) : un faux module qui répond, qui plante, qui dépasse le délai ; éléments mal formés écartés ;
// éléments du code rattachés à une US par un test qui les importe, ou par le plan qui nomme leur fichier.
// Lancer : node --test plugins/pulse-vibe/tests/overview-pack.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));
const { lancerPack } = require(path.join(RACINE, "scripts", "overview", "pack.js"));
const { valider } = require(path.join(RACINE, "scripts", "overview", "format.js"));

function projet() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-pack-"));
  fs.cpSync(path.join(__dirname, "fixtures", "overview", "reservation"), d, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: d });
  return d;
}

function module(corps) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-module-"));
  const f = path.join(d, "index.js");
  fs.writeFileSync(f, corps);
  return f;
}

// Le code de la fixture : une action importée par le test unitaire de US-002, un écran que rien ne relie, une
// lecture nommée par le plan de US-002.
const REPONDANT = `
exports.collecter = ({ racine, fichiers }) => ({
  elements: [
    { id: "action:reserver", type: "action", titre: "Réserver un créneau", niveau: "repere", sources: [{ chemin: "src/app/actions/reserver.ts", ligne: 3 }], relations: [{ vers: "table:reservations", nature: "ecrit" }] },
    { id: "table:reservations", type: "table", titre: "reservations", niveau: "repere", sources: [{ chemin: "drizzle/meta/0000_snapshot.json" }] },
    { id: "ecran:/aide", type: "ecran", titre: "Aide", niveau: "repere", sources: [{ chemin: "src/app/aide/page.tsx" }] },
    { id: "lecture:creneaux", type: "lecture", titre: "Les créneaux libres", niveau: "repere", sources: [{ chemin: "src/core/creneaux/lire.ts" }] },
    { id: "mal:forme", type: "inconnu", titre: "?", sources: [] },
    { id: "action:hors", type: "action", titre: "Hors", sources: [{ chemin: "C:/ailleurs/x.ts" }] },
  ],
  fichiers: {
    "src/core/reservations/__tests__/reserver.test.ts": ["src/core/reservations/reserver.ts"],
    "src/core/reservations/reserver.ts": ["src/app/actions/reserver.ts"],
  },
  illisibles: ["src/enorme.ts (plus de 200 Ko)"],
  vus: fichiers.length > 0 && !fichiers.some((f) => /\\.env/.test(f)),
});
`;

test("pack : un module qui répond est fusionné ; éléments mal formés écartés et comptés", () => {
  const d = projet();
  fs.writeFileSync(path.join(d, ".env"), "SECRET=1\n");
  const inv = new Collecte(d, { pack: module(REPONDANT) }).lancer().toJSON();
  assert.deepStrictEqual(valider(inv), []);
  const par = new Map(inv.elements.map((e) => [e.id, e]));
  assert.ok(par.get("action:reserver"));
  assert.deepStrictEqual(par.get("action:reserver").relations, [{ vers: "table:reservations", nature: "ecrit" }]);
  assert.ok(!par.has("mal:forme") && !par.has("action:hors"));
  assert.ok(inv.meta.perimetre.illisibles.includes("2 éléments du code mal formés, écartés"), inv.meta.perimetre.illisibles.join(" | "));
  assert.ok(inv.meta.perimetre.illisibles.includes("src/enorme.ts (plus de 200 Ko)"));
  assert.strictEqual(inv.meta.code.elements, 4);
});

test("pack : rattachement par un test qui importe (à deux fichiers près), par le plan, sinon écart", () => {
  const d = projet();
  const plan = path.join(d, "aidd_docs", "tasks", "ateliers", "PLAN-SPEC-US-002-reserver.md");
  fs.appendFileSync(plan, "\n- Fichiers : `src/core/creneaux/lire.ts`\n");
  const par = new Map(new Collecte(d, { pack: module(REPONDANT) }).lancer().toJSON().elements.map((e) => [e.id, e]));
  assert.ok(par.get("action:reserver").liens.includes("us:US-002"), "action importée par le test de US-002");
  assert.ok(par.get("us:US-002").liens.includes("action:reserver"));
  assert.ok(par.get("lecture:creneaux").liens.includes("us:US-002"), "lecture nommée par le plan");
  assert.strictEqual(par.get("lecture:creneaux").details.rattachement, "plan");
  assert.strictEqual(par.get("ecran:/aide").details.ecart, "non-decrit");
  assert.match(par.get("ecran:/aide").raison, /aucun test étiqueté ni aucun plan/);
  assert.ok(!(par.get("table:reservations").details || {}).ecart, "une table n'est pas un écart à elle seule");
});

test("pack : module en erreur, trop long ou introuvable : la visite continue, la raison est notée", () => {
  const d = projet();
  const plante = new Collecte(d, { pack: module("exports.collecter = () => { throw new Error('schéma illisible'); };") }).lancer().toJSON();
  assert.ok(plante.meta.perimetre.illisibles.some((x) => /module de visite du pack en erreur : schéma illisible/.test(x)), plante.meta.perimetre.illisibles.join(" | "));
  assert.ok(plante.elements.some((e) => e.id === "us:US-002"), "les documents restent lus");
  const lent = lancerPack(module("exports.collecter = () => new Promise(() => setInterval(() => {}, 1000));"), {}, { delai: 1500 });
  assert.strictEqual(lent.ok, false);
  assert.match(lent.raison, /arrêté au bout de 2 s/);
  assert.match(lancerPack(path.join(os.tmpdir(), "absent-pulse.js"), {}).raison, /introuvable/);
  assert.match(lancerPack(module("exports.collecter = () => ({ rien: 1 });"), {}).raison, /sortie illisible/);
});

test("pack : le module reçoit la liste des fichiers du projet, sans les fichiers d'environnement", () => {
  const d = projet();
  fs.writeFileSync(path.join(d, ".env.local"), "SECRET=1\n");
  const f = module("exports.collecter = ({ fichiers }) => ({ elements: [], envs: fichiers.filter((x) => /\\.env/.test(x)).length, n: fichiers.length });");
  const r = lancerPack(f, { racine: d, fichiers: new Collecte(d).listerFichiers() });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.sortie.envs, 0);
  assert.ok(r.sortie.n > 5);
});

test("pulse-aidd overview : le pack déclaré passe son module (ligne overview: de son info)", () => {
  const d = projet();
  const bin = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-overview-bin-"));
  const mod = module(REPONDANT).split("\\").join("/");
  fs.writeFileSync(path.join(bin, "pulse-pile-essai"), `#!/usr/bin/env bash\n[ "$1" = info ] && printf 'id: essai\\noverview: %s\\n' "${mod}"\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(d, "docs", "technical.md"), "# Technique\n\n**Pack de pile Pulse** : essai\n");
  const r = spawnSync("bash", [path.join(RACINE, "bin", "pulse-aidd"), "overview", "collecter"], { cwd: d, encoding: "utf8", env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` } });
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Code de l'application lu avec le pack essai \(TypeScript\) : 4 éléments\./);
});

test("pack : un titre « US-002 – … » sans numéro de scénario rattache le code importé ; le rattachement suit les liens du pack", () => {
  const d = projet();
  fs.mkdirSync(path.join(d, "src", "core", "__tests__"), { recursive: true });
  fs.writeFileSync(path.join(d, "src", "core", "__tests__", "page.test.ts"), 'it("US-002 – la page des réservations s\'affiche", () => {});\n');
  const mod = module(`
exports.collecter = () => ({
  elements: [
    { id: "ecran:/reservations", type: "ecran", titre: "Réservations", niveau: "repere", sources: [{ chemin: "app/reservations/page.tsx" }], relations: [{ vers: "action:annuler", nature: "appelle" }] },
    { id: "action:annuler", type: "action", titre: "Annuler", niveau: "repere", sources: [{ chemin: "src/features/reservations/actions/annuler.action.ts" }], relations: [{ vers: "champ:motif", nature: "contient" }, { vers: "table:reservations", nature: "ecrit" }] },
    { id: "champ:motif", type: "champ", titre: "Motif", niveau: "repere", sources: [{ chemin: "src/features/reservations/schemas/annuler.schema.ts" }] },
    { id: "table:reservations", type: "table", titre: "reservations", niveau: "repere", sources: [{ chemin: "src/db/reservations/reservation.table.ts" }] },
  ],
  fichiers: { "src/core/__tests__/page.test.ts": ["app/reservations/page.tsx"] },
});`);
  const par = new Map(new Collecte(d, { pack: mod }).lancer().toJSON().elements.map((e) => [e.id, e]));
  assert.ok(par.get("ecran:/reservations").liens.includes("us:US-002"), "fichier de test titré US-002");
  assert.ok(par.get("action:annuler").liens.includes("us:US-002"), "un pas : l'action que l'écran appelle");
  assert.ok(par.get("champ:motif").liens.includes("us:US-002"), "deux pas : le champ que l'action demande");
  assert.ok(!par.get("table:reservations").liens.includes("us:US-002"), "une table écrite n'est pas suivie");
  assert.ok(!(par.get("action:annuler").details || {}).ecart);
});
