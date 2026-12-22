// Pulse – vue Base de données : les informations enregistrées et leurs liens. Les tables viennent du module de visite
// du pack de pile (instantané de la base) ou du lecteur commun (SQL, Prisma, Django, SQLAlchemy, Drizzle…) ; sans elles, la vue montre les informations du glossaire, décrites dans les
// documents. Le schéma est un diagramme entité-relation dessiné par Mermaid (PO.schema) : toutes les tables, techniques
// (connexion, sessions) comprises et en pointillés, pour que chaque lien ait ses deux bouts ; clés (PK identifiant, FK
// renvoi, UK unique) et index notés sur leurs colonnes. Au-delà de 25 tables, un schéma par domaine.
(function (PO) {
  "use strict";

  const COLONNES_MAX = 8;
  const PAR_SCHEMA = 25;

  const nomDe = (t) => {
    const objet = (t.liens || []).map(PO.element).find((x) => x && x.type === "objet");
    return objet ? objet.titre : t.titre;
  };
  const visibles = (t) => ((t.details || {}).colonnes || []).filter((c) => !c.technique);
  /** Les colonnes dessinées : l'identifiant d'abord, puis celles qui parlent de la table (dates techniques à part). */
  const dessinees = (t) => ((t.details || {}).colonnes || []).filter((c) => c.cle || !c.technique).sort((a, b) => (b.cle ? 1 : 0) - (a.cle ? 1 : 0));
  const index = (t) => (t.details || {}).index || [];
  /** Une phrase par index : les colonnes, et ce qu'il garantit. */
  const phraseIndex = (i) => (i.unique ? "Jamais deux fois la même valeur pour " : "Recherche rapide par ") + i.colonnes.join(" + ") + ".";
  const typeColonne = (c) => (c.choix ? "choix : " + c.choix.join(", ") : c.type) + (c.obligatoire ? "" : ", facultatif");
  const domaine = (t) => {
    if ((t.details || {}).technique) return "connexion";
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

  /** Un mot sûr pour Mermaid (lettres sans accents, chiffres, tirets bas) : types et noms de colonnes. */
  const mot = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "x";

  /** Le schéma des tables en diagramme entité-relation (Mermaid) : colonnes en mots, liens avec leur multiplicité. */
  function dessiner(tables, titre) {
    const ids = new Map(tables.map((t, i) => [t.id, "t" + i]));
    const lignes = ["erDiagram"];
    for (const t of tables) {
      const cols = dessinees(t);
      const renvois = new Set(((t.details || {}).liensTables || []).flatMap((l) => l.colonnes || []));
      lignes.push("  " + ids.get(t.id) + '["' + PO.texteMermaid(nomDe(t)) + '"] {');
      for (const c of cols.slice(0, COLONNES_MAX)) {
        const cles = [c.cle ? "PK" : "", c.vers || renvois.has(c.nom) ? "FK" : "", c.unique ? "UK" : ""].filter(Boolean).join(", ");
        const idx = index(t).filter((i) => i.colonnes.includes(c.nom) && !(i.unique && i.colonnes.length === 1));
        const note = [c.choix ? c.choix.join(", ") : "", c.obligatoire || c.cle ? "" : "facultatif",
          ...idx.map((i) => (i.unique ? "unique avec " : "index") + (i.colonnes.length > 1 ? (i.unique ? "" : " avec ") + i.colonnes.filter((x) => x !== c.nom).join(" + ") : ""))].filter(Boolean).join(" · ");
        lignes.push("    " + mot(c.choix ? "choix" : c.type) + " " + mot(c.nom) + (cles ? " " + cles : "") + (note ? ' "' + PO.texteMermaid(note) + '"' : ""));
      }
      if (cols.length > COLONNES_MAX) lignes.push('    et autres "' + (cols.length - COLONNES_MAX) + ' colonnes de plus, dans sa fiche"');
      lignes.push("  }");
    }
    // Le parent (table visée) à gauche : « un » de son côté, « un » ou « plusieurs » du côté de la table qui le cite.
    // Les paires gardent l'ordre des traits dessinés, pour le survol (relier).
    const paires = [];
    for (const t of tables) {
      for (const l of (t.details || {}).liensTables || []) {
        if (!ids.has(l.vers) || l.vers === t.id) continue;
        const gauche = l.obligatoire ? "||" : "|o";
        const droite = l.multiplicite === "un-vers-un" ? "o|" : "o{";
        paires.push([l.vers, t.id]);
        lignes.push("  " + ids.get(l.vers) + " " + gauche + "--" + droite + " " + ids.get(t.id) + ' : "' + (l.multiplicite === "un-vers-un" ? "un seul" : "plusieurs") + '"');
      }
    }
    return PO.schema(lignes.join("\n"), titre, (svg) => relier(svg, tables, ids, paires));
  }

  /** Rend chaque table du dessin cliquable : Entrée ou clic ouvre sa fiche, touche i ses sources ; le survol dit ses liens. */
  function relier(svg, tables, ids, paires) {
    if (!svg) return;
    // Survol (ou focus) d'une table : elle, ses traits et les tables reliées restent pleins ; le reste s'atténue.
    const traits = [...svg.querySelectorAll(".relationshipLine")];
    const groupes = new Map();
    const eclairer = (id) => {
      const voisins = new Set([id]);
      paires.forEach(([a, b]) => (a === id || b === id) && (voisins.add(a), voisins.add(b)));
      for (const [tid, g] of groupes) g.classList.toggle("attenue", Boolean(id) && !voisins.has(tid));
      traits.forEach((p, i) => p.classList.toggle("attenue", Boolean(id) && !(paires[i] && (paires[i][0] === id || paires[i][1] === id))));
    };
    for (const t of tables) {
      // Mermaid nomme chaque table « <schéma>-entity-<nom>-<n> ».
      const motif = new RegExp("(^|-)entity-" + ids.get(t.id) + "-\\d+$");
      const g = [...svg.querySelectorAll("g[id]")].find((x) => motif.test(x.id));
      if (!g) continue;
      const ouvrir = () => (location.hash = PO.adresse("fiche", t.id));
      g.setAttribute("data-id", t.id);
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", "Table " + nomDe(t) + (t.niveau === "a-confirmer" ? " (à confirmer)" : ""));
      g.classList.add("noeud-table", "niveau-" + t.niveau);
      if ((t.details || {}).technique) g.classList.add("table-technique");
      const titre = document.createElementNS("http://www.w3.org/2000/svg", "title");
      titre.textContent = [nomDe(t), ...phrases(t)].join("\n");
      g.prepend(titre);
      groupes.set(t.id, g);
      g.addEventListener("mouseenter", () => eclairer(t.id));
      g.addEventListener("mouseleave", () => eclairer(null));
      g.addEventListener("focus", () => eclairer(t.id));
      g.addEventListener("blur", () => eclairer(null));
      g.addEventListener("click", ouvrir);
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          ouvrir();
        }
      });
    }
  }

  function lectureTexte(tables) {
    return PO.el("ul", {}, tables.map((t) => PO.el("li", {},
      PO.el("strong", { texte: nomDe(t) }), " : " + (visibles(t).map((c) => c.nom + " (" + typeColonne(c) + ")").join(", ") || "aucune colonne relevée") + ".",
      (t.details || {}).technique ? " Table technique, posée par la connexion." : "",
      t.niveau === "a-confirmer" ? " À confirmer : " + t.raison : "",
      phrases(t).length || index(t).length ? PO.el("ul", {}, [...phrases(t), ...index(t).map(phraseIndex)].map((x) => PO.el("li", { texte: x }))) : null)));
  }

  function rendreTables(main, tables) {
    // Les tables de l'application d'abord, les tables techniques (en pointillés) ensuite.
    const metier = [...tables.filter((t) => !(t.details || {}).technique), ...tables.filter((t) => (t.details || {}).technique)];
    PO.ajouter(main, PO.el("p", { class: "aide", texte: "Chaque cadre est une table : une liste d'informations du même genre, une ligne par élément. Un trait relie deux tables quand l'une renvoie à l'autre ; ses bouts disent combien : une barre, un seul ; trois branches, plusieurs ; un rond, ce n'est pas obligatoire. Dans une table, PK marque l'identifiant de chaque ligne, FK la colonne qui renvoie à une autre table, UK une valeur qui ne revient jamais deux fois ; « index » : une recherche rapide sur cette colonne. En pointillés : les tables techniques de la connexion. Entrée ou clic ouvre la fiche d'une table ; touche i : d'où vient l'information." }));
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
  }

  PO.enregistrer({
    id: "donnees",
    titre: "Base de données",
    question: "Comment les informations enregistrées sont-elles reliées ?",
    menu: 9,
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
