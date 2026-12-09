// Pulse – exploration guidée : une suite d'étapes { vue, element, texte }. Les visites rédigées par Pulse (vues
// « visite », étapes { vue, elements, texte }) passent en premier, au choix quand il y en a plusieurs ; une étape sur une
// vue indisponible est remplacée par une phrase qui le dit. Sans visite rédigée, pour chaque fonctionnalité du parcours
// utilisateur (sinon de l'ordre de réalisation) : sa fiche, puis comment ça se passe. Chaque étape ouvre sa vue sur
// l'élément surligné ; Précédent et Suivant (aussi flèches gauche et droite), Quitter ramène où l'on était.
(function (PO) {
  "use strict";

  let etapes = [];
  let rang = -1;
  let retour = "";

  /** Les étapes d'une visite rédigée, rendues jouables : premier élément montré, vue indisponible signalée. */
  function etapesRedigees(visite) {
    return (visite.etapes || []).map((e) => {
      const vue = PO.vue(e.vue);
      const dispo = vue && vue.disponible ? vue.disponible(PO) : Boolean(vue);
      const element = (e.elements || [])[0];
      if (dispo === true) return { vue: e.vue, element, texte: e.texte };
      return { vue: element ? "fiche" : "accueil", element, texte: e.texte + " (La vue « " + (vue ? vue.titre : e.vue) + " » n'est pas disponible dans cette visite.)" };
    });
  }

  PO.etapesVisite = function (id) {
    const redigees = PO.vuesRedigees("visite").filter((v) => (v.etapes || []).length);
    if (redigees.length) return etapesRedigees(redigees.find((v) => v.id === id) || redigees[0]);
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

  PO.demarrerVisite = function (id) {
    etapes = PO.etapesVisite(id);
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
    rendre(main, _po, cible) {
      const redigees = PO.vuesRedigees("visite").filter((v) => (v.etapes || []).length);
      // Plusieurs visites rédigées : la personne choisit ; sinon la visite démarre et affiche sa première étape.
      if (redigees.length > 1 && !redigees.some((v) => v.id === cible)) {
        PO.ajouter(main, PO.el("h1", { texte: "Exploration guidée" }), PO.el("p", { class: "question", texte: "Choisissez une visite : chacune suit une action concrète, d'une vue à l'autre." }),
          PO.el("ul", { class: "liste-elements" }, redigees.map((v) => PO.el("li", {}, PO.lien((v.titre || v.id) + " (" + v.etapes.length + " étapes)", "visite", v.id), v.aRevoir ? PO.el("span", { class: "mention-prevu", texte: " à revoir : le projet a changé depuis" }) : null))));
        return;
      }
      retour = "#vue=accueil";
      etapes = PO.etapesVisite(cible);
      const visite = redigees.find((v) => v.id === cible) || redigees[0];
      PO.ajouter(main, PO.el("h1", { texte: visite && visite.titre ? visite.titre : "Exploration guidée" }), PO.bandeauRevoir(visite), PO.el("p", { class: "question", texte: etapes.length + " étapes" + (visite ? "." : ", une fonctionnalité après l'autre.") }));
      setTimeout(() => aller(0), 0);
    },
  });
})(window.PulseOverview);
