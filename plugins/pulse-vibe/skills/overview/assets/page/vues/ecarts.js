// Pulse – les écarts entre ce qui était voulu et ce qui est construit : décrit sans être repéré, repéré sans être
// décrit, à confirmer. Calculés par l'outil (details.ecart, niveau « a-confirmer ») ; la page les range seulement.
(function (PO) {
  "use strict";

  PO.ecarts = function () {
    const nonRepere = PO.donnees.inventaire.filter((e) => (e.details || {}).ecart === "non-repere");
    const nonDecrit = PO.donnees.inventaire.filter((e) => (e.details || {}).ecart === "non-decrit");
    const aConfirmer = PO.donnees.inventaire.filter((e) => e.niveau === "a-confirmer" && (e.details || {}).ecart !== "non-decrit");
    return { nonRepere, nonDecrit, aConfirmer, total: nonRepere.length + nonDecrit.length + aConfirmer.length };
  };

  const ligne = (e) => PO.el("li", { "data-id": e.id, tabindex: "0" },
    PO.lien(e.titre || e.id, "fiche", e.id), " · " + (PO.TYPES[e.type] || e.type), PO.boutonSources(e.id),
    e.raison ? PO.el("p", { class: "raison", texte: e.raison }) : null);

  PO.enregistrer({
    id: "ecarts",
    titre: "Écarts",
    question: "Où les documents et le code ne disent-ils pas la même chose ?",
    menu: 16,
    rendre(main) {
      const e = PO.ecarts();
      PO.ajouter(main, PO.el("h1", { texte: "Écarts" }), PO.el("p", { class: "question", texte: this.question }));
      if (!e.total) {
        PO.ajouter(main, PO.el("p", { class: "vide", texte: "Aucun écart repéré : ce qui est décrit et ce que les tests citent concordent." }));
        return;
      }
      const avant = (PO.donnees.meta.changements || {}).ecartsAvant;
      const diff = (n, cle) => {
        if (!avant) return "";
        const d = n - (avant[cle] || 0);
        return d === 0 ? " · pareil qu'à la visite précédente" : d < 0 ? " · " + -d + " de moins qu'à la visite précédente" : " · " + d + " de plus qu'à la visite précédente";
      };
      PO.ajouter(main, PO.el("ul", { class: "chiffres-ecarts" },
        PO.el("li", {}, PO.el("strong", { texte: String(e.nonRepere.length) }), " décrits, pas encore repérés dans le code" + diff(e.nonRepere.length, "nonRepere")),
        PO.el("li", {}, PO.el("strong", { texte: String(e.nonDecrit.length) }), " repérés sans être décrits" + diff(e.nonDecrit.length, "nonDecrit")),
        PO.el("li", {}, PO.el("strong", { texte: String(e.aConfirmer.length) }), " à confirmer" + diff(e.aConfirmer.length, "aConfirmer"))));
      const bloc = (titre, aide, liste) => (liste.length ? [PO.el("h2", { texte: titre + " (" + liste.length + ")" }), PO.el("p", { class: "aide", texte: aide }), PO.el("ul", { class: "liste-elements" }, liste.map(ligne))] : null);
      PO.ajouter(main,
        bloc("Décrit, pas encore repéré dans le code", "Ces exemples sont prévus pour être testés automatiquement, mais aucun test ne les cite.", e.nonRepere),
        bloc("Repéré sans être décrit", "Le code parle de ces éléments, que les documents ne décrivent pas.", e.nonDecrit),
        bloc("À confirmer", "Les sources se contredisent ou ne suffisent pas.", e.aConfirmer),
      );
    },
  });
})(window.PulseOverview);
