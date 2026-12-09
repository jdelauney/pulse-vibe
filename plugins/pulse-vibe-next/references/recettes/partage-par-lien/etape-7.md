### 7. Vérifier

1. `npm run check && npm run typecheck && npm test` passent.
2. Connectée, ouvrez « Mes factures », cliquez « Partager » sur une facture, créez un lien et copiez-le.
3. Dans une fenêtre de navigation privée, ouvrez le lien : la facture s'affiche, sans compte.
4. Dans les outils du navigateur (onglet Réseau), la réponse de la page porte `X-Robots-Tag: noindex` et `Cache-Control: private, no-store`.
5. Fermez le lien, puis rechargez la fenêtre privée : « Ce lien n'est plus valable. »
6. `npm run test:e2e` : le parcours `e2e/partage.spec.ts` refait ces essais.
