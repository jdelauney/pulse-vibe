// Pulse – accueil de la visite : l'application, ses trois questions, les vues, les compteurs et la visite guidée.
(function (PO) {
  "use strict";

  const QUESTIONS = [
    { texte: "Qu'est-ce qu'on peut y faire ?", vue: "arborescence" },
    { texte: "Comment ça se passe ?", vue: "processus" },
    { texte: "Quelles informations sont reliées ?", vue: "donnees" },
  ];

  const SORTES_CHANGEES = ["us", "scenario", "ecran", "action", "table", "cas", "regles", "test", "fiche-test", "objet", "service", "reglage", "decision", "piege"];
  const dateLisible = (iso) => {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  };

  /** « Depuis votre dernière visite » : nouveaux, modifiés, retirés (meta.changements). */
  function blocChangements() {
    const c = PO.donnees.meta.changements;
    if (!c) return [PO.el("h2", { texte: "Depuis votre dernière visite" }), PO.el("p", { class: "vide", texte: "Première visite : rien à comparer pour l'instant. La prochaine fois, cette partie dira ce qui a changé." })];
    const garder = (l) => l.filter((e) => SORTES_CHANGEES.includes(e.type));
    const nouveaux = garder(c.nouveaux || []);
    const modifies = garder(c.modifies || []);
    const retires = garder(c.retires || []);
    const titre = "Depuis votre dernière visite" + (c.date ? " (le " + dateLisible(c.date) + ")" : "");
    if (!nouveaux.length && !modifies.length && !retires.length) return [PO.el("h2", { texte: titre }), PO.el("p", { class: "vide", texte: "Rien n'a changé dans les fonctionnalités, les écrans, les actions ni les informations." })];
    const parSorte = (l) => {
      const n = {};
      for (const e of l) n[e.type] = (n[e.type] || 0) + 1;
      return Object.entries(n).map(([t, k]) => k + " " + (PO.TYPES[t] || t).toLowerCase()).join(", ");
    };
    const liste = (l, classe) => PO.el("ul", { class: "liste-elements" }, l.slice(0, 10).map((e) => PO.el("li", { class: classe },
      PO.element(e.id) ? PO.lien(e.titre || e.id, "fiche", e.id) : PO.el("span", { texte: e.titre || e.id }), " · " + (PO.TYPES[e.type] || e.type))),
      l.length > 10 ? PO.el("li", { class: "aide", texte: "et " + (l.length - 10) + " de plus" }) : null);
    return [PO.el("h2", { texte: titre }),
      nouveaux.length ? [PO.el("h3", { texte: "Nouveau : " + parSorte(nouveaux) }), liste(nouveaux, "change-nouveau")] : null,
      modifies.length ? [PO.el("h3", { texte: "Modifié : " + parSorte(modifies) }), liste(modifies, "change-modifie")] : null,
      retires.length ? [PO.el("h3", { texte: "Retiré : " + parSorte(retires) }), liste(retires, "change-retire")] : null];
  }

  /** La mise en ligne : adresse du site, hébergement, contrôles automatiques, dernier enregistrement. */
  function blocMiseEnLigne() {
    const m = PO.donnees.meta.miseEnLigne;
    if (!m) return null;
    const lignes = [
      ["Site en ligne", m.site ? PO.el("a", { href: m.site, target: "_blank", rel: "noopener", texte: m.site }) : "pas encore (la mise en ligne se fait avec /pulse:deploy)"],
      m.hebergement ? ["Hébergement", m.hebergement] : null,
      ["Contrôles automatiques", (m.controles || []).length ? "en place (" + m.controles.join(", ") + ") ; leur dernier résultat se lit avec /pulse:status" : "pas encore en place"],
      m.dernier ? ["Dernier enregistrement", dateLisible(m.dernier)] : null,
    ].filter(Boolean);
    return [PO.el("h2", { texte: "Mise en ligne" }), PO.el("dl", { class: "faits" }, lignes.map((l) => [PO.el("dt", { texte: l[0] }), PO.el("dd", {}, l[1])]))];
  }

  PO.enregistrer({
    id: "accueil",
    titre: "Accueil",
    rendre(main) {
      const app = PO.element("application:application");
      const d = (app && app.details) || {};
      const compte = { decrit: 0, repere: 0, "a-confirmer": 0 };
      for (const e of PO.donnees.inventaire) compte[e.niveau] = (compte[e.niveau] || 0) + 1;
      const ecarts = PO.ecarts ? PO.ecarts().total : 0;
      const vues = PO.vues.filter((v) => v.menu && v.id !== "ecarts").sort((a, b) => a.menu - b.menu);
      PO.ajouter(main,
        PO.el("h1", { "data-id": app ? app.id : null, texte: PO.titreApplication() }),
        d.resume || d.vision ? PO.el("p", { class: "resume", texte: d.resume || d.vision }) : PO.el("p", { class: "vide", texte: "L'idée n'est pas encore décrite : lancez /pulse:brainstorm pour la raconter." }),
        PO.el("ul", { class: "questions" }, QUESTIONS.map((q) => PO.el("li", {}, PO.lien(q.texte, q.vue, null, "question-lien")))),
        PO.el("div", { class: "actions-accueil" },
          PO.parType("us").length ? PO.lien("Commencer la visite guidée", "visite", null, "bouton bouton-principal") : null,
          PO.lien(ecarts > 1 ? "Voir les " + ecarts + " écarts" : ecarts ? "Voir l'écart" : "Aucun écart repéré", "ecarts", null, "bouton")),
        blocChangements(),
        blocMiseEnLigne(),
        PO.el("h2", { texte: "Ce que dit cette visite" }),
        PO.el("ul", { class: "compteurs" },
          PO.el("li", {}, PO.pastille("decrit"), " " + compte.decrit + " faits tirés des documents du projet"),
          PO.el("li", {}, PO.pastille("repere"), " " + compte.repere + " faits retrouvés dans le code"),
          PO.el("li", {}, PO.pastille("a-confirmer"), " " + compte["a-confirmer"] + " faits à confirmer")),
        PO.el("h2", { texte: "Les vues" }),
        PO.el("ul", { class: "grille-vues" }, vues.map((v) => {
          const dispo = v.disponible ? v.disponible(PO) : true;
          return PO.el("li", { class: "carte-vue" + (dispo === true ? "" : " indisponible") },
            PO.lien(v.titre, v.id, null, "carte-vue-titre"),
            PO.el("p", { texte: v.question }),
            dispo === true ? null : PO.el("p", { class: "raison", texte: dispo }));
        })),
      );
    },
  });
})(window.PulseOverview);
