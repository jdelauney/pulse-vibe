// Pulse – vue Processus : pour une fonctionnalité, les étapes et décisions qui mènent au résultat, tirées des exemples
// de la spec (une règle = une décision, un exemple = une branche) ou, sans spec, des résultats attendus de l'US.
// Les exemples dont l'enchaînement n'est pas établi (sans règle, ou critère illisible) sont listés à part. Organigramme
// dessiné par Mermaid (PO.schema) ; le choix de la fonctionnalité reste dans un panneau à gauche.
(function (PO) {
  "use strict";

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

  // Formes Mermaid : départ en pilule, règle en hexagone, exemple en rectangle, résultat aux bords arrondis.
  const FORMES = { debut: ["([", "])"], decision: ["{{", "}}"], etape: ["[", "]"], resultat: ["(", ")"] };

  /** L'organigramme d'une fonctionnalité, dessiné par Mermaid ; chaque nœud ouvre sa fiche. */
  function dessiner(graphe, titre) {
    const ids = new Map(graphe.noeuds.map((n, i) => [n.id, "n" + i]));
    const lignes = ["flowchart TD"];
    for (const n of graphe.noeuds) {
      const [o, f] = FORMES[n.sorte] || FORMES.etape;
      lignes.push("  " + ids.get(n.id) + o + '"' + PO.texteMermaid(n.libelle) + '"' + f);
    }
    for (const l of graphe.liens) {
      const fleche = l.redige ? (l.redige.prevu ? "-.->" : "-->") + '|"' + PO.texteMermaid(l.redige.libelle) + '"|' : "-->";
      lignes.push("  " + ids.get(l.de) + " " + fleche + " " + ids.get(l.vers));
    }
    const noeuds = graphe.noeuds.map((n) => ({ id: ids.get(n.id), cle: n.cle, classes: ["sorte-" + n.sorte, "niveau-" + (n.niveau || "decrit")], etiquette: n.libelle + (n.niveau === "a-confirmer" ? " (à confirmer)" : "") }));
    // Pas à pas : un exemple par étape (« Si … » et son « Alors … »), avec ce qui y mène.
    const par = new Map(graphe.noeuds.map((n) => [n.id, n]));
    const etapes = graphe.noeuds.filter((n) => n.sorte === "etape").map((n) => {
      const liens = graphe.liens.filter((l) => l.de === n.id || (l.vers === n.id && !l.redige));
      const ens = new Set([n.id, ...liens.flatMap((l) => [l.de, l.vers])]);
      const alors = liens.filter((l) => l.de === n.id).map((l) => par.get(l.vers)).filter((x) => x && x.sorte === "resultat");
      return { texte: n.libelle + (alors.length ? " → " + alors.map((a) => a.libelle).join(" ; ") : ""), noeuds: [...ens].map((x) => ids.get(x)), liens: liens.map((l) => [ids.get(l.de), ids.get(l.vers)]) };
    });
    return PO.pasAPas(PO.schema(lignes.join("\n"), titre, (svg) => PO.noeudsCliquables(svg, noeuds)), etapes, titre);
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
    menu: 4,
    disponible: () => (PO.parType("us").length ? true : "Aucune fonctionnalité n'est encore détaillée : les parcours apparaîtront avec /pulse:us et /pulse:spec."),
    rendre(main, _po, cible) {
      const liste = PO.usOrdonnees();
      const viseUs = cible ? (PO.element(cible) || {}).type === "us" ? PO.element(cible) : PO.lies(cible, "us")[0] : null;
      const us = viseUs || liste[0];
      const graphe = PO.grapheProcessus(us);
      // Le choix de la fonctionnalité dans un panneau à gauche, qui reste en place pendant le défilement.
      const zone = PO.el("div", { class: "choix-contenu" });
      PO.ajouter(main,
        PO.el("h1", { texte: "Comment ça se passe" }),
        PO.el("div", { class: "mise-choix" },
          PO.el("nav", { class: "choix-lateral", "aria-label": "Choisir une fonctionnalité" },
            PO.el("p", { class: "titre-choix", texte: "Fonctionnalités" }),
            PO.el("ul", {}, liste.map((u) => PO.el("li", {}, PO.el("a", { href: PO.adresse("processus", u.id), "aria-current": u.id === us.id ? "true" : null, texte: u.titre }))))),
          zone));
      PO.ajouter(zone, PO.el("div", { class: "titre-fiche", "data-id": us.id, tabindex: "0" }, PO.el("h2", { texte: us.titre }), PO.pastille(us.niveau, us.raison), PO.boutonSources(us.id)));
      if (graphe.noeuds.length === 1) PO.ajouter(zone, PO.el("p", { class: "vide", texte: "Les étapes de cette fonctionnalité ne sont pas encore écrites : elles viendront de ses résultats attendus (/pulse:us) ou de sa spec (/pulse:spec)." }));
      else {
        PO.ajouter(zone, PO.bandeauRevoir(graphe.vue), PO.el("p", { class: "aide", texte: "Chaque branche vient d'un exemple écrit dans la spec ou d'un résultat attendu. Entrée ouvre sa fiche ; touche i : d'où vient l'information." }), dessiner(graphe, us.titre), PO.lecture("Comment ça se passe", lectureTexte(graphe)));
        if (graphe.enchainements.length) {
          PO.ajouter(zone, PO.el("h3", { texte: "Ce qui s'enchaîne" }), PO.el("p", { class: "aide", texte: "Rédigé par Pulse : quel exemple en suit un autre." }),
            PO.el("ul", { class: "liste-elements" }, graphe.enchainements.map((e) => {
              const a = PO.attributsRediges(e);
              return PO.el("li", a, e.libelle, PO.marquesRedigees(a["data-id"]));
            })));
        }
      }
      if (graphe.independants.length) {
        PO.ajouter(zone, PO.el("h3", { texte: "Cas indépendants" }), PO.el("p", { class: "aide", texte: "Leur place dans le parcours n'est écrite nulle part." }),
          PO.el("ul", { class: "liste-elements" }, graphe.independants.map((e) => PO.el("li", { "data-id": e.id, tabindex: "0" }, PO.lien(phrase(e.titre || e.id), "fiche", e.id), " ", PO.pastille(e.niveau, e.raison), PO.boutonSources(e.id)))));
      }
    },
  });
})(window.PulseOverview);
