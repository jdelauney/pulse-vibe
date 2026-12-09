// Pulse – exploration guidée : une suite d'étapes { vue, element, texte }. Par défaut, pour chaque fonctionnalité du
// parcours utilisateur (sinon de l'ordre de réalisation) : sa fiche, puis comment ça se passe. Chaque étape ouvre sa vue
// sur l'élément surligné ; Précédent et Suivant (aussi flèches gauche et droite), Quitter ramène où l'on était.
(function (PO) {
  "use strict";

  let etapes = [];
  let rang = -1;
  let retour = "";

  PO.etapesVisite = function () {
    const redigees = (PO.donnees.vues || []).filter((v) => v.type === "visite");
    if (redigees.length && redigees[0].etapes) return redigees[0].etapes;
    const parcours = PO.donnees.meta.parcours || [];
    const us = PO.usOrdonnees().filter((u) => !parcours.length || parcours.includes(u.id.slice(3)));
    const liste = [];
    for (const u of us) {
      liste.push({ vue: "fiche", element: u.id, texte: "« " + u.titre + " » : ce que la personne veut faire, et le résultat attendu." });
      if (PO.grapheProcessus(u).noeuds.length > 1) liste.push({ vue: "processus", element: u.id, texte: "Comment ça se passe pour « " + u.titre + " » : chaque branche est un exemple de la spec ou un résultat attendu." });
    }
    return liste;
  };

  function barre() {
    const b = document.getElementById("visite");
    if (rang < 0) {
      b.hidden = true;
      b.replaceChildren();
      return;
    }
    const e = etapes[rang];
    b.hidden = false;
    b.replaceChildren(
      PO.el("p", { class: "visite-texte" }, PO.el("strong", { texte: "Étape " + (rang + 1) + " sur " + etapes.length + " · " }), e.texte),
      PO.el("div", { class: "visite-boutons" },
        PO.el("button", { type: "button", onclick: () => aller(rang - 1), disabled: rang === 0, texte: "Précédent" }),
        PO.el("button", { type: "button", class: "bouton-principal", onclick: () => aller(rang + 1), texte: rang === etapes.length - 1 ? "Terminer" : "Suivant" }),
        PO.el("button", { type: "button", onclick: quitter, texte: "Quitter la visite" })));
  }

  function aller(n) {
    if (n >= etapes.length) return quitter();
    if (n < 0) return;
    rang = n;
    const e = etapes[rang];
    location.hash = PO.adresse(e.vue, e.element);
    barre();
  }

  function quitter() {
    rang = -1;
    barre();
    location.hash = retour || "#vue=accueil";
  }

  PO.demarrerVisite = function () {
    etapes = PO.etapesVisite();
    if (!etapes.length) return false;
    retour = "";
    aller(0);
    return true;
  };

  document.addEventListener("keydown", (ev) => {
    if (rang < 0 || ev.target.closest('[role="tree"], input, textarea, select')) return;
    if (ev.key === "ArrowRight") aller(rang + 1);
    else if (ev.key === "ArrowLeft") aller(rang - 1);
  });

  PO.enregistrer({
    id: "visite",
    titre: "Exploration guidée",
    question: "Comment lire ces vues à partir d'une action concrète ?",
    menu: 10,
    disponible: () => (PO.etapesVisite().length ? true : "La visite guidée part des fonctionnalités détaillées : il n'y en a pas encore."),
    rendre(main) {
      // Ouverte depuis le menu : la visite démarre et affiche sa première étape.
      retour = "#vue=accueil";
      etapes = PO.etapesVisite();
      PO.ajouter(main, PO.el("h1", { texte: "Exploration guidée" }), PO.el("p", { class: "question", texte: etapes.length + " étapes, une fonctionnalité après l'autre." }));
      setTimeout(() => aller(0), 0);
    },
  });
})(window.PulseOverview);
