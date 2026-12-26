### 7. Essayer

1. Mettre l'adresse de la personne dans `ADMIN_EMAILS` de `.env.local`, puis relancer `npm run dev`.
2. Se connecter avec ce compte (adresse vérifiée) et ouvrir `/admin` : « Administration » s'affiche.
3. Se connecter avec un autre compte et ouvrir `/admin` : la page « introuvable » s'affiche.
4. Lancer `npm test`.
5. Lancer Mailpit, ajouter `admin@pulse-e2e.test` à `ADMIN_EMAILS` de `.env.local`, puis lancer `npx playwright test e2e/admin.spec.ts`.

