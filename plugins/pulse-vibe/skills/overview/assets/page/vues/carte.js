// Pulse – vue Carte (rédigée par Pulse) : les personnes, les parties de l'application, les informations gardées et
// les services extérieurs, en quatre colonnes, puis qui travaille avec qui. Chaque phrase cite ses sources (touche i).
(function (PO) {
  "use strict";

  const ZONES = [
    { id: "personnes", titre: "Les personnes" },
    { id: "parties", titre: "Les parties de l'application" },
    { id: "donnees", titre: "Les informations gardées" },
    { id: "services", titre: "Les services extérieurs" },
  ];

  PO.enregistrer({
    id: "carte",
    titre: "Carte de l'application",
    question: "Quelles parties travaillent ensemble ?",
    menu: 1,
    disponible: () => (PO.vuesRedigees("carte").length ? true : PO.SANS_REDACTION),
    rendre(main) {
      const carte = PO.vuesRedigees("carte")[0];
      const noeuds = new Map(carte.noeuds.map((n) => [n.id, n]));
      const libelle = (id) => (noeuds.get(id) || {}).libelle || id;
      PO.ajouter(main,
        PO.el("h1", { texte: carte.titre || "Carte de l'application" }),
        PO.el("p", { class: "question", texte: "Quelles parties travaillent ensemble ?" }),
        PO.bandeauRevoir(carte),
        PO.el("p", { class: "aide", texte: "Rédigée par Pulse à partir des documents et du code. Touche i : d'où vient chaque phrase." }),
        PO.el("div", { class: "carte" }, ZONES.map((z) => {
          const liste = carte.noeuds.filter((n) => n.zone === z.id);
          return PO.el("section", { class: "zone-carte", "aria-labelledby": "zone-" + z.id },
            PO.el("h2", { id: "zone-" + z.id, texte: z.titre }),
            liste.length
              ? PO.el("ul", { class: "liste-elements" }, liste.map((n) => {
                  const a = PO.attributsRediges(n, "noeud-carte");
                  const sortants = (carte.liens || []).filter((l) => l.de === n.id);
                  return PO.el("li", a, PO.el("span", { class: "titre-element", texte: n.libelle }), PO.marquesRedigees(a["data-id"]),
                    sortants.length ? PO.el("ul", { class: "liens-carte" }, sortants.map((l) => PO.el("li", { texte: "→ " + l.libelle + " (" + libelle(l.vers) + ")" }))) : null);
                }))
              : PO.el("p", { class: "vide-zone", texte: "Rien ici." }));
        })),
      );
      if ((carte.liens || []).length) {
        PO.ajouter(main, PO.el("h2", { texte: "Qui travaille avec qui" }), PO.el("ul", { class: "liste-elements" }, carte.liens.map((l) => {
          const a = PO.attributsRediges(l);
          return PO.el("li", a, PO.el("strong", { texte: libelle(l.de) }), " " + l.libelle + " ", PO.el("span", { class: "doux", texte: "(" + libelle(l.vers) + ")" }), PO.marquesRedigees(a["data-id"]));
        })));
      }
    },
  });
})(window.PulseOverview);
