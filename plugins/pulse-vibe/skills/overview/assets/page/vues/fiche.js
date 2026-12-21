// Pulse – fiche d'un élément : pour une fonctionnalité, le résultat attendu, la règle principale, les exemples de
// parcours et les tests qui les citent ; pour les autres éléments, ce que l'on sait et ce qui y est relié.
(function (PO) {
  "use strict";

  const NATURES = { ecrit: "Écrit dans", lit: "Lit", appelle: "Appelle", contient: "Demande", reference: "Renvoie à", importe: "Utilise", implemente: "Réalise", herite: "Hérite de", utilise: "Reçoit" };
  const DANS_LE_CODE = ["ecran", "action", "lecture", "cas", "stockage", "table", "adaptateur"];

  const resultatAttendu = (us) => {
    const scenarios = PO.lies(us.id, "scenario");
    const alors = scenarios.length && (scenarios[0].details || {}).etapes ? scenarios[0].details.etapes.find((e) => e.sorte === "resultat") : null;
    if (alors) return alors.texte;
    const criteres = PO.lies(us.id, "critere").sort((a, b) => ((a.details || {}).n || 0) - ((b.details || {}).n || 0));
    return criteres.length && criteres[0].details ? criteres[0].details.resultat : "";
  };

  /** La règle principale réécrite par Pulse (vue fiche:US-XXX), avec ses sources. */
  function regleRedigee(us) {
    const v = PO.vueRedigee("fiche:" + us.id.slice(3));
    if (!v || !v.regle) return null;
    const a = PO.attributsRediges(v.regle);
    return [PO.el("dt", { texte: "La règle qui compte le plus" }), PO.el("dd", a, v.regle.libelle, PO.marquesRedigees(a["data-id"]))];
  }
  /** Liens vers les vues rédigées qui citent cette fonctionnalité ou ses éléments. */
  function liensRediges(us) {
    const ids = new Set([us.id, ...PO.lies(us.id).map((x) => x.id)]);
    const cite = (v) => JSON.stringify(v).split('"').some((s) => ids.has(s));
    const liens = [];
    const vues = { carte: "Voir la carte", cycle: "Voir le cycle de vie", sequence: "Voir la séquence", trajet: "Voir le trajet des données" };
    for (const [type, texte] of Object.entries(vues)) {
      const v = PO.vuesRedigees(type).find(cite);
      if (v) liens.push(" ", PO.lien(texte + (type === "carte" ? "" : " : " + (v.titre || v.id)), type, type === "carte" ? null : v.id, "bouton"));
    }
    return liens;
  }

  function ficheUs(main, us) {
    const d = us.details || {};
    const acteur = PO.lies(us.id, "acteur")[0];
    const regles = PO.lies(us.id, "regle");
    const scenarios = PO.lies(us.id, "scenario");
    const criteres = PO.lies(us.id, "critere").sort((a, b) => ((a.details || {}).n || 0) - ((b.details || {}).n || 0));
    const resultat = resultatAttendu(us);
    PO.ajouter(main,
      PO.el("p", { class: "fil" }, PO.lien("Fonctionnalités", "arborescence", us.id), " › " + us.id.slice(3)),
      PO.el("div", { class: "titre-fiche", "data-id": us.id, tabindex: "0" }, PO.el("h1", { texte: us.titre }), PO.pastille(us.niveau, us.raison), PO.boutonSources(us.id)),
      us.raison ? PO.el("p", { class: "raison", texte: us.raison }) : null,
      PO.blocNote ? PO.blocNote(us.id) : null,
      d.action ? PO.el("p", { class: "recit" }, "« En tant que ", PO.el("strong", { texte: acteur ? acteur.titre.toLowerCase() : "utilisateur" }), ", je souhaite " + d.action + (d.objectif ? " afin de " + d.objectif : "") + ". »") : null,
      PO.el("dl", { class: "faits" },
        resultat ? [PO.el("dt", { texte: "Résultat attendu" }), PO.el("dd", { texte: resultat })] : null,
        regleRedigee(us) || (regles.length ? [PO.el("dt", { texte: "La règle qui compte le plus" }), PO.el("dd", { "data-id": regles[0].id, texte: regles[0].titre })] : null),
        d.priorite ? [PO.el("dt", { texte: "Priorité" }), PO.el("dd", { texte: d.priorite })] : null,
        d.plan ? [PO.el("dt", { texte: "Réalisation" }), PO.el("dd", { texte: d.plan.faites + " tâche" + (d.plan.faites > 1 ? "s" : "") + " sur " + d.plan.taches + " cochées dans le plan" })] : null),
      PO.el("p", { class: "liens-vues" }, PO.lien("Voir comment ça se passe", "processus", us.id, "bouton"), liensRediges(us)),
      PO.bandeauRevoir(PO.vueRedigee("fiche:" + us.id.slice(3))),
      PO.blocPourquoi(us.id),
    );
    const code = PO.lies(us.id).filter((x) => DANS_LE_CODE.includes(x.type)).sort((a, b) => DANS_LE_CODE.indexOf(a.type) - DANS_LE_CODE.indexOf(b.type) || (a.titre || "").localeCompare(b.titre || ""));
    if (code.length) {
      PO.ajouter(main, PO.el("h2", { texte: "Dans le code" }), PO.el("p", { class: "aide", texte: "Les écrans, actions et informations que les tests ou le plan de cette fonctionnalité relient à elle." }),
        PO.el("ul", { class: "liste-elements" }, code.map((x) => PO.el("li", { "data-id": x.id, tabindex: "0" }, PO.lien(x.titre || x.id, "fiche", x.id), " · " + (PO.TYPES[x.type] || x.type), " ", PO.pastille(x.niveau, x.raison), PO.boutonSources(x.id)))));
    }
    if (scenarios.length) {
      PO.ajouter(main, PO.el("h2", { texte: "Exemples de parcours" }), PO.el("ul", { class: "liste-elements" }, scenarios.map((s) => {
        const tests = PO.lies(s.id, "test");
        return PO.el("li", { "data-id": s.id, tabindex: "0" },
          PO.el("span", { class: "titre-element", texte: s.titre }), " ", PO.pastille(s.niveau, s.raison), PO.boutonSources(s.id),
          tests.length ? PO.el("p", { class: "aide", texte: "Un test décrit cet exemple : " + tests.map((t) => t.sources[0].chemin).join(", ") }) : (s.details || {}).ecart === "non-repere" ? PO.el("p", { class: "aide", texte: "Prévu pour être testé automatiquement ; aucun test ne le cite encore." }) : null,
          s.raison ? PO.el("p", { class: "raison", texte: s.raison }) : null);
      })));
    } else if (criteres.length) {
      PO.ajouter(main, PO.el("h2", { texte: "Résultats attendus" }), PO.el("ol", { class: "liste-elements" }, criteres.map((c) => PO.el("li", { "data-id": c.id, tabindex: "0" },
        PO.el("span", { class: "titre-element", texte: c.titre }), " ", PO.pastille(c.niveau, c.raison), PO.boutonSources(c.id),
        PO.el("p", { texte: (c.details || {}).resultat ? "Alors " + c.details.resultat : (c.sources[0] || {}).extrait || "" })))));
    }
    const fiches = PO.lies(us.id, "fiche-test");
    if (fiches.length) {
      PO.ajouter(main, PO.el("h2", { texte: "Test à la main" }), PO.el("ul", { class: "liste-elements" }, fiches.map((f) => PO.el("li", { "data-id": f.id, tabindex: "0" }, PO.lien(f.titre, "fiche", f.id), PO.boutonSources(f.id)))));
    }
    if ((d.historique || []).length) {
      PO.ajouter(main, PO.el("h2", { texte: "Enregistrements" }), PO.el("p", { class: "aide", texte: "Les enregistrements (commits) des tâches de cette fonctionnalité, le plus récent en premier." }),
        PO.el("ul", { class: "liste-historique" }, d.historique.map((h) => PO.el("li", {}, PO.el("time", { datetime: h.date, texte: h.date }), " " + h.message))));
    }
  }

  // « Ce qui en dépend » (lot I) : ce qui mène à cet élément par les liens du code, 4 pas au plus, écrans et actions d'abord.
  const DU_CODE = ["ecran", "action", "cas", "regles", "stockage", "adaptateur", "port", "entite", "lecture", "table", "classe"];
  const ORDRE_DEPENDANTS = ["ecran", "action", "cas", "regles", "lecture", "stockage", "adaptateur", "port", "entite", "classe", "table"];
  PO.dependants = function (id) {
    const entrants = new Map();
    for (const x of PO.donnees.inventaire) {
      if (!DU_CODE.includes(x.type)) continue;
      const vers = new Set([...(x.relations || []).map((r) => r.vers), ...(x.liens || [])]);
      for (const v of vers) {
        if (!entrants.has(v)) entrants.set(v, []);
        entrants.get(v).push(x);
      }
    }
    const vu = new Set([id]);
    const trouves = [];
    let front = [id];
    for (let pas = 0; pas < 4 && front.length; pas++) {
      const suivant = [];
      for (const v of front) for (const x of entrants.get(v) || []) if (!vu.has(x.id)) vu.add(x.id), trouves.push(x), suivant.push(x.id);
      front = suivant;
    }
    return trouves.sort((a, b) => ORDRE_DEPENDANTS.indexOf(a.type) - ORDRE_DEPENDANTS.indexOf(b.type) || a.titre.localeCompare(b.titre));
  };

  function ficheGenerale(main, e) {
    const d = e.details || {};
    const infos = [
      ["Définition", d.definition],
      ["Qui est-ce ?", d.quiEst],
      ["Ce qu'il veut", d.veut],
      ["Rôle", d.role],
      ["Objectif", d.objectif],
      ["Priorité", d.priorite],
      ["Pourquoi", d.pourquoi],
      [e.type === "piege" ? "Noté le" : "Décidé le", PO.EST_UN_POURQUOI.includes(e.type) ? d.date : null],
      ["État", d.statut],
      ["Origine", d.origine],
      ["Adresse", d.adresse],
      ["Qui peut l'utiliser", d.acces],
      ["Méthodes", d.methodes && d.methodes.join(", ")],
      ["Ce qu'on y écrit", e.type === "champ" ? d.type : null],
      ["Choix possibles", e.type === "champ" && d.choix ? d.choix.join(", ") : null],
      ["À remplir", e.type === "champ" ? (d.obligatoire ? "obligatoirement" : d.facultatif ? "facultatif" : null) : null],
      ["Valeurs possibles", d.valeurs && d.valeurs.join(", ")],
      ["Relié par", d.rattachement === "plan" ? "le plan de la fonctionnalité (aucun test ne l'importe encore)" : null],
    ].filter((x) => x[1]);
    const typees = new Set((e.relations || []).map((r) => r.vers));
    const lies = PO.lies(e.id).filter((x) => x.type !== "application" && !PO.EST_UN_POURQUOI.includes(x.type) && !typees.has(x.id));
    const relations = (e.relations || []).map((r) => ({ r, cible: PO.element(r.vers) })).filter((x) => x.cible);
    PO.ajouter(main,
      PO.el("p", { class: "fil", texte: PO.TYPES[e.type] || e.type }),
      PO.el("div", { class: "titre-fiche", "data-id": e.id, tabindex: "0" }, PO.el("h1", { texte: PO.nomMetier(e) }), PO.pastille(e.niveau, e.raison), PO.boutonSources(e.id)),
      e.raison ? PO.el("p", { class: "raison", texte: e.raison }) : null,
      PO.blocNote ? PO.blocNote(e.id) : null,
      infos.length ? PO.el("dl", { class: "faits" }, infos.map((x) => [PO.el("dt", { texte: x[0] }), PO.el("dd", { texte: x[1] })])) : null,
      PO.blocPourquoi(e.id),
      (d.ecartees || []).length ? [PO.el("h2", { texte: "Ce qui a été écarté" }), PO.el("ul", { class: "liste-elements" }, d.ecartees.map((x) => PO.el("li", { texte: x })))] : null,
      (d.consequences || []).length ? [PO.el("h2", { texte: "Ce que cela entraîne" }), PO.el("ul", { class: "liste-elements" }, d.consequences.map((x) => PO.el("li", { texte: x })))] : null,
      d.etapes ? PO.el("ol", { class: "etapes" }, d.etapes.map((s) => PO.el("li", {}, PO.el("strong", { texte: s.mot }), " " + s.texte))) : null,
      e.type === "table" && (d.colonnes || []).length ? [PO.el("h2", { texte: "Colonnes" }), PO.el("table", { class: "colonnes" },
        PO.el("thead", {}, PO.el("tr", {}, ["Colonne", "Ce qu'elle contient", "Obligatoire"].map((x) => PO.el("th", { scope: "col", texte: x })))),
        PO.el("tbody", {}, d.colonnes.map((c) => PO.el("tr", { class: c.technique ? "technique" : null },
          PO.el("td", { texte: c.nom + (c.cle ? " (identifiant)" : "") + (c.unique ? " (unique)" : "") }),
          PO.el("td", { texte: (c.choix ? "choix : " + c.choix.join(", ") : c.type) + (c.vers ? ", renvoie à « " + c.vers + " »" : "") }),
          PO.el("td", { texte: c.obligatoire ? "oui" : "non" })))))] : null,
      e.type === "table" && (d.index || []).length ? [PO.el("h2", { texte: "Index" }), PO.el("ul", { class: "liste-elements" }, d.index.map((i) =>
        PO.el("li", { texte: (i.unique ? "Jamais deux fois la même valeur pour " : "Recherche rapide par ") + i.colonnes.join(" + ") + " (" + i.nom + ")" })))] : null,
      relations.length ? [PO.el("h2", { texte: "Ce qu'il fait" }), PO.el("ul", { class: "liste-elements" }, relations.map((x) => PO.el("li", {},
        (NATURES[x.r.nature] || "Relié à") + " ", PO.lien(x.cible.titre || x.cible.id, "fiche", x.cible.id), " · " + (PO.TYPES[x.cible.type] || x.cible.type))))] : null,
      (() => {
        if (!DU_CODE.includes(e.type) || e.type === "ecran") return null;
        const dep = PO.dependants(e.id);
        return dep.length ? [PO.el("h2", { texte: "Ce qui en dépend" }), PO.el("p", { class: "aide", texte: "Si cet élément change, voici ce qui l'utilise, directement ou par étapes, d'après le code." }),
          PO.el("ul", { class: "liste-elements" }, dep.map((x) => PO.el("li", { "data-id": x.id }, PO.lien(PO.nomMetier(x), "fiche", x.id), " · " + (PO.TYPES[x.type] || x.type))))] : null;
      })(),
      lies.length && e.type !== "objet" ? [PO.el("h2", { texte: "Relié à" }), PO.el("ul", { class: "liste-elements" }, lies.map((x) => PO.el("li", {}, PO.lien(x.titre || x.id, "fiche", x.id), " · " + (PO.TYPES[x.type] || x.type))))] : null,
      e.type === "objet" && PO.apparitions ? (() => {
        const ap = PO.apparitions(e);
        return [PO.el("h2", { texte: "Où ce mot apparaît" }), ap.length ? PO.el("ul", { class: "liste-elements" }, ap.map((x) => PO.el("li", { "data-id": x.id }, PO.lien(x.titre || x.id, "fiche", x.id), " · " + (PO.TYPES[x.type] || x.type)))) : PO.el("p", { class: "vide", texte: "Ce mot n'apparaît encore nulle part dans l'application." })];
      })() : null,
    );
  }

  PO.enregistrer({
    id: "fiche",
    titre: "Fiche",
    rendre(main, _po, id) {
      const e = PO.element(id);
      if (!e) {
        PO.ajouter(main, PO.el("h1", { texte: "Élément introuvable" }), PO.el("p", { class: "vide", texte: "Cet élément n'existe plus dans le projet. Relancez /pulse:overview si vous venez de modifier le projet." }), PO.lien("Retour à l'accueil", "accueil"));
        return;
      }
      if (e.type === "us") ficheUs(main, e);
      else ficheGenerale(main, e);
    },
  });
})(window.PulseOverview);
