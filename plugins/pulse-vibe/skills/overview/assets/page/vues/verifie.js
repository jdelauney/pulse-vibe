// Pulse – vue « Ce qui est vérifié » : pour chaque fonctionnalité, ses exemples de parcours (scénarios) rangés en quatre
// états : vérifié par un test (un test le cite), test prévu pas encore écrit, à tester à la main (avec la fiche de test
// quand elle existe), sans niveau. La visite ne lance aucun test : « vérifié » veut dire qu'un test existe et le cite.
(function (PO) {
  "use strict";

  const AUTOMATISES = ["unitaire", "integration", "bout-en-bout"];
  const ETATS = [
    { id: "verifie", nom: "Vérifié par un test", aide: "Un test automatique cite cet exemple." },
    { id: "prevu", nom: "Test prévu, pas encore écrit", aide: "Prévu pour être testé automatiquement ; aucun test ne le cite encore." },
    { id: "main", nom: "À tester à la main", aide: "Vous le vérifiez vous-même dans l'application." },
    { id: "sans", nom: "Sans niveau de test", aide: "La spec ne dit pas comment le vérifier." },
  ];

  /** L'état de vérification d'un scénario. */
  PO.etatVerification = function (s) {
    const niveau = (s.details || {}).niveauTest;
    if (AUTOMATISES.includes(niveau)) return PO.lies(s.id, "test").length ? "verifie" : "prevu";
    if (niveau === "manuel") return "main";
    return "sans";
  };

  function barre(compte, total) {
    return PO.el("div", { class: "barre-verif", role: "img", "aria-label": ETATS.map((e) => compte[e.id] + " " + e.nom.toLowerCase()).join(", ") },
      ETATS.filter((e) => compte[e.id]).map((e) => PO.el("span", { class: "segment-verif etat-" + e.id, style: "flex-grow:" + compte[e.id], title: compte[e.id] + " · " + e.nom })),
      total ? null : PO.el("span", { class: "segment-verif etat-vide" }));
  }

  function legende(compte) {
    return PO.el("ul", { class: "legende-verif" }, ETATS.map((e) => PO.el("li", {}, PO.el("span", { class: "puce-verif etat-" + e.id, "aria-hidden": "true" }), e.nom + " : " + (compte[e.id] || 0))));
  }

  PO.enregistrer({
    id: "verifie",
    titre: "Ce qui est vérifié",
    question: "Comment sait-on que chaque fonctionnalité marche ?",
    menu: 14,
    disponible: () => (PO.parType("scenario").length ? true : "Aucun exemple de parcours écrit : ils viennent des specs (/pulse:spec)."),
    rendre(main) {
      const usListe = PO.usOrdonnees();
      const tous = { verifie: 0, prevu: 0, main: 0, sans: 0 };
      const parUs = usListe.map((us) => {
        const scenarios = PO.lies(us.id, "scenario");
        const compte = { verifie: 0, prevu: 0, main: 0, sans: 0 };
        for (const s of scenarios) compte[PO.etatVerification(s)]++, tous[PO.etatVerification(s)]++;
        return { us, scenarios, compte };
      });
      PO.ajouter(main,
        PO.el("h1", { texte: "Ce qui est vérifié" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: "Chaque fonctionnalité a des exemples de parcours, écrits dans sa spec. « Vérifié » veut dire qu'un test automatique existe et cite l'exemple : la visite ne lance pas les tests. Les exemples à tester à la main se vérifient avec la fiche de test." }),
        barre(tous, Object.values(tous).reduce((a, b) => a + b, 0)), legende(tous));
      for (const { us, scenarios, compte } of parUs) {
        if (!scenarios.length) continue;
        const fiches = PO.lies(us.id, "fiche-test");
        PO.ajouter(main,
          PO.el("h2", { "data-id": us.id }, PO.lien(PO.nomMetier(us), "fiche", us.id)),
          barre(compte, scenarios.length), legende(compte),
          fiches.length ? PO.el("p", { class: "aide" }, "Fiche de test à la main : ", fiches.map((f, i) => [i ? ", " : "", PO.lien(f.titre, "fiche", f.id)])) : null,
          PO.el("ul", { class: "liste-elements" }, scenarios.map((s) => {
            const etat = ETATS.find((e) => e.id === PO.etatVerification(s));
            const tests = PO.lies(s.id, "test");
            return PO.el("li", { "data-id": s.id, tabindex: "0", class: "ligne-verif" },
              PO.el("span", { class: "puce-verif etat-" + etat.id, title: etat.aide, "aria-hidden": "true" }),
              PO.lien(s.titre, "fiche", s.id), " · " + etat.nom, PO.boutonSources(s.id),
              tests.length ? PO.el("p", { class: "aide", texte: "Test : " + [...new Set(tests.map((t) => t.sources[0].chemin))].join(", ") }) : null);
          })));
      }
    },
  });
})(window.PulseOverview);
