// Pulse – vue « Services et réglages » : les services extérieurs dont l'application dépend (bibliothèques de
// package.json) et les réglages qu'elle lit (noms des variables d'environnement relevés par le pack ; jamais une valeur).
// Un réglage est rangé sous son service (details.service : identifiant d'un service, « base » pour le service de base
// de données présent, « connexion » pour la connexion des personnes) ; les autres à part.
(function (PO) {
  "use strict";

  const CONNEXION = { id: "connexion", titre: "Connexion des personnes", details: { role: "comptes, mots de passe et sessions" } };

  /** Le service d'un réglage, ou null. */
  function serviceDe(r, services) {
    const s = (r.details || {}).service;
    if (!s) return null;
    if (s === "connexion") return CONNEXION;
    if (s === "base") return services.find((x) => /base de données/.test((x.details || {}).role || "")) || null;
    return services.find((x) => x.id === "service:" + s) || null;
  }

  function ligneReglage(r) {
    const d = r.details || {};
    const marques = [d.secret ? "secret" : null, d.public ? "visible par le navigateur" : null, d.facultatif ? "facultatif" : null].filter(Boolean);
    return PO.el("li", { "data-id": r.id, tabindex: "0" },
      PO.el("code", { texte: r.titre }), marques.length ? " · " + marques.join(" · ") : "", PO.boutonSources(r.id));
  }

  PO.enregistrer({
    id: "services",
    titre: "Services et réglages",
    question: "De quoi l'application dépend-elle pour fonctionner ?",
    menu: 14,
    disponible: () => (PO.parType("service").length || PO.parType("reglage").length ? true : "Aucun service extérieur ni réglage relevés dans le projet."),
    rendre(main) {
      const services = PO.parType("service");
      const reglages = PO.parType("reglage");
      const groupes = new Map();
      const seuls = [];
      for (const r of reglages) {
        const s = serviceDe(r, services);
        if (!s) seuls.push(r);
        else {
          if (!groupes.has(s.id)) groupes.set(s.id, { service: s, reglages: [] });
          groupes.get(s.id).reglages.push(r);
        }
      }
      for (const s of services) if (!groupes.has(s.id)) groupes.set(s.id, { service: s, reglages: [] });
      PO.ajouter(main,
        PO.el("h1", { texte: "Services et réglages" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: "Un service extérieur est un fournisseur dont l'application a besoin (base de données, envoi d'e-mails…). Un réglage est une valeur donnée à l'application au démarrage, par son nom : la visite montre les noms, jamais les valeurs. Un réglage « secret » (mot de passe, clé) reste hors du code et de la conversation : il se gère avec /pulse:secrets." }),
        PO.el("ul", { class: "grille-vues" }, [...groupes.values()].map(({ service: s, reglages: rs }) => PO.el("li", { class: "carte-vue", "data-id": PO.element(s.id) ? s.id : null, tabindex: "0" },
          PO.el("div", { class: "titre-carte" }, PO.element(s.id) ? PO.lien(s.titre, "fiche", s.id, "carte-vue-titre") : PO.el("span", { class: "carte-vue-titre", texte: s.titre }), PO.element(s.id) ? PO.boutonSources(s.id) : null),
          PO.el("p", { texte: (s.details || {}).role || "" }),
          rs.length ? PO.el("ul", { class: "liste-reglages" }, rs.map(ligneReglage)) : PO.el("p", { class: "aide", texte: "Aucun réglage relevé pour ce service." })))),
        seuls.length ? [PO.el("h2", { texte: "Autres réglages" }), PO.el("ul", { class: "liste-elements liste-reglages" }, seuls.map(ligneReglage))] : null);
    },
  });
})(window.PulseOverview);
