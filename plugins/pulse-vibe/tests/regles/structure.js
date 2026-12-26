// Place des composants d'interface (scripts/structure.js), contrôlée dans le plan et en fin de tour.
"use strict";

const { sansNiveau } = require("../../scripts/structure");

const regles = () => ["composant-sans-niveau"];
const declenchees = (chemin) => (sansNiveau(chemin) ? regles() : []);
const cas = (nom, declenche, passe) => ({ nom, declenche, passe });

const exemples = {
  "composant-sans-niveau": [
    cas("dossier d'une fonctionnalité", "apps/desktop/src/features/window/left-sidebar.tsx", "apps/desktop/src/features/window/ui/sections/left-sidebar.tsx"),
    cas("dossier ui/ d'une fonctionnalité", "src/features/item/ui/item-card.tsx", "src/features/item/ui/composites/item-card.tsx"),
    cas("components/ et shadcn", "src/components/button.tsx", "src/components/ui/button.tsx"),
    cas("sous-dossier choisi par le projet", "src/components/header.vue", "src/components/layout/header.vue"),
    cas("user-card n'est pas un hook", "src/features/user/user-card.tsx", "src/features/user/use-user.tsx"),
    cas("test à côté du composant", "src/features/user/profile.tsx", "src/features/user/profile.test.tsx"),
    cas("fournisseur de contexte", "src/components/theme.tsx", "src/components/theme-provider.tsx"),
    cas("page de l'application", "src/components/accueil.jsx", "src/app/page.tsx"),
  ],
};

module.exports = { regles, declenchees, exemples };
