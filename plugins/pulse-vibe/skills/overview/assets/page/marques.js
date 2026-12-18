// Pulse – marques posées sur la vue rendue et sur les schémas dessinés : ce qui a changé depuis la visite précédente
// (meta.changements, calculé par l'outil). Les autres marqueurs (filtre, notes) s'inscrivent dans PO.marqueurs.
(function (PO) {
  "use strict";

  let parId = null;
  /** « nouveau », « modifie » ou null pour un élément, d'après la visite précédente. */
  PO.changement = function (id) {
    if (!parId) {
      parId = new Map();
      const c = PO.donnees.meta.changements;
      if (c) {
        for (const e of c.nouveaux || []) parId.set(e.id, "nouveau");
        for (const e of c.modifies || []) parId.set(e.id, "modifie");
      }
    }
    return parId.get(id) || null;
  };
  const charger = PO.charger;
  PO.charger = function () {
    parId = null;
    return charger.apply(this, arguments);
  };

  const LIBELLES = { nouveau: "nouveau", modifie: "modifié" };
  const IGNORES = new Set(["application:application"]);

  PO.marqueurs.push(function changements(racine) {
    if (!PO.donnees.meta.changements) return;
    for (const n of racine.querySelectorAll("[data-id]")) {
      const id = n.getAttribute("data-id");
      const c = IGNORES.has(id) ? null : PO.changement(id);
      if (!c) continue;
      n.classList.add("change-" + c);
      // Dans un schéma, la classe suffit (contour) ; ailleurs, une pastille lisible, une seule fois.
      if (n instanceof SVGElement || n.querySelector(":scope > .pastille-change")) continue;
      (n.tagName === "TR" ? n.lastElementChild : n).append(" ", PO.el("span", { class: "pastille-change pastille-change-" + c, title: "Depuis votre dernière visite", texte: LIBELLES[c] }));
    }
  });
})(window.PulseOverview);
