// Pulse – vue Base de données : les informations enregistrées et leurs liens. Sans schéma relevé dans le code (pack de
// pile), elle montre les informations du glossaire, décrites dans les documents.
(function (PO) {
  "use strict";

  PO.enregistrer({
    id: "donnees",
    titre: "Base de données",
    question: "Comment les informations enregistrées sont-elles reliées ?",
    menu: 7,
    disponible: () => (PO.parType("objet").length || PO.parType("table").length ? true : "Aucun schéma de données repéré dans les fichiers lus, et aucune information décrite dans le glossaire."),
    rendre(main) {
      PO.ajouter(main, PO.el("h1", { texte: "Les informations" }), PO.el("p", { class: "question", texte: this.question }));
      if (!PO.parType("table").length) PO.ajouter(main, PO.el("p", { class: "vide", texte: "Aucun schéma de données repéré dans les fichiers lus. Voici les informations décrites dans le glossaire du projet." }));
      PO.ajouter(main, PO.el("ul", { class: "grille-vues" }, PO.parType("objet").map((o) => PO.el("li", { class: "carte-vue", "data-id": o.id, tabindex: "0" },
        PO.el("div", { class: "titre-carte" }, PO.lien(o.titre, "fiche", o.id, "carte-vue-titre"), PO.boutonSources(o.id)),
        (o.details || {}).definition ? PO.el("p", { texte: o.details.definition }) : null,
        PO.pastille(o.niveau, o.raison)))));
    },
  });
})(window.PulseOverview);
