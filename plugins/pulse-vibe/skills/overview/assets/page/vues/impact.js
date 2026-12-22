// Pulse – vue « Ce que vos changements touchent » : ce qui a changé (travail pas encore enregistré, sinon dernier
// enregistrement), les écrans et les actions qui en dépendent d'après le code, ce qu'il vaut mieux réessayer à la main, et
// les tests concernés, modifiés aussi ou non. Calcul : meta.impact (scripts/impact.js). Un bilan « inconnu » ou « partiel »
// se dit : l'absence d'une page dans la liste n'est jamais présentée comme une garantie.
(function (PO) {
  "use strict";

  const dateLisible = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const elements = (ids) => ids.map(PO.element).filter(Boolean);
  const ligne = (e, suite) => PO.el("li", { "data-id": e.id, tabindex: "0" }, PO.lien(PO.nomMetier(e), "fiche", e.id), " · " + (PO.TYPES[e.type] || e.type) + (suite || ""), PO.boutonSources(e.id));

  PO.enregistrer({
    id: "impact",
    titre: "Ce que vos changements touchent",
    question: "Après mes derniers changements, qu'est-ce que je dois réessayer ?",
    menu: 18.5,
    disponible: () => {
      const i = PO.donnees.meta.impact;
      if (!i) return "Aucun changement de code repéré, ni en cours, ni dans le dernier enregistrement.";
      return i.bilan === "inconnu" ? "Le code touché par vos changements n'a pas pu être relié au reste de l'application : ce qu'ils touchent n'a pas été calculé." : true;
    },
    rendre(main) {
      const i = PO.donnees.meta.impact;
      const changes = elements(i.changes);
      const reessayer = elements(i.reessayer);
      const atteints = i.atteints.map((a) => ({ e: PO.element(a.id), pas: a.pas })).filter((a) => a.e);
      const inchanges = i.tests.filter((t) => !t.modifie).length;
      PO.ajouter(main,
        PO.el("h1", { texte: this.titre }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: i.origine === "travail"
          ? "D'après vos changements pas encore enregistrés."
          : "Tout est enregistré : voici ce que touche votre dernier enregistrement" + (i.date ? ", le " + dateLisible(i.date) : "") + (i.message ? " (« " + i.message + " »)" : "") + "." }),
        i.bilan === "partiel" ? PO.el("p", { class: "a-revoir", role: "note", texte: "Calcul incomplet, d'autres pages peuvent être touchées. " + (i.raison || "") }) : null,
        PO.el("h2", { texte: "À réessayer vous-même (" + reessayer.length + ")" }),
        reessayer.length
          ? PO.el("ul", { class: "liste-elements" }, reessayer.map((e) => ligne(e, (e.details || {}).adresse ? " · " + e.details.adresse : "")))
          : PO.el("p", { class: "vide", texte: "Aucune autre page repérée dans le code. Réessayez quand même la page que vous venez de changer." }),
        PO.el("h2", { texte: "Ce qui a changé (" + i.fichiers.length + " fichier" + (i.fichiers.length > 1 ? "s" : "") + ")" }),
        changes.length ? PO.el("ul", { class: "liste-elements" }, changes.map((e) => ligne(e))) : null,
        PO.el("ul", { class: "liste-elements liste-fichiers" }, i.fichiers.map((f) => PO.el("li", {}, PO.el("code", { texte: f })))),
        atteints.length ? [
          PO.el("h2", { texte: "Ce qui en dépend (" + atteints.length + ")" }),
          PO.el("p", { class: "aide", texte: "Du plus proche au plus éloigné : « à 1 pas » veut dire que cet élément utilise directement ce qui a changé." }),
          PO.el("ul", { class: "liste-elements" }, atteints.map((a) => ligne(a.e, " · à " + a.pas + " pas")))] : null,
        PO.el("h2", { texte: "Les tests concernés (" + i.tests.length + ")" }),
        i.tests.length
          ? [PO.el("p", { class: "aide", texte: inchanges ? inchanges + " test" + (inchanges > 1 ? "s n'ont" : " n'a") + " pas changé : c'est normal si le comportement attendu est le même." : "Les tests concernés ont changé en même temps que le code." }),
            PO.el("ul", { class: "liste-elements" }, i.tests.map((t) => PO.el("li", {}, PO.el("code", { texte: t.chemin }), " · " + (t.modifie ? "modifié aussi" : "inchangé"))))]
          : PO.el("p", { class: "vide", texte: "Aucun test automatique n'atteint ce code : votre essai à la main est la seule vérification." }),
        PO.el("p", { class: "aide", texte: "Ce calcul suit le code de l'application. Les services extérieurs qui l'appellent (paiement, tâche planifiée) ne s'y voient pas." }));
    },
  });
})(window.PulseOverview);
