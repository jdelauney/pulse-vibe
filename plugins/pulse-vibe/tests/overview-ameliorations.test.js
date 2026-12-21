// Tests des améliorations de la visite (spec du 2026-12-18, lot E) : comparaison avec la visite précédente
// (changements.js, rotation de l'inventaire), fiches de test à la main, historique Git des US, mise en ligne.
// Lancer : node --test plugins/pulse-vibe/tests/overview-ameliorations.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const RACINE = path.join(__dirname, "..");
const ESSAIS = path.join(__dirname, "fixtures", "overview");
const { Collecte } = require(path.join(RACINE, "scripts", "overview", "collecter.js"));
const { valider } = require(path.join(RACINE, "scripts", "overview", "format.js"));
const { comparer, empreinte, compterEcarts } = require(path.join(RACINE, "scripts", "overview", "changements.js"));
const { construire, dossierVisite, ecrireInventaire } = require(path.join(RACINE, "scripts", "overview", "construire.js"));

const git = (cwd, ...args) => spawnSync("git", ["-c", "user.name=Essai", "-c", "user.email=essai@exemple.fr", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });
function projet(nom) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-overview-${nom}-`));
  fs.cpSync(path.join(ESSAIS, nom), dossier, { recursive: true });
  git(dossier, "init", "-q");
  return dossier;
}
const par = (inv) => new Map(inv.elements.map((e) => [e.id, e]));

test("changements : nouveaux, modifiés, retirés ; un numéro de ligne seul ne compte pas", () => {
  const avant = { meta: { date: "2026-12-01T10:00:00.000Z" }, elements: [
    { id: "table:a", type: "table", titre: "a", niveau: "repere", sources: [{ chemin: "x.ts", ligne: 3 }], liens: [] },
    { id: "table:b", type: "table", titre: "b", niveau: "repere", sources: [{ chemin: "y.ts", ligne: 1 }], liens: [] },
    { id: "ecran:/c", type: "ecran", titre: "c", niveau: "repere", sources: [], liens: [], details: { ecart: "non-decrit" } },
  ] };
  const apres = { meta: {}, elements: [
    { id: "table:a", type: "table", titre: "a", niveau: "repere", sources: [{ chemin: "x.ts", ligne: 9 }], liens: [] },
    { id: "table:b", type: "table", titre: "b2", niveau: "repere", sources: [{ chemin: "y.ts", ligne: 1 }], liens: [] },
    { id: "table:d", type: "table", titre: "d", niveau: "repere", sources: [], liens: [] },
  ] };
  const c = comparer(avant, apres);
  assert.deepStrictEqual(c.nouveaux.map((e) => e.id), ["table:d"]);
  assert.deepStrictEqual(c.modifies.map((e) => e.id), ["table:b"]);
  assert.deepStrictEqual(c.retires.map((e) => e.id), ["ecran:/c"]);
  assert.strictEqual(c.date, "2026-12-01T10:00:00.000Z");
  assert.deepStrictEqual(c.ecartsAvant, { nonRepere: 0, nonDecrit: 1, aConfirmer: 0 });
  assert.strictEqual(comparer(null, apres), null, "première visite : rien à comparer");
  const h = { id: "us:US-001", type: "us", titre: "x", niveau: "decrit", sources: [], liens: [], details: { historique: [{ date: "2026-12-01", message: "feat(T1): a" }] } };
  assert.strictEqual(empreinte(h), empreinte({ ...h, details: { historique: [] } }), "l'historique Git ne compte pas comme une modification");
  assert.deepStrictEqual(compterEcarts([]), { nonRepere: 0, nonDecrit: 0, aConfirmer: 0 });
});

test("changements : l'inventaire précédent est gardé seulement quand le contenu change ; construire les compare", () => {
  const d = projet("reservation");
  const { dossier } = dossierVisite(d);
  fs.mkdirSync(path.join(dossier, "donnees"), { recursive: true });
  const premier = new Collecte(d).lancer().toJSON();
  ecrireInventaire(dossier, premier);
  assert.ok(!fs.existsSync(path.join(dossier, "donnees", "inventaire.precedent.json")));
  assert.strictEqual(construire(d).inventaire.meta.changements, undefined, "première visite");
  ecrireInventaire(dossier, new Collecte(d).lancer().toJSON());
  assert.ok(!fs.existsSync(path.join(dossier, "donnees", "inventaire.precedent.json")), "rien n'a changé : pas de précédent");
  fs.writeFileSync(path.join(d, "aidd_docs", "tasks", "ateliers", "US-003-annuler.md"), "# US-003 – Annuler une réservation\n\nEn tant que client, je souhaite annuler afin de libérer la place.\n");
  ecrireInventaire(dossier, new Collecte(d).lancer().toJSON());
  ecrireInventaire(dossier, new Collecte(d).lancer().toJSON());
  const c = construire(d).inventaire.meta.changements;
  assert.ok(c, "le précédent est gardé, même après une relance sans changement");
  assert.ok(c.modifies.some((e) => e.id === "us:US-003") || c.nouveaux.some((e) => e.id === "us:US-003"), JSON.stringify(c));
  assert.match(construire(d).inventaire.meta.racine, /^[^\\]+$/, "chemin du projet en barres obliques");
});

test("collecte : fiche de test à la main, historique Git des US par leurs tâches, mise en ligne", () => {
  const d = projet("reservation");
  fs.writeFileSync(path.join(d, "aidd_docs", "tasks", "ateliers", "SMOKE-TEST-US-002-reserver.md"), "# Tester la réservation\n\n1. Ouvrez la page des créneaux.\n");
  fs.writeFileSync(path.join(d, "CLAUDE.md"), "# Atelier\n\nSite en ligne : https://atelier.exemple.fr\n");
  fs.mkdirSync(path.join(d, ".github", "workflows"), { recursive: true });
  fs.writeFileSync(path.join(d, ".github", "workflows", "ci.yml"), "name: ci\n");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "chore: départ");
  fs.writeFileSync(path.join(d, "a.txt"), "a\n");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "feat(T2): action réserver");
  const inv = new Collecte(d).lancer().toJSON();
  assert.deepStrictEqual(valider(inv), []);
  const e = par(inv);
  const fiche = e.get("fiche-test:smoke-test-us-002-reserver");
  assert.ok(fiche, "fiche de test lue");
  assert.strictEqual(fiche.titre, "Tester la réservation");
  assert.ok(e.get("us:US-002").liens.includes(fiche.id));
  assert.deepStrictEqual(e.get("us:US-002").details.historique.map((h) => h.message), ["feat(T2): action réserver"], "T2 est dans le plan de US-002 ; « chore » sans tâche n'est rattaché à rien");
  assert.match(e.get("us:US-002").details.historique[0].date, /^\d{4}-\d{2}-\d{2}$/);
  const m = inv.meta.miseEnLigne;
  assert.strictEqual(m.site, "https://atelier.exemple.fr");
  assert.deepStrictEqual(m.controles, [".github/workflows/ci.yml"]);
  assert.match(m.dernier, /^\d{4}-\d{2}-\d{2}$/);
});
