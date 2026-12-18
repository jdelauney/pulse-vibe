// Pulse – vue Base de données : les informations enregistrées et leurs liens. Les tables viennent du module de visite
// du pack de pile (instantané de la base) ; sans elles, la vue montre les informations du glossaire, décrites dans les
// documents. Le schéma est un diagramme entité-relation dessiné par Mermaid (PO.schema). Tables techniques (connexion,
// sessions) repliées ; au-delà de 25 tables, un schéma par domaine.
(function (PO) {
  "use strict";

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

  /** Un mot sûr pour Mermaid (lettres sans accents, chiffres, tirets bas) : types et noms de colonnes. */
  const mot = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "x";

  /** Le schéma des tables en diagramme entité-relation (Mermaid) : colonnes en mots, liens avec leur multiplicité. */
  function dessiner(tables, titre) {
    const ids = new Map(tables.map((t, i) => [t.id, "t" + i]));
    const lignes = ["erDiagram"];
    for (const t of tables) {
      const cols = visibles(t);
      lignes.push("  " + ids.get(t.id) + '["' + PO.texteMermaid(nomDe(t)) + '"] {');
      for (const c of cols.slice(0, COLONNES_MAX)) {
        const note = [c.choix ? c.choix.join(", ") : "", c.obligatoire ? "" : "facultatif"].filter(Boolean).join(" · ");
        lignes.push("    " + mot(c.choix ? "choix" : c.type) + " " + mot(c.nom) + (note ? ' "' + PO.texteMermaid(note) + '"' : ""));
      }
      if (cols.length > COLONNES_MAX) lignes.push("    et " + mot((cols.length - COLONNES_MAX) + "_autres"));
      lignes.push("  }");
    }
    // Le parent (table visée) à gauche : « un » de son côté, « un » ou « plusieurs » du côté de la table qui le cite.
    for (const t of tables) {
      for (const l of (t.details || {}).liensTables || []) {
        if (!ids.has(l.vers) || l.vers === t.id) continue;
        const gauche = l.obligatoire ? "||" : "|o";
        const droite = l.multiplicite === "un-vers-un" ? "o|" : "o{";
        lignes.push("  " + ids.get(l.vers) + " " + gauche + "--" + droite + " " + ids.get(t.id) + ' : "' + (l.multiplicite === "un-vers-un" ? "un seul" : "plusieurs") + '"');
      }
    }
    return PO.schema(lignes.join("\n"), titre, (svg) => relier(svg, tables, ids));
  }

  /** Rend chaque table du dessin cliquable : Entrée ou clic ouvre sa fiche, touche i ses sources ; le survol dit ses liens. */
  function relier(svg, tables, ids) {
    if (!svg) return;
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
      const titre = document.createElementNS("http://www.w3.org/2000/svg", "title");
      titre.textContent = [nomDe(t), ...phrases(t)].join("\n");
      g.prepend(titre);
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
      t.niveau === "a-confirmer" ? " À confirmer : " + t.raison : "",
      phrases(t).length ? PO.el("ul", {}, phrases(t).map((x) => PO.el("li", { texte: x }))) : null)));
  }

  function rendreTables(main, tables) {
    const metier = tables.filter((t) => !(t.details || {}).technique);
    const techniques = tables.filter((t) => (t.details || {}).technique);
    PO.ajouter(main, PO.el("p", { class: "aide", texte: "Chaque cadre est une table : une liste d'informations du même genre, une ligne par élément. Un trait relie deux tables quand l'une renvoie à l'autre ; ses bouts disent combien : une barre, un seul ; trois branches, plusieurs ; un rond, ce n'est pas obligatoire. Entrée ou clic ouvre la fiche d'une table ; touche i : d'où vient l'information." }));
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
