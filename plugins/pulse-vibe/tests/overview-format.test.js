// Tests du format de la visite (scripts/overview/format.js) et de la lecture des scénarios (scripts/overview/gherkin.js).
// Lancer : node --test plugins/pulse-vibe/tests/overview-format.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const path = require("path");

const { Element, Inventaire, identifiant, normaliser, valider } = require(path.join(__dirname, "..", "scripts", "overview", "format.js"));
const { lireScenarios, lireCriteres } = require(path.join(__dirname, "..", "scripts", "overview", "gherkin.js"));

const valide = () => ({
  meta: {},
  elements: [
    { id: "us:US-001", type: "us", titre: "Réserver", niveau: "decrit", sources: [{ chemin: "docs/user-stories.md", ligne: 3 }], liens: ["acteur:client"] },
    { id: "acteur:client", type: "acteur", titre: "Client", niveau: "decrit", sources: [], liens: [] },
  ],
});

test("format : identifiants stables, noms normalisés sans accents", () => {
  assert.strictEqual(normaliser("Réservation d'Été"), "reservation-d-ete");
  assert.strictEqual(identifiant("us", "US-012"), "us:US-012");
  assert.strictEqual(identifiant("acteur", "Cliente pressée"), "acteur:cliente-pressee");
});

test("format : un inventaire valide passe ; chaque erreur a son exemple et un exemple proche qui passe", () => {
  assert.deepStrictEqual(valider(valide()), []);
  const cas = [
    ["identifiant en double", (d) => d.elements.push({ ...d.elements[1] }), /en double/],
    ["type inconnu", (d) => (d.elements[1].type = "table-x"), /type inconnu/],
    ["niveau inconnu", (d) => (d.elements[1].niveau = "certain"), /niveau inconnu/],
    ["à confirmer sans raison", (d) => (d.elements[1].niveau = "a-confirmer"), /sans raison/],
    ["lien inconnu", (d) => d.elements[0].liens.push("objet:fantome"), /identifiant inconnu/],
    ["chemin absolu", (d) => (d.elements[0].sources[0].chemin = "C:/projet/docs/a.md"), /hors du projet/],
    ["chemin qui sort", (d) => (d.elements[0].sources[0].chemin = "../autre/a.md"), /hors du projet/],
    ["extrait trop long", (d) => (d.elements[0].sources[0].extrait = "x".repeat(201)), /extrait/],
  ];
  for (const [nom, modifier, attendu] of cas) {
    const d = valide();
    modifier(d);
    assert.match(valider(d).join("\n"), attendu, nom);
  }
  // Exemples proches qui passent : « à confirmer » avec sa raison, chemin relatif avec « .. » dans un nom, extrait de 200.
  const d = valide();
  d.elements[1].niveau = "a-confirmer";
  d.elements[1].raison = "Nom proche d'un autre acteur";
  d.elements[0].sources[0].chemin = "docs/a..b.md";
  d.elements[0].sources[0].extrait = "x".repeat(200);
  assert.deepStrictEqual(valider(d), []);
});

test("format : la fusion garde les sources, le niveau le plus fort, et « à confirmer » reste visible", () => {
  const inv = new Inventaire();
  inv.ajouter({ id: "acteur:client", type: "acteur", titre: "Client", sources: [{ chemin: "docs/brief.md", ligne: 4 }] });
  inv.ajouter({ id: "acteur:client", type: "acteur", titre: "Cliente", sources: [{ chemin: "docs/prd.md", ligne: 9 }, { chemin: "docs/brief.md", ligne: 4 }] });
  const e = inv.get("acteur:client");
  assert.strictEqual(e.titre, "Client");
  assert.strictEqual(e.sources.length, 2);
  inv.ajouter({ id: "acteur:client", type: "acteur", niveau: "repere" });
  assert.strictEqual(e.niveau, "repere");
  e.aConfirmer("contradiction");
  inv.ajouter({ id: "acteur:client", type: "acteur", niveau: "repere" });
  assert.strictEqual(e.niveau, "a-confirmer");
  assert.ok(new Element({ id: "x:y", type: "objet", sources: [{ chemin: "a\\b.md", extrait: "y".repeat(300) }] }).sources[0].extrait.length <= 200);
});

const SPEC = `# Spec

## 6. Scénarios

\`\`\`gherkin
# language: fr
Fonctionnalité: Réserver un créneau

  Règle: Une place libre est nécessaire

    @US-002-1 @bout-en-bout
    Exemple: Il reste une place
      Étant donné un créneau avec 1 place libre
      Et Camille connectée
      Quand Camille réserve
      Alors la réservation est confirmée
      Mais aucun e-mail en double

    @US-002-2 @unitaire
    Plan du scénario: Créneau plein
      Étant donné un créneau de <places> places, toutes prises
      Lorsqu’elle réserve
      Alors le message « Plus de place » s’affiche
      Exemples:
        | places |
        | 3      |
\`\`\`
`;

test("gherkin : règles, exemples, étiquettes, étapes et lignes du fichier", () => {
  const lu = lireScenarios(SPEC);
  assert.strictEqual(lu.fonctionnalite.titre, "Réserver un créneau");
  assert.strictEqual(lu.regles.length, 1);
  const [a, b] = lu.scenarios;
  assert.deepStrictEqual(a.ids, ["US-002-1"]);
  assert.strictEqual(a.niveau, "bout-en-bout");
  assert.strictEqual(a.regle, "Une place libre est nécessaire");
  assert.deepStrictEqual(a.etapes.map((e) => e.sorte), ["contexte", "contexte", "action", "resultat", "resultat"]);
  assert.strictEqual(a.etapes[0].ligne, 13);
  assert.strictEqual(b.etapes[1].texte, "elle réserve");
  assert.strictEqual(b.exemples.length, 2);
});

test("gherkin : sans Règle ni bloc, en anglais, les scénarios restent lus", () => {
  const lu = lireScenarios("@US-001-1\nScenario: Free slot\n  Given a free slot\n  When Camille books\n  Then it is confirmed\n");
  assert.strictEqual(lu.scenarios.length, 1);
  assert.strictEqual(lu.scenarios[0].regle, null);
  assert.deepStrictEqual(lu.scenarios[0].etapes.map((e) => e.sorte), ["contexte", "action", "resultat"]);
});

test("gherkin : critères d'une US, lisibles ou non (« lorsqu'elle » compris)", () => {
  const us = "# US\n\n## Critères d'acceptation\n\n1. **Cas nominal** – **Étant donné** un créneau libre, **lorsque** Camille réserve, **alors** elle reçoit une confirmation.\n2. **Créneau plein** – **Étant donné** un créneau plein, **lorsqu'elle** réserve, **alors** un message s'affiche.\n3. Un critère écrit autrement\n\n## Hors périmètre\n\n1. **Pas lu** – **Étant donné** x, **lorsque** y, **alors** z.\n";
  const c = lireCriteres(us);
  assert.strictEqual(c.length, 3);
  assert.deepStrictEqual([c[0].contexte, c[0].action, c[0].resultat], ["un créneau libre", "Camille réserve", "elle reçoit une confirmation"]);
  assert.strictEqual(c[1].action, "elle réserve");
  assert.strictEqual(c[2].lisible, false);
  assert.strictEqual(c[0].ligne, 5);
});
