// Tests de la base de données de la visite (scripts/overview-pack/schema.js), sur deux instantanés réels de Drizzle
// (PostgreSQL et MySQL, générés par drizzle-kit pour le même schéma : tests/fixtures/overview/pg et mysql).
// Lancer : node --test plugins/pulse-vibe-next/tests/overview-schema.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { lireSchema, motsDuType, objetsCandidats } = require(path.join(__dirname, "..", "scripts", "overview-pack", "schema.js"));

const ESSAIS = path.join(__dirname, "fixtures", "overview");

function lister(dossier) {
  const res = [];
  const parcourir = (rel) => {
    for (const e of fs.readdirSync(path.join(dossier, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) parcourir(r);
      else res.push(r);
    }
  };
  parcourir("");
  return res;
}

function lireEssai(nom, { dates = {}, remplacer = {}, retirer = [] } = {}) {
  const dossier = path.join(ESSAIS, nom);
  const fichiers = lister(dossier).filter((f) => !retirer.some((r) => f.startsWith(r)));
  const lire = (f) => (f in remplacer ? remplacer[f] : fs.readFileSync(path.join(dossier, f), "utf8"));
  return lireSchema(dossier, fichiers, { lire, dateDe: (f) => dates[f] || 1 });
}

const par = (r) => new Map(r.elements.map((e) => [e.id, e]));

for (const nom of ["pg", "mysql"]) {
  test(`schéma ${nom} : cinq tables, colonnes en mots, liens et multiplicités, fichier du code`, () => {
    const r = lireEssai(nom);
    const e = par(r);
    assert.deepStrictEqual([...e.values()].filter((x) => x.type === "table").map((x) => x.id).sort(), ["table:clients", "table:creneaux", "table:profils", "table:reservations", "table:salles"]);
    const res = e.get("table:reservations");
    assert.strictEqual(res.niveau, "repere");
    assert.strictEqual(res.sources[0].chemin, "src/db/reservations/reservations.table.ts");
    assert.ok(res.sources[0].ligne > 1);
    assert.strictEqual(res.sources[1].chemin, "drizzle/meta/0000_snapshot.json");
    const liens = res.details.liensTables.map((l) => `${l.vers}:${l.multiplicite}`).sort();
    assert.deepStrictEqual(liens, ["table:clients:plusieurs-vers-un", "table:creneaux:plusieurs-vers-un"], "l'index unique composé ne change pas la multiplicité");
    assert.deepStrictEqual(e.get("table:profils").details.liensTables.map((l) => l.multiplicite), ["un-vers-un"]);
    assert.strictEqual(e.get("table:creneaux").details.liensTables[0].suppression, "cascade");
    const statut = res.details.colonnes.find((c) => c.nom === "statut");
    assert.deepStrictEqual(statut.choix, ["en_attente", "confirmee", "annulee"]);
    assert.strictEqual(statut.type, "choix parmi une liste");
    assert.strictEqual(res.details.colonnes.find((c) => c.nom === "cree_le").type, "date et heure");
    assert.strictEqual(res.details.colonnes.find((c) => c.nom === "cree_le").technique, true);
    assert.strictEqual(res.details.colonnes.find((c) => c.nom === "id").cle, true);
    assert.strictEqual(e.get("table:clients").details.colonnes.find((c) => c.nom === "email").unique, true);
    assert.ok(res.relations.some((x) => x.vers === "table:creneaux" && x.nature === "reference"));
    assert.deepStrictEqual(res.details.index, [{ nom: "res_unique", colonnes: ["creneau_id", "client_id"], unique: true }], "index lus, colonnes dans l'ordre");
    assert.ok(e.get("table:clients").details.index.some((i) => i.unique && i.colonnes.join() === "email"), "contrainte d'unicité comptée comme index unique");
    assert.ok(res.liens.includes("objet:reservation"));
    if (nom === "pg") assert.deepStrictEqual(e.get("enumeration:statut_reservation").details.valeurs, ["en_attente", "confirmee", "annulee"]);
  });
}

test("schéma : fichier de tables modifié après l'instantané, table absente de l'instantané : à confirmer", () => {
  const perime = lireEssai("pg", { dates: { "src/db/reservations/reservations.table.ts": 10, "drizzle/meta/0000_snapshot.json": 5 } });
  const r = par(perime).get("table:reservations");
  assert.strictEqual(r.niveau, "a-confirmer");
  assert.match(r.raison, /a changé après le dernier instantané.*npm run db:generate/);
  const fichier = "src/db/reservations/reservations.table.ts";
  const ajout = fs.readFileSync(path.join(ESSAIS, "pg", fichier), "utf8") + '\nexport const avis = pgTable("avis", { id: uuid().primaryKey() });\n';
  const nouvelle = par(lireEssai("pg", { remplacer: { [fichier]: ajout } })).get("table:avis");
  assert.strictEqual(nouvelle.niveau, "a-confirmer");
  assert.match(nouvelle.raison, /absente du dernier instantané/);
});

test("schéma : sans instantané, ou de version inconnue, les tables du code restent, à confirmer, sans erreur", () => {
  const sans = lireEssai("pg", { retirer: ["drizzle/"] });
  assert.strictEqual(sans.elements.filter((x) => x.type === "table").length, 5);
  assert.ok(sans.elements.every((x) => x.niveau === "a-confirmer" && /sans instantané.*npm run db:generate/.test(x.raison)));
  const snap = JSON.parse(fs.readFileSync(path.join(ESSAIS, "pg", "drizzle/meta/0000_snapshot.json"), "utf8"));
  const inconnue = lireEssai("pg", { remplacer: { "drizzle/meta/0000_snapshot.json": JSON.stringify({ ...snap, version: "9" }) } });
  assert.match(inconnue.elements[0].raison, /Format de migration inconnu \(version 9 postgresql\)/);
  const illisible = lireEssai("pg", { remplacer: { "drizzle/meta/0000_snapshot.json": "{" } });
  assert.deepStrictEqual(illisible.illisibles, ["drizzle/meta/0000_snapshot.json (JSON illisible)"]);
});

test("schéma : types en mots et objets candidats du glossaire", () => {
  assert.strictEqual(motsDuType("varchar(36)"), "identifiant");
  assert.strictEqual(motsDuType("integer"), "nombre entier");
  assert.strictEqual(motsDuType("boolean"), "oui ou non");
  assert.strictEqual(motsDuType("timestamp with time zone"), "date et heure");
  assert.strictEqual(motsDuType("numeric(10, 2)"), "nombre à virgule");
  assert.ok(objetsCandidats("creneaux").includes("objet:creneau"));
  assert.ok(objetsCandidats("reservations").includes("objet:reservation"));
});
