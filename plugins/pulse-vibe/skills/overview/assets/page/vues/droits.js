// Pulse – vue « Qui a droit à quoi » : un tableau, une colonne par niveau d'accès relevé dans le code (details.acces des
// écrans et des actions, relevé par le module du pack), une ligne par écran puis par action, groupées par fonctionnalité.
// Un élément sans accès relevé est dit « non relevé » : à confirmer.
(function (PO) {
  "use strict";

  const ORDRE = ["tout le monde", "une personne connectée"];
  const SORTES = ["ecran", "action"];

  PO.enregistrer({
    id: "droits",
    titre: "Qui a droit à quoi",
    question: "Qui peut voir chaque écran et lancer chaque action ?",
    menu: 10,
    disponible: () => (PO.parType("ecran").length || PO.parType("action").length ? true : "Aucun écran ni action relevés dans le code : la vue demande un pack de pile."),
    rendre(main) {
      const elements = SORTES.flatMap((t) => PO.parType(t));
      const niveaux = [...new Set(elements.map((e) => (e.details || {}).acces).filter(Boolean))]
        .sort((a, b) => (ORDRE.indexOf(a) < 0 ? 99 : ORDRE.indexOf(a)) - (ORDRE.indexOf(b) < 0 ? 99 : ORDRE.indexOf(b)) || a.localeCompare(b));
      const colonnes = [...niveaux, "non relevé"];
      const vus = new Set();
      const groupes = PO.usOrdonnees().map((us) => {
        const liste = PO.lies(us.id).filter((x) => SORTES.includes(x.type) && !vus.has(x.id));
        liste.forEach((x) => vus.add(x.id));
        return { titre: PO.nomMetier(us), id: us.id, liste };
      }).filter((g) => g.liste.length);
      const reste = elements.filter((e) => !vus.has(e.id));
      if (reste.length) groupes.push({ titre: "Sans fonctionnalité rattachée", liste: reste });
      const ordre = (a, b) => SORTES.indexOf(a.type) - SORTES.indexOf(b.type) || (a.titre || "").localeCompare(b.titre || "");
      PO.ajouter(main,
        PO.el("h1", { texte: "Qui a droit à quoi" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: "Chaque ligne est un écran ou une action ; la case marquée dit qui y a accès, d'après le code. « Non relevé » : le code ne le dit pas clairement, à vérifier." }),
        PO.el("div", { class: "tableau-defilant" }, PO.el("table", { class: "colonnes tableau-droits" },
          PO.el("thead", {}, PO.el("tr", {}, PO.el("th", { scope: "col", texte: "Écran ou action" }), colonnes.map((c) => PO.el("th", { scope: "col", texte: c.charAt(0).toUpperCase() + c.slice(1) })))),
          groupes.map((g) => PO.el("tbody", {},
            PO.el("tr", { class: "groupe-droits" }, PO.el("th", { scope: "rowgroup", colspan: String(colonnes.length + 1) }, g.id ? PO.lien(g.titre, "fiche", g.id) : g.titre)),
            g.liste.sort(ordre).map((e) => {
              const acces = (e.details || {}).acces || "non relevé";
              return PO.el("tr", { "data-id": e.id, tabindex: "0", class: acces === "non relevé" ? "acces-inconnu" : null },
                PO.el("th", { scope: "row" }, PO.lien(e.titre, "fiche", e.id), " · " + (PO.TYPES[e.type] || e.type)),
                colonnes.map((c) => PO.el("td", { class: "case-droit", texte: c === acces ? "✓" : "", "aria-label": c === acces ? "autorisé : " + c : null })));
            }))))));
    },
  });
})(window.PulseOverview);
