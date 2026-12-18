// Pulse – vue Séquence (rédigée par Pulse) : qui parle à qui, dans quel ordre, sur six colonnes (personne, écran,
// application, règles, base, service). Chaque message est une ligne de la grille, sa flèche couvre les colonnes
// traversées ; sur un petit écran, la liste numérotée suffit (CSS). Chaque message cite ses sources.
(function (PO) {
  "use strict";

  const COLONNES = [
    { id: "personne", titre: "La personne" },
    { id: "ecran", titre: "L'écran" },
    { id: "application", titre: "L'application" },
    { id: "regles", titre: "Les règles" },
    { id: "base", titre: "La base" },
    { id: "service", titre: "Un service extérieur" },
  ];
  const rang = (id) => COLONNES.findIndex((c) => c.id === id);

  PO.enregistrer({
    id: "sequence",
    titre: "Séquence",
    question: "Qui communique avec qui, et dans quel ordre ?",
    menu: 5,
    disponible: () => (PO.vuesRedigees("sequence").length ? true : PO.SANS_REDACTION),
    rendre(main, _po, cible) {
      const { liste, vue } = PO.redigeeVisee("sequence", cible);
      const utilisees = COLONNES.filter((c) => vue.messages.some((m) => m.de === c.id || m.vers === c.id));
      const col = (id) => utilisees.findIndex((c) => c.id === id) + 1;
      PO.ajouter(main,
        PO.el("h1", { texte: "Séquence" }),
        PO.choixRediges("sequence", liste, vue, "Choisir une action"),
        PO.el("h2", { texte: vue.titre || vue.id }),
        PO.bandeauRevoir(vue),
        PO.el("div", { class: "sequence", style: "--colonnes:" + utilisees.length, "aria-hidden": "true" },
          utilisees.map((c, i) => PO.el("div", { class: "entete-sequence", style: "grid-column:" + (i + 1), texte: c.titre })),
          vue.messages.map((m, i) => {
            const a = col(m.de);
            const b = col(m.vers);
            const retour = rang(m.vers) < rang(m.de);
            return PO.el("div", { class: "fleche-sequence" + (retour ? " retour" : "") + (m.prevu ? " prevu" : "") + " niveau-" + (m.niveau || "decrit"), style: "grid-row:" + (i + 2) + ";grid-column:" + Math.min(a, b) + " / " + (Math.max(a, b) + 1) },
              PO.el("span", { texte: (i + 1) + ". " + m.libelle }));
          })),
        PO.el("h3", { class: "titre-liste-sequence", texte: "Dans l'ordre" }),
        PO.el("ol", { class: "liste-elements liste-sequence" }, vue.messages.map((m) => {
          const a = PO.attributsRediges(m);
          const de = COLONNES[rang(m.de)];
          const vers = COLONNES[rang(m.vers)];
          const action = PO.sourceDeType(m, ["action"]);
          return PO.el("li", a, PO.el("span", { class: "doux", texte: (de ? de.titre : m.de) + " → " + (vers ? vers.titre : m.vers) + " : " }), m.libelle, PO.marquesRedigees(a["data-id"]),
            action ? [" ", PO.lien("Voir l'action", "fiche", action.id, "lien-etape")] : null);
        })),
      );
    },
  });
})(window.PulseOverview);
