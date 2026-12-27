### 1. La variable `FORMULAIRE_SECRET`

Faire les trois ajouts de la section « Variables d'environnement » : `src/config/env.ts`, `.env.example`, et `FORMULAIRE_SECRET: "x".repeat(32),` dans `VARIABLES_VALIDES` de `tests/helpers/env-de-test.ts`. Générer la valeur dans `.env` : `pulse-aidd secrets generer FORMULAIRE_SECRET`. Lancer `npm test`.

