// Pulse – vue Classes : comment le code répartit les rôles. Trois bandes, de gauche à droite : les traitements (cas
// d'usage), les contrats qu'ils attendent (ports), puis ce qui les réalise (accès aux informations, branchements aux
// services) ; les objets et les règles du métier à part, et les autres classes. Le code fourni par Pulse est replié.
// Le nom du code, les méthodes et ce que reçoit le constructeur s'affichent à la demande.
(function (PO) {
  "use strict";

  const BANDES = [
    { types: ["cas"], titre: "Traitements", aide: "Ce que l'application fait quand une action est lancée." },
    { types: ["port"], titre: "Contrats", aide: "Ce qu'un traitement attend, sans dire comment c'est fait." },
    { types: ["stockage", "adaptateur"], titre: "Réalisations", aide: "Le code qui remplit un contrat : la base de données, un service extérieur." },
  ];
  const METIER = ["entite", "regles"];
  const TOUS = ["cas", "port", "stockage", "adaptateur", "entite", "regles", "classe"];
  const SORTANTS = { implemente: "Réalise", utilise: "Reçoit", herite: "Hérite de", ecrit: "Écrit dans", lit: "Lit" };
  const ENTRANTS = { implemente: "Réalisé par", utilise: "Reçu par", herite: "Hérité par" };

  const fourni = (e) => Boolean((e.details || {}).fourni);
  const nomDe = (e) => PO.nomMetier(e);
  const classesDe = (types) => PO.donnees.inventaire.filter((e) => types.includes(e.type));

  /** Les phrases des liens d'une classe : ce qu'elle réalise, reçoit, étend ; qui la réalise ou la reçoit. */
  function liens(e) {
    const res = [];
    for (const r of e.relations || []) {
      const cible = PO.element(r.vers);
      if (SORTANTS[r.nature] && cible) res.push([SORTANTS[r.nature], cible]);
    }
    for (const x of PO.donnees.inventaire) {
      for (const r of x.relations || []) if (r.vers === e.id && ENTRANTS[r.nature] && TOUS.includes(x.type)) res.push([ENTRANTS[r.nature], x]);
    }
    return res;
  }

  function carte(e) {
    const d = e.details || {};
    const code = [
      d.methodes ? PO.el("p", {}, "Méthodes : ", PO.el("code", { texte: d.methodes.join(" · ") })) : null,
      d.constructeur ? PO.el("p", {}, "Reçoit à sa création : ", PO.el("code", { texte: d.constructeur.join(", ") })) : null,
      d.fonctions ? PO.el("p", {}, "Fonctions : ", PO.el("code", { texte: d.fonctions.join(" · ") })) : null,
    ].filter(Boolean);
    const nom = d.classe || d.interface;
    return PO.el("li", { class: "carte-vue carte-classe niveau-" + e.niveau, "data-id": e.id, tabindex: "0" },
      PO.el("div", { class: "titre-carte" }, PO.lien(nomDe(e), "fiche", e.id, "carte-vue-titre"), PO.boutonSources(e.id)),
      PO.el("p", { class: "type-classe", texte: PO.TYPES[e.type] || e.type }),
      liens(e).length ? PO.el("ul", { class: "liens-classe" }, liens(e).map(([verbe, x]) => PO.el("li", {}, verbe + " ", PO.lien("« " + nomDe(x) + " »", "fiche", x.id), " (" + (PO.TYPES[x.type] || x.type).toLowerCase() + ")"))) : null,
      nom || code.length ? PO.el("details", { class: "code-classe" }, PO.el("summary", { texte: "Voir le code" }), nom ? PO.el("p", {}, "Nom dans le code : ", PO.el("code", { texte: nom })) : null, nomDe(e) !== e.titre ? PO.el("p", { class: "doux", texte: "Nom du métier rédigé par Pulse." }) : null, code) : null);
  }

  function lecture(listes) {
    return PO.el("ul", {}, listes.filter((l) => l.elements.length).map((l) => PO.el("li", {},
      PO.el("strong", { texte: l.titre }), " : ",
      l.elements.map((e) => nomDe(e) + (liens(e).length ? " (" + liens(e).map(([v, x]) => v.toLowerCase() + " " + nomDe(x)).join(" ; ") + ")" : "")).join(", ") + ".")));
  }

  PO.enregistrer({
    id: "classes",
    titre: "Classes",
    question: "Comment le code répartit-il les rôles ?",
    menu: 11,
    disponible: () => (classesDe(TOUS).length ? true : "Aucune classe repérée dans le code lu : cette vue s'appuie sur le module de votre pile, qui lit le code de l'application."),
    rendre(main) {
      PO.ajouter(main, PO.el("h1", { texte: "Les rôles dans le code" }), PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: "Le code range chaque rôle dans sa propre classe : un traitement attend un contrat, et une réalisation remplit ce contrat. On peut ainsi changer de base de données ou de service sans toucher aux traitements. Entrée ouvre la fiche ; touche i : d'où vient l'information." }));
      const propres = (types) => classesDe(types).filter((e) => !fourni(e)).sort((a, b) => nomDe(a).localeCompare(nomDe(b)));
      const listes = BANDES.map((b) => ({ titre: b.titre, aide: b.aide, elements: propres(b.types) }));
      if (listes.some((l) => l.elements.length)) {
        PO.ajouter(main, PO.el("div", { class: "bandes-classes" }, listes.map((l) => PO.el("section", { class: "bande-classes", "aria-labelledby": "bande-" + l.titre },
          PO.el("h2", { id: "bande-" + l.titre, texte: l.titre }), PO.el("p", { class: "aide", texte: l.aide }),
          l.elements.length ? PO.el("ul", { class: "liste-classes" }, l.elements.map(carte)) : PO.el("p", { class: "vide", texte: "Aucune pour l'instant." })))));
      }
      const metier = { titre: "Objets et règles du métier", elements: propres(METIER) };
      const autres = { titre: "Autres classes", elements: propres(["classe"]) };
      for (const l of [metier, autres]) if (l.elements.length) PO.ajouter(main, PO.el("h2", { texte: l.titre }), PO.el("ul", { class: "grille-vues" }, l.elements.map(carte)));
      PO.ajouter(main, PO.lecture("Les rôles dans le code", lecture([...listes, metier, autres])));
      const deja = classesDe(TOUS).filter(fourni);
      if (deja.length) {
        PO.ajouter(main, PO.el("details", { class: "replie" },
          PO.el("summary", { texte: "Code fourni par Pulse (" + deja.length + ")" }),
          PO.el("p", { class: "aide", texte: "Ces classes viennent du squelette ou des recettes de Pulse : elles servent à toutes les applications, pas seulement à la vôtre." }),
          PO.el("ul", { class: "grille-vues" }, deja.map(carte))));
      }
    },
  });
})(window.PulseOverview);
