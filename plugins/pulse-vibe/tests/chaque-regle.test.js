// Chaque règle se déclenche : un contrôle muet passerait pour un contrôle qui réussit.
// Une famille de règles = un fichier de tests/regles/ qui exporte :
//   regles()                  la liste des codes de règles, lue dans le module qui les applique (jamais recopiée) ;
//   declenchees(exemple, ctx) les codes qu'un exemple déclenche (synchrone ou promesse) ; ctx.dossier() donne un dossier
//                             temporaire neuf ;
//   exemples                  { code: { declenche, passe } } : un exemple qui déclenche la règle, un proche qui ne la
//                             déclenche pas ; ou une liste de variantes { nom, declenche, passe }, une par contrôle
//                             d'une règle qui en réunit plusieurs.
// Une règle sans exemple, ou un exemple sans règle, fait échouer le test : une règle ajoutée naît avec ses exemples.
// Lancer depuis la racine du dépôt : node --test plugins/pulse-vibe/tests/chaque-regle.test.js
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const DOSSIER = path.join(__dirname, "regles");
const familles = fs.readdirSync(DOSSIER).filter((f) => f.endsWith(".js")).sort();

const ctx = { dossier: () => fs.mkdtempSync(path.join(os.tmpdir(), "pulse-regle-")) };

test("des familles de règles sont déclarées", () => {
  assert.ok(familles.length >= 6, familles.join(", "));
});

for (const fichier of familles) {
  const famille = require(path.join(DOSSIER, fichier));
  const nom = fichier.replace(/\.js$/, "");

  test(`${nom} : chaque règle a ses deux exemples, et chaque exemple sa règle`, () => {
    const codes = famille.regles();
    assert.ok(codes.length, `${nom} : aucune règle lue`);
    assert.deepStrictEqual(codes.filter((c) => !(c in famille.exemples)), [], `${nom} : règles sans exemple`);
    assert.deepStrictEqual(Object.keys(famille.exemples).filter((c) => !codes.includes(c)), [], `${nom} : exemples sans règle`);
    for (const [code, e] of Object.entries(famille.exemples))
      for (const v of [].concat(e)) assert.ok("declenche" in v && "passe" in v && (!Array.isArray(e) || v.nom), `${nom} ${code} : declenche, passe (et nom d'une variante)`);
  });

  for (const [code, e] of Object.entries(famille.exemples)) {
    for (const v of [].concat(e)) {
      const titre = v.nom ? `${code} (${v.nom})` : code;
      test(`${nom} ${titre} : se déclenche, et pas sur l'exemple proche`, async () => {
        assert.ok((await famille.declenchees(v.declenche, ctx)).includes(code), `${nom} ${titre} : exemple « declenche » muet`);
        assert.ok(!(await famille.declenchees(v.passe, ctx)).includes(code), `${nom} ${titre} : exemple « passe » déclenché`);
      });
    }
  }
}
