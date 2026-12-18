// Pulse – vue Séquence (rédigée par Pulse) : qui parle à qui, dans quel ordre, sur six colonnes au plus (personne,
// écran, application, règles, base, service), en diagramme de séquence dessiné par Mermaid (PO.schema) ; un message
// prévu dans la spec est en pointillés. Sur un petit écran, la liste numérotée suffit (CSS). Chaque message cite ses
// sources dans la liste.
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
      const source = ["sequenceDiagram", "  autonumber",
        ...utilisees.map((c) => "  participant " + c.id + " as " + PO.texteMermaid(c.titre)),
        ...vue.messages.map((m) => "  " + m.de + (m.prevu ? "-->>" : "->>") + m.vers + ": " + PO.texteMermaid(m.libelle))].join("\n");
      PO.ajouter(main,
        PO.el("h1", { texte: "Séquence" }),
        PO.choixRediges("sequence", liste, vue, "Choisir une action"),
        PO.el("h2", { texte: vue.titre || vue.id }),
        PO.bandeauRevoir(vue),
        PO.el("div", { class: "sequence" }, PO.schema(source, vue.titre || vue.id)),
        PO.el("p", { class: "aide aide-sequence", texte: "Lisez de haut en bas : chaque flèche est un message, numéroté. En pointillés : prévu dans la spec, pas encore vu dans le code." }),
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
