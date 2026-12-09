// Pulse – vue Arborescence : groupes → fonctionnalités → résultats attendus. Arbre au clavier (motif « tree » d'ARIA) :
// flèches haut et bas pour se déplacer, droite pour déplier ou descendre, gauche pour replier ou remonter, Entrée pour
// ouvrir la fiche, « * » pour tout déplier, Début et Fin.
(function (PO) {
  "use strict";

  function enfantsDeUs(us) {
    const scenarios = PO.lies(us.id, "scenario");
    if (scenarios.length) return scenarios;
    return PO.lies(us.id, "critere").sort((a, b) => ((a.details || {}).n || 0) - ((b.details || {}).n || 0));
  }

  function groupes() {
    const us = PO.usOrdonnees();
    const liste = PO.parType("groupe").map((g) => ({ g, us: us.filter((u) => (u.liens || []).includes(g.id)) }));
    const ranges = new Set(liste.flatMap((x) => x.us.map((u) => u.id)));
    const seules = us.filter((u) => !ranges.has(u.id));
    if (seules.length) liste.push({ g: { id: "groupe:-", titre: "Sans groupe", niveau: "decrit" }, us: seules });
    return liste.filter((x) => x.us.length || x.g.id !== "groupe:-");
  }

  function item(e, niveau, enfants, ouvert) {
    const li = PO.el("li", { role: "treeitem", "aria-level": String(niveau), "data-id": e.id, tabindex: "-1", "aria-expanded": enfants ? String(Boolean(ouvert)) : null, class: "noeud-arbre" },
      PO.el("span", { class: "etiquette-arbre" },
        enfants ? PO.el("span", { class: "chevron", "aria-hidden": "true" }) : null,
        PO.el("span", { class: "titre-element", texte: e.titre || e.id }),
        e.niveau && e.niveau !== "decrit" ? PO.pastille(e.niveau, e.raison) : null));
    if (enfants) li.append(PO.el("ul", { role: "group" }, enfants));
    return li;
  }

  function visibles(arbre) {
    return [...arbre.querySelectorAll('[role="treeitem"]')].filter((n) => !n.parentElement.closest('[role="treeitem"][aria-expanded="false"]'));
  }
  function focaliser(arbre, n) {
    for (const x of arbre.querySelectorAll('[role="treeitem"]')) x.tabIndex = -1;
    n.tabIndex = 0;
    n.focus();
  }

  PO.enregistrer({
    id: "arborescence",
    titre: "Arborescence",
    question: "Où retrouver une action, et ce qu'elle doit donner ?",
    menu: 2,
    disponible: () => (PO.parType("us").length ? true : "Aucune fonctionnalité n'est encore détaillée : elles le seront avec /pulse:us."),
    rendre(main, _po, cible) {
      const ouverte = cible ? PO.element(cible) : null;
      const arbre = PO.el("ul", { role: "tree", class: "arbre", "aria-label": "Fonctionnalités de " + PO.titreApplication() },
        groupes().map(({ g, us }) => item(g, 1, us.map((u) => {
          const enfants = enfantsDeUs(u);
          return item(u, 2, enfants.length ? enfants.map((c) => item(c, 3)) : null, ouverte && (ouverte.id === u.id || enfants.some((c) => c.id === ouverte.id)));
        }), true)));
      PO.ajouter(main, PO.el("h1", { texte: "Ce qu'on peut faire" }), PO.el("p", { class: "question", texte: "Dépliez un groupe pour voir ses fonctionnalités ; Entrée ouvre la fiche. Touche i : d'où vient l'information." }), arbre);
      const premier = (ouverte && arbre.querySelector('[data-id="' + CSS.escape(ouverte.id) + '"]')) || arbre.querySelector('[role="treeitem"]');
      if (premier) premier.tabIndex = 0;

      arbre.addEventListener("click", (ev) => {
        const n = ev.target.closest('[role="treeitem"]');
        if (!n || ev.target.closest(".bouton-sources")) return;
        ev.stopPropagation();
        if (n.hasAttribute("aria-expanded") && (n.getAttribute("aria-level") === "1" || ev.target.closest(".chevron"))) n.setAttribute("aria-expanded", String(n.getAttribute("aria-expanded") !== "true"));
        else location.hash = PO.adresse("fiche", n.dataset.id);
        focaliser(arbre, n);
      });
      arbre.addEventListener("keydown", (ev) => {
        const n = ev.target.closest('[role="treeitem"]');
        if (!n) return;
        const liste = visibles(arbre);
        const i = liste.indexOf(n);
        const ouvert = n.getAttribute("aria-expanded");
        let fait = true;
        switch (ev.key) {
          case "ArrowDown": if (liste[i + 1]) focaliser(arbre, liste[i + 1]); break;
          case "ArrowUp": if (liste[i - 1]) focaliser(arbre, liste[i - 1]); break;
          case "Home": focaliser(arbre, liste[0]); break;
          case "End": focaliser(arbre, liste[liste.length - 1]); break;
          case "ArrowRight":
            if (ouvert === "false") n.setAttribute("aria-expanded", "true");
            else if (ouvert === "true") focaliser(arbre, n.querySelector('[role="treeitem"]'));
            break;
          case "ArrowLeft":
            if (ouvert === "true") n.setAttribute("aria-expanded", "false");
            else if (n.parentElement.closest('[role="treeitem"]')) focaliser(arbre, n.parentElement.closest('[role="treeitem"]'));
            break;
          case "Enter": location.hash = PO.adresse("fiche", n.dataset.id); break;
          case "*": for (const x of arbre.querySelectorAll('[aria-expanded="false"]')) x.setAttribute("aria-expanded", "true"); break;
          default: fait = false;
        }
        if (fait) ev.preventDefault();
      });
    },
  });
})(window.PulseOverview);
