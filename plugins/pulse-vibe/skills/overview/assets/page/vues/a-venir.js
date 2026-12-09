// Pulse – les vues dont les faits viennent du code ou d'une rédaction par Claude (lots suivants) : présentes au menu,
// grisées avec leur raison, pour que la personne voie d'emblée ce que la visite offrira.
(function (PO) {
  "use strict";

  const A_VENIR = "Cette vue arrive avec une prochaine version de Pulse.";
  const VUES = [
    { id: "carte", titre: "Carte de l'application", question: "Quelles parties travaillent ensemble ?", menu: 1 },
    { id: "cycle", titre: "Cycle de vie", question: "Quels états une information peut-elle prendre, et qu'est-ce qui les fait changer ?", menu: 4 },
    { id: "sequence", titre: "Séquence", question: "Qui communique avec qui, et dans quel ordre ?", menu: 5 },
    { id: "trajet", titre: "Trajet des données", question: "Où passe une information, où est-elle gardée, à qui est-elle transmise ?", menu: 6 },
    { id: "classes", titre: "Classes", question: "Comment le code répartit-il les rôles ?", menu: 8 },
    { id: "dependances", titre: "Dépendances et complexité", question: "Quelles parties du code ont le plus de liens, et où les décisions se concentrent-elles ?", menu: 9 },
  ];

  for (const v of VUES) {
    if (PO.vue(v.id)) continue;
    PO.enregistrer(Object.assign({}, v, { disponible: () => A_VENIR, rendre() {} }));
  }
})(window.PulseOverview);
