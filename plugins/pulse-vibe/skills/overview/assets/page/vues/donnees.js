// Pulse – vue Base de données : les informations enregistrées et leurs liens. Les tables viennent du module de visite
// du pack de pile (instantané de la base) ; sans elles, la vue montre les informations du glossaire, décrites dans les
// documents. Tables techniques (connexion, sessions) repliées ; au-delà de 25 tables, un schéma par domaine.
(function (PO) {
  "use strict";

  const LARGEUR = 230;
  const COLONNES_MAX = 6;
  const PAR_SCHEMA = 25;

  const nomDe = (t) => {
    const objet = (t.liens || []).map(PO.element).find((x) => x && x.type === "objet");
    return objet ? objet.titre : t.titre;
  };
  const visibles = (t) => ((t.details || {}).colonnes || []).filter((c) => !c.technique);
  const typeColonne = (c) => (c.choix ? "choix : " + c.choix.join(", ") : c.type) + (c.obligatoire ? "" : ", facultatif");
  const domaine = (t) => {
    const s = (t.sources || []).find((x) => /^src\/db\/[^/]+\//.test(x.chemin));
    return s ? s.chemin.split("/")[2] : "autres";
  };

  /** Les phrases des liens d'une table vers les autres. */
  function phrases(t) {
    return ((t.details || {}).liensTables || []).map((l) => phrase(t, l));
  }

  /** La phrase d'un lien de la table t vers une autre, multiplicité en mots (lecture en texte et survol du trait). */
  function phrase(t, l) {
    {
      const cible = PO.element(l.vers);
      const a = "« " + nomDe(t) + " »";
      const b = "« " + (cible ? nomDe(cible) : l.vers.slice(6)) + " »";
      const texte = l.multiplicite === "un-vers-un"
        ? "Chaque ligne de " + a + " correspond à une seule ligne de " + b + ", et inversement."
        : "Chaque ligne de " + a + " renvoie à une seule ligne de " + b + " ; une ligne de " + b + " peut en avoir plusieurs dans " + a + ".";
      return texte + (l.obligatoire ? "" : " Ce lien est facultatif.") + (l.suppression === "cascade" ? " Supprimer la ligne de " + b + " supprime aussi les siennes." : "");
    }
  }

  function dessiner(tables, titre) {
    const { disposer, couper } = window.PulseDisposition;
    const ids = new Set(tables.map((t) => t.id));
    const contenu = new Map(tables.map((t) => {
      const cols = visibles(t);
      const lignes = cols.slice(0, COLONNES_MAX).map((c) => couper(c.nom + " · " + typeColonne(c), 34, 1)[0]);
      if (cols.length > COLONNES_MAX) lignes.push("et " + (cols.length - COLONNES_MAX) + " autres");
      return [t.id, { titre: couper(nomDe(t), 26, 1)[0], lignes }];
    }));
    // Du parent (table visée) vers l'enfant (table qui la cite) : les tables de base en haut.
    const liens = [];
    for (const t of tables) for (const l of (t.details || {}).liensTables || []) if (ids.has(l.vers) && l.vers !== t.id) liens.push({ de: l.vers, vers: t.id, un: l.multiplicite === "un-vers-un", texte: phrase(t, l) });
    const dispo = disposer(tables.map((t) => ({ id: t.id, largeur: LARGEUR, hauteur: 40 + contenu.get(t.id).lignes.length * 18 })), liens, { ecartX: 32, ecartY: 56 });
    const svg = PO.svg("svg", { class: "diagramme", width: dispo.largeur, height: dispo.hauteur, viewBox: "0 0 " + dispo.largeur + " " + dispo.hauteur, role: "group", "aria-label": "Schéma : " + titre },
      dispo.traces.map((tr) => {
        const lien = liens.find((l) => l.de === tr.de && l.vers === tr.vers);
        const fin = tr.points[tr.points.length - 1];
        return PO.svg("g", { class: "lien-table" },
          lien ? PO.svg("title", { texte: lien.texte }) : null,
          PO.svg("polyline", { class: "trait", points: tr.points.map((p) => p.join(",")).join(" ") }),
          PO.svg("text", { class: "multiplicite", x: fin[0] + 6, y: fin[1] - 6, texte: lien && lien.un ? "1" : "plusieurs" }));
      }),
      tables.map((t) => {
        const p = dispo.positions[t.id];
        const c = contenu.get(t.id);
        return PO.svg("g", { class: "noeud noeud-table niveau-" + t.niveau, tabindex: "0", role: "button", "data-id": t.id, "aria-label": "Table " + nomDe(t) + (t.niveau === "a-confirmer" ? " (à confirmer)" : ""), transform: "translate(" + p.x + "," + p.y + ")",
          onclick: () => (location.hash = PO.adresse("fiche", t.id)),
          onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); location.hash = PO.adresse("fiche", t.id); } } },
          PO.svg("rect", { width: p.largeur, height: p.hauteur, rx: 8 }),
          PO.svg("text", { class: "titre-table", x: 12, y: 24, texte: c.titre }),
          c.lignes.map((l, i) => PO.svg("text", { class: "colonne", x: 12, y: 46 + i * 18, texte: l })));
      }));
    return PO.el("div", { class: "cadre-diagramme" }, svg);
  }

  function lectureTexte(tables) {
    return PO.el("ul", {}, tables.map((t) => PO.el("li", {},
      PO.el("strong", { texte: nomDe(t) }), " : " + (visibles(t).map((c) => c.nom + " (" + typeColonne(c) + ")").join(", ") || "aucune colonne relevée") + ".",
      t.niveau === "a-confirmer" ? " À confirmer : " + t.raison : "",
      phrases(t).length ? PO.el("ul", {}, phrases(t).map((x) => PO.el("li", { texte: x }))) : null)));
  }

  function rendreTables(main, tables) {
    const metier = tables.filter((t) => !(t.details || {}).technique);
    const techniques = tables.filter((t) => (t.details || {}).technique);
    PO.ajouter(main, PO.el("p", { class: "aide", texte: "Chaque cadre est une table : une liste d'informations du même genre, une ligne par élément. Un trait relie deux tables quand l'une renvoie à l'autre. Entrée ouvre sa fiche ; touche i : d'où vient l'information." }));
    const groupes = new Map();
    for (const t of metier) {
      const g = metier.length > PAR_SCHEMA ? domaine(t) : "";
      if (!groupes.has(g)) groupes.set(g, []);
      groupes.get(g).push(t);
    }
    for (const [g, liste] of groupes) {
      if (g) PO.ajouter(main, PO.el("h2", { texte: "Domaine « " + g + " »" }));
      PO.ajouter(main, dessiner(liste, g || "les informations enregistrées"), PO.lecture(g ? "Domaine " + g : "Les informations enregistrées", lectureTexte(liste)));
    }
    const aConfirmer = metier.filter((t) => t.niveau === "a-confirmer");
    if (aConfirmer.length) PO.ajouter(main, PO.el("p", { class: "raison", texte: aConfirmer[0].raison }));
    if (techniques.length) {
      PO.ajouter(main, PO.el("details", { class: "replie" },
        PO.el("summary", { texte: "Tables techniques (" + techniques.length + ") : connexion, sessions" }),
        PO.el("ul", { class: "liste-elements" }, techniques.map((t) => PO.el("li", { "data-id": t.id, tabindex: "0" }, PO.lien(t.titre, "fiche", t.id), PO.boutonSources(t.id))))));
    }
  }

  PO.enregistrer({
    id: "donnees",
    titre: "Base de données",
    question: "Comment les informations enregistrées sont-elles reliées ?",
    menu: 7,
    disponible: () => (PO.parType("objet").length || PO.parType("table").length ? true : "Aucun schéma de données repéré dans les fichiers lus, et aucune information décrite dans le glossaire."),
    rendre(main) {
      PO.ajouter(main, PO.el("h1", { texte: "Les informations" }), PO.el("p", { class: "question", texte: this.question }));
      const tables = PO.parType("table");
      if (tables.length) {
        rendreTables(main, tables);
        return;
      }
      PO.ajouter(main, PO.el("p", { class: "vide", texte: "Aucun schéma de données repéré dans les fichiers lus. Voici les informations décrites dans le glossaire du projet." }));
      PO.ajouter(main, PO.el("ul", { class: "grille-vues" }, PO.parType("objet").map((o) => PO.el("li", { class: "carte-vue", "data-id": o.id, tabindex: "0" },
        PO.el("div", { class: "titre-carte" }, PO.lien(o.titre, "fiche", o.id, "carte-vue-titre"), PO.boutonSources(o.id)),
        (o.details || {}).definition ? PO.el("p", { texte: o.details.definition }) : null,
        PO.pastille(o.niveau, o.raison)))));
    },
  });
})(window.PulseOverview);
