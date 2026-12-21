// Pulse – vue « Décisions et pièges » : pourquoi l'application est faite comme elle est, d'après la mémoire du projet. Les
// décisions, de la plus récente à la plus ancienne, avec leur raison et ce qui a été écarté ; puis les pièges déjà
// rencontrés. PO.blocPourquoi(id) montre, dans une fiche, ceux qui citent cet élément.
(function (PO) {
  "use strict";

  PO.EST_UN_POURQUOI = ["decision", "piege"];

  const dateLisible = (iso) => {
    const d = new Date(iso + "T12:00:00");
    return isNaN(d) ? iso : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  };
  const parDate = (a, b) => ((b.details || {}).date || "").localeCompare((a.details || {}).date || "") || a.titre.localeCompare(b.titre);

  function ligne(e, avecSorte) {
    const d = e.details || {};
    return PO.el("li", { "data-id": e.id, tabindex: "0" },
      PO.lien(e.titre, "fiche", e.id), avecSorte ? " · " + PO.TYPES[e.type] : null,
      e.niveau === "a-confirmer" ? [" ", PO.pastille(e.niveau, e.raison)] : null, PO.boutonSources(e.id),
      d.pourquoi ? PO.el("p", {}, PO.el("strong", { texte: "Pourquoi : " }), d.pourquoi) : null,
      (d.ecartees || []).length ? PO.el("p", { class: "aide", texte: "Écarté : " + d.ecartees.join(" ; ") }) : null,
      d.date ? PO.el("p", { class: "aide" }, PO.el("time", { datetime: d.date, texte: dateLisible(d.date) })) : null,
      e.raison ? PO.el("p", { class: "raison", texte: e.raison.replace(/\b\d{4}-\d{2}-\d{2}\b/g, dateLisible) }) : null);
  }

  /** « Pourquoi c'est comme ça » : les décisions et les pièges qui citent cet élément ; rien quand il n'y en a pas. */
  PO.blocPourquoi = function (id) {
    const e = PO.element(id);
    if (!e || PO.EST_UN_POURQUOI.includes(e.type)) return null;
    const faits = PO.lies(id).filter((x) => PO.EST_UN_POURQUOI.includes(x.type)).sort(parDate);
    return faits.length ? [PO.el("h2", { texte: "Pourquoi c'est comme ça" }), PO.el("ul", { class: "liste-elements liste-pourquoi" }, faits.map((x) => ligne(x, true)))] : null;
  };

  PO.enregistrer({
    id: "decisions",
    titre: "Décisions et pièges",
    question: "Pourquoi l'application est-elle faite comme ça ?",
    menu: 17.5,
    disponible: () => (PO.EST_UN_POURQUOI.some((t) => PO.parType(t).length) ? true : "Aucune décision notée pour l'instant : /pulse:memory les garde avec leur raison."),
    rendre(main) {
      PO.ajouter(main,
        PO.el("h1", { texte: this.titre }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: "Ces choix viennent de la mémoire du projet. « À confirmer » : le code a changé depuis que la ligne a été écrite." }));
      const bloc = (type, titre) => {
        const l = PO.parType(type).sort(parDate);
        if (l.length) PO.ajouter(main, PO.el("h2", { texte: titre + " (" + l.length + ")" }), PO.el("ul", { class: "liste-elements" }, l.map((x) => ligne(x, false))));
      };
      bloc("decision", "Les décisions");
      bloc("piege", "Les pièges déjà rencontrés");
    },
  });
})(window.PulseOverview);
