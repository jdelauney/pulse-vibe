// Pulse – vue Cycle de vie (rédigée par Pulse) : les états qu'une information peut prendre et ce qui la fait changer
// d'état, en organigramme dessiné par Mermaid (PO.schema), avec sa lecture en texte. Chaque état et chaque passage
// citent leurs sources (touche i sur un état ou dans la lecture).
(function (PO) {
  "use strict";

  /** Le cycle de vie en organigramme Mermaid, de gauche à droite : états en pilules, passages en flèches légendées
   * (en pointillés : prévu dans la spec). Un état ouvre ses sources au clic ou à la touche i. */
  function dessiner(vue, cles) {
    const ids = new Map(vue.etats.map((e, i) => [e.id, "e" + i]));
    const lignes = ["flowchart LR"];
    for (const e of vue.etats) lignes.push("  " + ids.get(e.id) + '(["' + PO.texteMermaid(e.libelle) + '"])');
    for (const tr of vue.transitions) {
      if (!ids.has(tr.de) || !ids.has(tr.vers)) continue;
      lignes.push("  " + ids.get(tr.de) + " " + (tr.prevu ? "-.->" : "-->") + '|"' + PO.texteMermaid(tr.libelle) + '"| ' + ids.get(tr.vers));
    }
    const noeuds = vue.etats.map((e) => ({ id: ids.get(e.id), cle: cles.get(e), classes: ["noeud-etat", "niveau-" + (e.niveau || "decrit"), ...(e.prevu ? ["prevu"] : [])], etiquette: "État : " + e.libelle + (e.prevu ? " (prévu dans la spec)" : "") }));
    const libelle = new Map(vue.etats.map((e) => [e.id, e.libelle]));
    const etapes = vue.transitions.filter((tr) => ids.has(tr.de) && ids.has(tr.vers)).map((tr) => ({
      texte: "« " + libelle.get(tr.de) + " » → « " + libelle.get(tr.vers) + " » : " + tr.libelle + (tr.prevu ? " (prévu)" : ""),
      noeuds: [ids.get(tr.de), ids.get(tr.vers)], liens: [[ids.get(tr.de), ids.get(tr.vers)]] }));
    return PO.pasAPas(PO.schema(lignes.join("\n"), vue.titre || vue.id, (svg) => PO.noeudsCliquables(svg, noeuds, (n) => PO.ouvrirSources(n.cle))), etapes, vue.titre || vue.id);
  }

  PO.enregistrer({
    id: "cycle",
    titre: "Cycle de vie",
    question: "Quels états une information peut-elle prendre, et qu'est-ce qui les fait changer ?",
    menu: 5,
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
