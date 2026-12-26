### 7. Vérifier

1. Lancer `npm run check && npm run typecheck && npm test` : tout passe.
2. Se connecter, ouvrir « Mes factures », cliquer « Partager » sur une facture, créer un lien et le copier.
3. Dans une fenêtre de navigation privée, ouvrir le lien : la facture s'affiche, sans compte.
4. Dans les outils du navigateur (onglet Réseau), vérifier que la réponse de la page porte `X-Robots-Tag: noindex` et `Cache-Control: private, no-store`.
5. Fermer le lien, puis recharger la fenêtre privée : « Ce lien n'est plus valable. » s'affiche.
6. Lancer `npm run test:e2e` : le parcours `e2e/partage.spec.ts` refait ces essais.
