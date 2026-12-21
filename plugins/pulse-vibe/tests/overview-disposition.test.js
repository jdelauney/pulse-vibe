// Tests de la mise en couches des diagrammes de la visite (skills/overview/assets/page/vues/disposition.js).
// Lancer : node --test plugins/pulse-vibe/tests/overview-disposition.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const path = require("path");

const { disposer, couper } = require(path.join(__dirname, "..", "skills", "overview", "assets", "page", "vues", "disposition.js"));

const noeud = (id, largeur = 120, hauteur = 40) => ({ id, largeur, hauteur });
const chevauche = (a, b) => a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur;

test("disposition : couches par plus long chemin, aucun chevauchement, même sortie pour la même entrée", () => {
  const noeuds = ["debut", "r1", "r2", "s1", "s2", "s3", "a1", "a2", "a3"].map((id) => noeud(id));
  const liens = [["debut", "r1"], ["debut", "r2"], ["r1", "s1"], ["r1", "s2"], ["r2", "s3"], ["s1", "a1"], ["s2", "a2"], ["s3", "a3"], ["debut", "a3"]].map(([de, vers]) => ({ de, vers }));
  const r = disposer(noeuds, liens);
  const p = r.positions;
  assert.ok(p.debut.y < p.r1.y && p.r1.y < p.s1.y && p.s1.y < p.a1.y);
  assert.strictEqual(p.a3.y, p.a1.y, "a3 sur la couche de son plus long chemin");
  const liste = Object.values(p);
  for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) assert.ok(!chevauche(liste[i], liste[j]), `chevauchement ${i}/${j}`);
  for (const n of liste) assert.ok(n.x >= 0 && n.y >= 0 && n.x + n.largeur <= r.largeur && n.y + n.hauteur <= r.hauteur);
  assert.deepStrictEqual(disposer(noeuds, liens), r);
  for (const t of r.traces) {
    for (let k = 1; k < t.points.length; k++) assert.ok(t.points[k][0] === t.points[k - 1][0] || t.points[k][1] === t.points[k - 1][1], "coudes à angle droit");
  }
});

test("disposition : un cycle ne bloque pas le calcul ; liens inconnus ou vers soi ignorés", () => {
  const r = disposer([noeud("a"), noeud("b"), noeud("c")], [{ de: "a", vers: "b" }, { de: "b", vers: "c" }, { de: "c", vers: "a" }, { de: "a", vers: "a" }, { de: "a", vers: "x" }]);
  assert.ok(r.positions.a.y < r.positions.b.y && r.positions.b.y < r.positions.c.y);
  assert.strictEqual(r.traces.length, 3);
  const retour = r.traces.find((t) => t.de === "c");
  assert.ok(retour.points[1][0] >= Math.max(r.positions.a.x + r.positions.a.largeur, r.positions.c.x + r.positions.c.largeur));
  assert.deepStrictEqual(disposer([], []).traces, []);
});

test("disposition : couper un libellé en lignes, avec « … » au-delà", () => {
  assert.deepStrictEqual(couper("Si le créneau est plein", 28, 3), ["Si le créneau est plein"]);
  const l = couper("Alors elle lit « Votre place est réservée », et elle reçoit un e-mail de confirmation tout de suite après", 20, 3);
  assert.strictEqual(l.length, 3);
  assert.ok(l.every((x) => x.length <= 20));
  assert.ok(l[2].endsWith("…"));
  assert.deepStrictEqual(couper("anticonstitutionnellement", 10, 2), ["anticonst…"]);
});
