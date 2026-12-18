// Pulse – vue « Glossaire » : les mots du métier (glossaire de la mémoire du projet), leur définition, et où chacun
// apparaît : éléments qui lui sont reliés, plus écrans, actions, tables, fonctionnalités et exemples dont le titre
// contient le mot (sans accents, au singulier ou au pluriel). PO.apparitions sert aussi la fiche d'un mot.
(function (PO) {
  "use strict";

  const SORTES = ["us", "scenario", "ecran", "action", "table", "cas", "entite"];
  const sansAccents = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const racine = (mot) => sansAccents(mot).trim().replace(/(aux|eaux|s|x)$/, "");

  /** Les éléments où un mot du glossaire apparaît, reliés d'abord, sans doublon. */
  PO.apparitions = function (objet) {
    const r = racine(objet.titre);
    const vus = new Set([objet.id]);
    const res = [];
    for (const x of PO.lies(objet.id)) if (!vus.has(x.id) && x.type !== "application") vus.add(x.id), res.push(x);
    if (r.length >= 3) {
      const motif = new RegExp("(^|[^a-z])" + r.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(s|x|e|es|aux)?([^a-z]|$)");
      for (const t of SORTES) for (const x of PO.parType(t)) if (!vus.has(x.id) && motif.test(sansAccents(x.titre))) vus.add(x.id), res.push(x);
    }
    return res;
  };

  PO.enregistrer({
    id: "glossaire",
    titre: "Glossaire",
    question: "Que veut dire chaque mot du métier, et où apparaît-il ?",
    menu: 17,
    disponible: () => (PO.parType("objet").length ? true : "Aucun mot dans le glossaire du projet : la mémoire du projet le tient (/pulse:memory)."),
    rendre(main) {
      const mots = PO.parType("objet").sort((a, b) => a.titre.localeCompare(b.titre));
      PO.ajouter(main,
        PO.el("h1", { texte: "Glossaire" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("ul", { class: "liste-glossaire" }, mots.map((m) => {
          const ap = PO.apparitions(m);
          return PO.el("li", { "data-id": m.id, tabindex: "0" },
            PO.el("div", { class: "titre-carte" }, PO.lien(m.titre, "fiche", m.id, "mot-glossaire"), PO.boutonSources(m.id)),
            (m.details || {}).definition ? PO.el("p", { texte: m.details.definition }) : null,
            PO.el("p", { class: "aide", texte: ap.length ? "Apparaît à " + ap.length + " endroit" + (ap.length > 1 ? "s" : "") + " : " + ap.slice(0, 6).map((x) => x.titre).join(", ") + (ap.length > 6 ? "…" : "") : "N'apparaît encore nulle part dans l'application." }));
        })));
    },
  });
})(window.PulseOverview);
