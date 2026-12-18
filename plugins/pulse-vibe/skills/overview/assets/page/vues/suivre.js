// Pulse – vue « Suivre une action » : ce qui se passe quand on lance une action, de bout en bout, d'après le code relevé
// par le pack. Les écrans qui l'appellent, l'action, ce qu'elle utilise (traitements, règles, accès aux informations,
// branchements, contrats), jusqu'aux tables qu'elle lit ou écrit. Organigramme Mermaid de gauche à droite ; chaque
// nœud ouvre sa fiche. Les champs à remplir sont listés à part (ils alourdiraient le dessin).
(function (PO) {
  "use strict";

  const SUITE = ["cas", "regles", "stockage", "adaptateur", "port", "entite", "lecture", "table"];
  const PROFONDEUR = 3;
  const MOTS = { appelle: "appelle", ecrit: "écrit", lit: "lit", implemente: "réalise", utilise: "utilise", importe: "utilise", reference: "renvoie à" };
  const COLONNE = { ecran: 0, action: 1, cas: 2, regles: 2, entite: 2, port: 3, stockage: 3, adaptateur: 3, lecture: 3, table: 4 };
  const FORMES = { ecran: ["[", "]"], action: ["([", "])"], table: ["[(", ")]"], regles: ["{{", "}}"] };

  /** La chaîne d'une action : nœuds (éléments) et liens (nature), écrans compris. */
  PO.chaineAction = function (action) {
    const noeuds = new Map([[action.id, action]]);
    const liens = [];
    const vu = new Set();
    const ajouterLien = (de, vers, nature) => {
      const cle = de + ">" + vers;
      if (vu.has(cle)) return;
      vu.add(cle);
      liens.push({ de, vers, nature });
    };
    for (const e of PO.parType("ecran")) {
      if ((e.relations || []).some((r) => r.vers === action.id && r.nature === "appelle")) noeuds.set(e.id, e), ajouterLien(e.id, action.id, "appelle");
    }
    let front = [action];
    for (let pas = 0; pas < PROFONDEUR; pas++) {
      const suivant = [];
      for (const x of front) {
        const sorties = [...(x.relations || []).map((r) => ({ vers: r.vers, nature: r.nature })), ...(x.liens || []).map((l) => ({ vers: l, nature: "utilise" }))];
        for (const s of sorties) {
          const cible = PO.element(s.vers);
          if (!cible || !SUITE.includes(cible.type)) continue;
          ajouterLien(x.id, cible.id, s.nature);
          if (!noeuds.has(cible.id)) noeuds.set(cible.id, cible), suivant.push(cible);
        }
      }
      front = suivant;
    }
    // Un même couple garde la nature la plus parlante (écrit plutôt que lit, lit plutôt qu'utilise).
    const rang = { ecrit: 0, lit: 1, appelle: 2, implemente: 3 };
    const garde = new Map();
    for (const l of liens) {
      const cle = l.de + ">" + l.vers;
      const avant = garde.get(cle);
      if (!avant || (rang[l.nature] ?? 9) < (rang[avant.nature] ?? 9)) garde.set(cle, l);
    }
    return { noeuds: [...noeuds.values()], liens: [...garde.values()] };
  };

  function dessiner(chaine, titre) {
    const ids = new Map(chaine.noeuds.map((n, i) => [n.id, "s" + i]));
    const lignes = ["flowchart LR"];
    for (const n of chaine.noeuds) {
      const [o, f] = FORMES[n.type] || ["(", ")"];
      lignes.push("  " + ids.get(n.id) + o + '"' + PO.texteMermaid((PO.nomMetier ? PO.nomMetier(n) : n.titre) + " · " + (PO.TYPES[n.type] || n.type)) + '"' + f);
    }
    for (const l of chaine.liens) lignes.push("  " + ids.get(l.de) + ' -->|"' + (MOTS[l.nature] || "utilise") + '"| ' + ids.get(l.vers));
    const noeuds = chaine.noeuds.map((n) => ({ id: ids.get(n.id), cle: n.id, classes: ["sorte-" + (n.type === "action" ? "debut" : n.type === "regles" ? "decision" : n.type === "table" ? "resultat" : "etape"), "niveau-" + (n.niveau || "repere")], etiquette: n.titre + ", " + (PO.TYPES[n.type] || n.type) }));
    const par = new Map(chaine.noeuds.map((n) => [n.id, n]));
    const etapes = ordre(chaine).map((l) => ({ texte: par.get(l.de).titre + " " + (MOTS[l.nature] || "utilise") + " " + par.get(l.vers).titre, noeuds: [ids.get(l.de), ids.get(l.vers)], liens: [[ids.get(l.de), ids.get(l.vers)]] }));
    return PO.pasAPas(PO.schema(lignes.join("\n"), titre, (svg) => PO.noeudsCliquables(svg, noeuds)), etapes, titre);
  }

  /** Les liens dans l'ordre de lecture : de l'écran vers les tables. */
  function ordre(chaine) {
    const par = new Map(chaine.noeuds.map((n) => [n.id, n]));
    const col = (id) => COLONNE[par.get(id).type] ?? 9;
    return chaine.liens.slice().sort((a, b) => col(a.de) - col(b.de) || col(a.vers) - col(b.vers));
  }

  function lecture(chaine) {
    const par = new Map(chaine.noeuds.map((n) => [n.id, n]));
    return PO.el("ol", {}, ordre(chaine).map((l) =>
      PO.el("li", { texte: par.get(l.de).titre + " " + (MOTS[l.nature] || "utilise") + " " + par.get(l.vers).titre + " (" + (PO.TYPES[par.get(l.vers).type] || "") + ")" })));
  }

  PO.enregistrer({
    id: "suivre",
    titre: "Suivre une action",
    question: "Que se passe-t-il, de bout en bout, quand on lance une action ?",
    menu: 8,
    disponible: () => (PO.parType("action").length ? true : "Aucune action relevée dans le code : la vue demande un pack de pile."),
    rendre(main, _po, cible) {
      const actions = PO.parType("action").sort((a, b) => a.titre.localeCompare(b.titre));
      const visee = PO.element(cible);
      const action = visee && visee.type === "action" ? visee : actions[0];
      const chaine = PO.chaineAction(action);
      const champs = PO.lies(action.id, "champ");
      const zone = PO.el("div", { class: "choix-contenu" });
      PO.ajouter(main,
        PO.el("h1", { texte: "Suivre une action" }),
        PO.el("div", { class: "mise-choix" },
          PO.el("nav", { class: "choix-lateral", "aria-label": "Choisir une action" },
            PO.el("p", { class: "titre-choix", texte: "Actions" }),
            PO.el("ul", {}, actions.map((a) => PO.el("li", {}, PO.el("a", { href: PO.adresse("suivre", a.id), "aria-current": a.id === action.id ? "true" : null, texte: a.titre }))))),
          zone));
      PO.ajouter(zone,
        PO.el("div", { class: "titre-fiche", "data-id": action.id, tabindex: "0" }, PO.el("h2", { texte: action.titre }), PO.pastille(action.niveau, action.raison), PO.boutonSources(action.id)),
        PO.el("p", { class: "aide", texte: "De gauche à droite : l'écran qui lance l'action, l'action, ce qu'elle utilise, jusqu'aux tables où elle lit ou écrit. Tiré du code ; chaque cadre ouvre sa fiche." }),
        chaine.liens.length ? [dessiner(chaine, action.titre), PO.lecture("Suivre " + action.titre, lecture(chaine))] : PO.el("p", { class: "vide", texte: "Le code relevé ne dit pas encore ce que cette action utilise." }),
        champs.length ? [PO.el("h3", { texte: "Ce qu'on remplit" }), PO.el("ul", { class: "liste-elements" }, champs.map((c) => PO.el("li", { "data-id": c.id }, PO.lien(c.titre, "fiche", c.id), (c.details || {}).type ? " · " + c.details.type : "")))] : null);
    },
  });
})(window.PulseOverview);
