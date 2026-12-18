// Pulse – vue Trajet des données (rédigée par Pulse) : pour une information saisie, son chemin du formulaire jusqu'à
// la base ou au service qui la reçoit, en une bande d'étapes (en colonne sur un petit écran). Chaque étape cite ses sources.
(function (PO) {
  "use strict";

  const ROLES = { formulaire: "Saisie", action: "Envoi", regles: "Contrôle", base: "Gardée", service: "Transmise" };

  PO.enregistrer({
    id: "trajet",
    titre: "Trajet des données",
    question: "Où passe une information, où est-elle gardée, à qui est-elle transmise ?",
    menu: 6,
    disponible: () => (PO.vuesRedigees("trajet").length ? true : PO.SANS_REDACTION),
    rendre(main, _po, cible) {
      const { liste, vue } = PO.redigeeVisee("trajet", cible);
      const champ = PO.element(vue.champ);
      PO.ajouter(main,
        PO.el("h1", { texte: "Trajet des données" }),
        PO.choixRediges("trajet", liste, vue, "Choisir une information"),
        PO.el("h2", { texte: vue.titre || (champ ? "« " + champ.titre + " »" : vue.id) }),
        champ ? PO.el("p", { class: "aide" }, "Information suivie : ", PO.lien(champ.titre || champ.id, "fiche", champ.id)) : null,
        PO.bandeauRevoir(vue),
        PO.el("ol", { class: "trajet" }, vue.etapes.map((e) => {
          const a = PO.attributsRediges(e, "etape-trajet");
          const table = PO.sourceDeType(e, ["table"]);
          const action = table ? null : PO.sourceDeType(e, ["action"]);
          return PO.el("li", a, PO.el("span", { class: "role-trajet", texte: ROLES[e.role] || e.role }), PO.el("span", { class: "titre-element", texte: e.libelle }), PO.marquesRedigees(a["data-id"]),
            table ? PO.el("span", { class: "lien-etape" }, PO.lien("Voir dans la base de données", "donnees", table.id)) : null,
            action ? PO.el("span", { class: "lien-etape" }, PO.lien("Voir l'action", "fiche", action.id)) : null);
        })),
        PO.el("p", { class: "aide", texte: "Lisez de gauche à droite (de haut en bas sur un petit écran). Touche i : d'où vient chaque étape." }),
      );
    },
  });
})(window.PulseOverview);
