// Pulse – vue Cycle de vie (rédigée par Pulse) : les états qu'une information peut prendre et ce qui la fait changer
// d'état, en diagramme (mise en couches de disposition.js), avec sa lecture en texte. Chaque état et chaque passage
// citent leurs sources (touche i sur un état ou dans la lecture).
(function (PO) {
  "use strict";

  const LARGEUR = 200;

  function dessiner(vue, cles) {
    const { disposer, couper } = window.PulseDisposition;
    const lignes = new Map(vue.etats.map((e) => [e.id, couper(e.libelle, 26, 3)]));
    const dispo = disposer(vue.etats.map((e) => ({ id: e.id, largeur: LARGEUR, hauteur: 26 + lignes.get(e.id).length * 18 })), vue.transitions.map((t) => ({ de: t.de, vers: t.vers })), { ecartX: 40, ecartY: 64 });
    const fleche = "fleche-" + Math.random().toString(36).slice(2, 8);
    const titre = vue.titre || vue.id;
    return PO.el("div", { class: "cadre-diagramme" }, PO.svg("svg", { class: "diagramme", width: dispo.largeur, height: dispo.hauteur, viewBox: "0 0 " + dispo.largeur + " " + dispo.hauteur, role: "group", "aria-label": "Diagramme : " + titre },
      PO.svg("defs", {}, PO.svg("marker", { id: fleche, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse" }, PO.svg("path", { d: "M0,0 L10,5 L0,10 z", class: "pointe" }))),
      dispo.traces.map((t, i) => {
        const tr = vue.transitions[i];
        const milieu = t.points[Math.floor(t.points.length / 2)];
        return PO.svg("g", { class: tr.prevu ? "prevu" : null },
          PO.svg("polyline", { class: "trait", points: t.points.map((p) => p.join(",")).join(" "), "marker-end": "url(#" + fleche + ")" }),
          PO.svg("text", { class: "etiquette-trait", x: milieu[0] + 6, y: milieu[1] - 4, texte: couper(tr.libelle, 30, 1)[0] }));
      }),
      vue.etats.map((e) => {
        const p = dispo.positions[e.id];
        const l = lignes.get(e.id);
        return PO.svg("g", { class: "noeud noeud-etat niveau-" + (e.niveau || "decrit") + (e.prevu ? " prevu" : ""), tabindex: "0", "data-id": cles.get(e), "aria-label": "État : " + e.libelle + (e.prevu ? " (prévu dans la spec)" : ""), transform: "translate(" + p.x + "," + p.y + ")" },
          PO.svg("rect", { width: p.largeur, height: p.hauteur, rx: p.hauteur / 2 }),
          PO.svg("text", { x: p.largeur / 2, y: 13 + 18 }, l.map((t, i) => PO.svg("tspan", { x: p.largeur / 2, dy: i ? "18" : "0", texte: t }))));
      })));
  }

  PO.enregistrer({
    id: "cycle",
    titre: "Cycle de vie",
    question: "Quels états une information peut-elle prendre, et qu'est-ce qui les fait changer ?",
    menu: 4,
    disponible: () => (PO.vuesRedigees("cycle").length ? true : PO.SANS_REDACTION),
    rendre(main, _po, cible) {
      const { liste, vue } = PO.redigeeVisee("cycle", cible);
      const objet = PO.element(vue.objet);
      const cles = new Map(vue.etats.map((e) => [e, PO.cleRedigee(e)]));
      const nom = (id) => (vue.etats.find((e) => e.id === id) || {}).libelle || id;
      const sansTransition = (e) => !vue.transitions.some((t) => t.de === e.id || t.vers === e.id);
      const isoles = vue.etats.filter(sansTransition);
      PO.ajouter(main,
        PO.el("h1", { texte: "Cycle de vie" }),
        PO.choixRediges("cycle", liste, vue, "Choisir une information"),
        PO.el("h2", { texte: vue.titre || (objet ? objet.titre : vue.id) }),
        objet ? PO.el("p", { class: "aide" }, "Information suivie : ", PO.lien(objet.titre || objet.id, "fiche", objet.id)) : null,
        PO.bandeauRevoir(vue),
        PO.el("p", { class: "aide", texte: "Un trait plein : écrit dans les documents ou le code ; en pointillés : prévu ou à confirmer. Touche i : d'où vient chaque état." }),
        dessiner(vue, cles),
        isoles.length ? PO.el("p", { class: "aide", role: "note", texte: (isoles.length === 1 ? "L'état « " + isoles[0].libelle + " » n'a" : "Les états " + isoles.map((e) => "« " + e.libelle + " »").join(", ") + " n'ont") + " aucun passage décrit : on ne sait pas encore ce qui fait entrer dans " + (isoles.length === 1 ? "cet état" : "ces états") + " ni en sortir." }) : null,
        PO.lecture("Cycle de vie", [
          PO.el("h3", { texte: "États" }),
          PO.el("ul", { class: "liste-elements" }, vue.etats.map((e) => PO.el("li", {}, e.libelle, PO.marquesRedigees(cles.get(e)),
            sansTransition(e) ? PO.el("span", { class: "doux etat-inconnu", texte: " On ne sait pas encore ce qui fait entrer dans cet état ni en sortir." }) : null))),
          PO.el("h3", { texte: "Ce qui le fait changer" }),
          PO.el("ul", { class: "liste-elements" }, vue.transitions.map((t) => {
            const a = PO.attributsRediges(t);
            return PO.el("li", a, PO.el("strong", { texte: nom(t.de) + " → " + nom(t.vers) }), " : " + t.libelle, PO.marquesRedigees(a["data-id"]));
          })),
        ]),
      );
    },
  });
})(window.PulseOverview);
