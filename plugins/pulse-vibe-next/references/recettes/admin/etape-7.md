### 7. Essayer

1. Mettez votre adresse dans `ADMIN_EMAILS` de `.env.local`, puis relancez `npm run dev`.
2. Connectez-vous avec ce compte (adresse vérifiée) et ouvrez `/admin` : « Administration » s'affiche.
3. Connectez-vous avec un autre compte et ouvrez `/admin` : la page « introuvable » s'affiche.
4. Tests : `npm test` ; parcours complet, Mailpit lancé et `admin@pulse-e2e.test` ajouté à `ADMIN_EMAILS` de `.env.local` : `npx playwright test e2e/admin.spec.ts`.

