// Pulse – vue Processus : pour une fonctionnalité, les étapes et décisions qui mènent au résultat, tirées des exemples
// de la spec (une règle = une décision, un exemple = une branche) ou, sans spec, des résultats attendus de l'US.
// Les exemples dont l'enchaînement n'est pas établi (sans règle, ou critère illisible) sont listés à part.
(function (PO) {
  "use strict";

  const LARGEUR = 232;
  const premiere = (s, sorte) => ((s.details || {}).etapes || []).filter((e) => e.sorte === sorte).map((e) => e.texte);
  const phrase = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /** Une branche « si … alors … » tirée d'un scénario (étapes) ou d'un critère (contexte, action, résultat). */
  function brancheDe(el, depuis) {
    if (el.type === "scenario") return { depuis, el, si: premiere(el, "contexte").concat(premiere(el, "action")).join(", puis ") || el.titre, alors: premiere(el, "resultat").join(", et ") || el.titre };
    const d = el.details || {};
    return { depuis, el, si: [d.contexte, d.action].filter(Boolean).join(", et ") || el.titre, alors: d.resultat || el.titre };
  }

  /** Le graphe d'une fonctionnalité : { noeuds: [{ id, cle, sorte, libelle, niveau, raison }], liens: [{ de, vers }], independants: [élément] }. */
  PO.grapheProcessus = function (us) {
    const acteur = PO.lies(us.id, "acteur")[0];
    const noeuds = [{ id: "debut", cle: us.id, sorte: "debut", libelle: (acteur ? acteur.titre + " : " : "") + us.titre.charAt(0).toLowerCase() + us.titre.slice(1), niveau: us.niveau, raison: us.raison }];
    const liens = [];
    const independants = [];
    const scenarios = PO.lies(us.id, "scenario").sort((a, b) => (a.sources[0] || {}).ligne - (b.sources[0] || {}).ligne);
    const branches = [];
    if (scenarios.length) {
      const regles = new Map();
      for (const s of scenarios) {
        const r = (s.details || {}).regle;
        if (!r) {
          independants.push(s);
          continue;
        }
        if (!regles.has(r)) regles.set(r, []);
        regles.get(r).push(s);
      }
      let k = 0;
      for (const [regle, liste] of regles) {
        const id = "regle-" + ++k;
        noeuds.push({ id, cle: liste[0].id, sorte: "decision", libelle: regle, niveau: "decrit" });
        liens.push({ de: "debut", vers: id });
        for (const s of liste) branches.push(brancheDe(s, id));
      }
    } else {
      const criteres = PO.lies(us.id, "critere").sort((a, b) => ((a.details || {}).n || 0) - ((b.details || {}).n || 0));
      const lisibles = criteres.filter((c) => (c.details || {}).resultat);
      independants.push(...criteres.filter((c) => !(c.details || {}).resultat));
      let depuis = "debut";
      if (lisibles.length > 1) {
        noeuds.push({ id: "selon", cle: us.id, sorte: "decision", libelle: "Selon la situation", niveau: "decrit" });
        liens.push({ de: "debut", vers: "selon" });
        depuis = "selon";
      }
      for (const c of lisibles) branches.push(brancheDe(c, depuis));
    }
    // Enchaînements rédigés par Pulse (vue processus:US-XXX) : un exemple qui en suit un autre. Un exemple indépendant
    // qu'un enchaînement relie prend place dans le parcours.
    const redigee = PO.vueRedigee("processus:" + us.id.slice(3));
    const enchainements = [];
    for (const e of (redigee && redigee.enchainements) || []) {
      for (const id of [e.de, e.vers]) {
        const i = independants.findIndex((x) => x.id === id);
        if (i < 0) continue;
        const [el] = independants.splice(i, 1);
        branches.push(brancheDe(el, id === e.de ? "debut" : null));
      }
      if (branches.some((b) => b.el.id === e.de) && branches.some((b) => b.el.id === e.vers)) enchainements.push(e);
    }
    branches.forEach((b, i) => {
      const si = "si-" + i;
      const alors = "alors-" + i;
      noeuds.push({ id: si, cle: b.el.id, sorte: "etape", libelle: "Si " + b.si, niveau: b.el.niveau, raison: b.el.raison });
      noeuds.push({ id: alors, cle: b.el.id, sorte: "resultat", libelle: "Alors " + b.alors, niveau: b.el.niveau, raison: b.el.raison });
      if (b.depuis) liens.push({ de: b.depuis, vers: si });
      liens.push({ de: si, vers: alors });
    });
    const rangDe = (id) => branches.findIndex((b) => b.el.id === id);
    for (const e of enchainements) liens.push({ de: "alors-" + rangDe(e.de), vers: "si-" + rangDe(e.vers), redige: e });
    return { noeuds, liens, independants, enchainements, vue: redigee };
  };

  function dessiner(graphe, titre) {
    const { disposer, couper } = window.PulseDisposition;
    const lignes = new Map(graphe.noeuds.map((n) => [n.id, couper(n.libelle, 32, 4)]));
    const dispo = disposer(graphe.noeuds.map((n) => ({ id: n.id, largeur: LARGEUR, hauteur: 26 + lignes.get(n.id).length * 18 })), graphe.liens, { ecartX: 28, ecartY: 44 });
    const fleche = "fleche-" + Math.random().toString(36).slice(2, 8);
    const svg = PO.svg("svg", { class: "diagramme", width: dispo.largeur, height: dispo.hauteur, viewBox: "0 0 " + dispo.largeur + " " + dispo.hauteur, role: "group", "aria-label": "Diagramme : " + titre },
      PO.svg("defs", {}, PO.svg("marker", { id: fleche, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse" }, PO.svg("path", { d: "M0,0 L10,5 L0,10 z", class: "pointe" }))),
      dispo.traces.map((t) => PO.svg("polyline", { class: "trait" + (graphe.liens.some((l) => l.redige && l.redige.prevu && l.de === t.de && l.vers === t.vers) ? " trait-prevu" : ""), points: t.points.map((p) => p.join(",")).join(" "), "marker-end": "url(#" + fleche + ")" })),
      graphe.noeuds.map((n) => {
        const p = dispo.positions[n.id];
        const l = lignes.get(n.id);
        return PO.svg("g", { class: "noeud noeud-" + n.sorte + " niveau-" + (n.niveau || "decrit"), tabindex: "0", role: "button", "data-id": n.cle, "aria-label": n.libelle + (n.niveau === "a-confirmer" ? " (à confirmer)" : ""), transform: "translate(" + p.x + "," + p.y + ")",
          onclick: () => (location.hash = PO.adresse("fiche", n.cle)),
          onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); location.hash = PO.adresse("fiche", n.cle); } } },
          PO.svg("rect", { width: p.largeur, height: p.hauteur, rx: n.sorte === "debut" ? p.hauteur / 2 : n.sorte === "decision" ? 4 : 10 }),
          PO.svg("text", { x: p.largeur / 2, y: 13 + 18 }, l.map((t, i) => PO.svg("tspan", { x: p.largeur / 2, dy: i ? "18" : "0", texte: t }))));
      }));
    return PO.el("div", { class: "cadre-diagramme" }, svg);
  }

  function lectureTexte(graphe) {
    const n = new Map(graphe.noeuds.map((x) => [x.id, x]));
    const suivants = (id) => graphe.liens.filter((l) => l.de === id).map((l) => n.get(l.vers));
    const branche = (si) => PO.el("li", {}, si.libelle + " — " + suivants(si.id).filter((a) => a.sorte === "resultat").map((a) => a.libelle).join(" ; "), si.niveau === "a-confirmer" ? " (à confirmer)" : "");
    const vers = (id) => (n.get(id) || {}).libelle || id;
    return PO.el("ol", {},
      PO.el("li", { texte: "Départ : " + n.get("debut").libelle }),
      suivants("debut").map((x) => (x.sorte === "decision"
        ? PO.el("li", {}, (x.id === "selon" ? "" : "Règle : ") + x.libelle, PO.el("ul", {}, suivants(x.id).map(branche)))
        : branche(x))),
      graphe.liens.filter((l) => l.redige).map((l) => PO.el("li", { texte: "Ensuite : " + vers(l.de) + " → " + vers(l.vers) + " (" + l.redige.libelle + ")" })));
  }

  PO.enregistrer({
    id: "processus",
    titre: "Processus",
    question: "Quelles étapes et quelles décisions mènent au résultat ?",
    menu: 3,
    disponible: () => (PO.parType("us").length ? true : "Aucune fonctionnalité n'est encore détaillée : les parcours apparaîtront avec /pulse:us et /pulse:spec."),
    rendre(main, _po, cible) {
      const liste = PO.usOrdonnees();
      const viseUs = cible ? (PO.element(cible) || {}).type === "us" ? PO.element(cible) : PO.lies(cible, "us")[0] : null;
      const us = viseUs || liste[0];
      const graphe = PO.grapheProcessus(us);
      PO.ajouter(main,
        PO.el("h1", { texte: "Comment ça se passe" }),
        PO.el("nav", { class: "choix-us", "aria-label": "Choisir une fonctionnalité" }, PO.el("ul", {}, liste.map((u) => PO.el("li", {}, PO.el("a", { href: PO.adresse("processus", u.id), "aria-current": u.id === us.id ? "true" : null, texte: u.titre }))))),
        PO.el("div", { class: "titre-fiche", "data-id": us.id, tabindex: "0" }, PO.el("h2", { texte: us.titre }), PO.pastille(us.niveau, us.raison), PO.boutonSources(us.id)),
      );
      if (graphe.noeuds.length === 1) PO.ajouter(main, PO.el("p", { class: "vide", texte: "Les étapes de cette fonctionnalité ne sont pas encore écrites : elles viendront de ses résultats attendus (/pulse:us) ou de sa spec (/pulse:spec)." }));
      else {
        PO.ajouter(main, PO.bandeauRevoir(graphe.vue), PO.el("p", { class: "aide", texte: "Chaque branche vient d'un exemple écrit dans la spec ou d'un résultat attendu. Entrée ouvre sa fiche ; touche i : d'où vient l'information." }), dessiner(graphe, us.titre), PO.lecture("Comment ça se passe", lectureTexte(graphe)));
        if (graphe.enchainements.length) {
          PO.ajouter(main, PO.el("h3", { texte: "Ce qui s'enchaîne" }), PO.el("p", { class: "aide", texte: "Rédigé par Pulse : quel exemple en suit un autre." }),
            PO.el("ul", { class: "liste-elements" }, graphe.enchainements.map((e) => {
              const a = PO.attributsRediges(e);
              return PO.el("li", a, e.libelle, PO.marquesRedigees(a["data-id"]));
            })));
        }
      }
      if (graphe.independants.length) {
        PO.ajouter(main, PO.el("h3", { texte: "Cas indépendants" }), PO.el("p", { class: "aide", texte: "Leur place dans le parcours n'est écrite nulle part." }),
          PO.el("ul", { class: "liste-elements" }, graphe.independants.map((e) => PO.el("li", { "data-id": e.id, tabindex: "0" }, PO.lien(phrase(e.titre || e.id), "fiche", e.id), " ", PO.pastille(e.niveau, e.raison), PO.boutonSources(e.id)))));
      }
    },
  });
})(window.PulseOverview);
