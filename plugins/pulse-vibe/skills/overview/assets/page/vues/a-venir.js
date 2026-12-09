// Pulse – les vues dont les faits viennent de l'analyse du code (lot suivant) : présentes au menu,
// grisées avec leur raison, pour que la personne voie d'emblée ce que la visite offrira.
(function (PO) {
  "use strict";

  const A_VENIR = "Cette vue arrive avec une prochaine version de Pulse.";
  const VUES = [
    { id: "classes", titre: "Classes", question: "Comment le code répartit-il les rôles ?", menu: 8 },
    { id: "dependances", titre: "Dépendances et complexité", question: "Quelles parties du code ont le plus de liens, et où les décisions se concentrent-elles ?", menu: 9 },
  ];

  for (const v of VUES) {
    if (PO.vue(v.id)) continue;
    PO.enregistrer(Object.assign({}, v, { disponible: () => A_VENIR, rendre() {} }));
  }
})(window.PulseOverview);
