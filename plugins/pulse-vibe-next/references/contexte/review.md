# Pack Pulse Next.js – pour relire

Contrôles propres à la pile, en plus des checklists de qualité Pulse :

- **Fichiers générés, hors des constats** : `drizzle/meta/**` et le SQL des migrations produit par `npm run db:generate` (relire seulement leur cohérence avec les tables, ci-dessous), `src/components/ui/` (composants shadcn/ui posés tels quels), `next-env.d.ts`, `package-lock.json`.

- **Chaque action** de `actions/` est construite sur `actionConnectee` (ou `actionPublique` pour une page publique, avec sa raison) avec `.metadata({ nom: "…" })` (le nom de l'action, avant `.action(…)`) et `.inputSchema(...)`, et sa requête d'écriture filtre par `ctx.utilisateur.id` (condition de propriété). Une action qui prend l'identifiant de l'utilisateur dans ses entrées : 🔴 Critique.
- **Chaque lecture** de données personnelles filtre par la personne connectée (`utilisateurConnecte()`), sans `"use cache"` (ou selon le modèle documenté de mise en cache par personne).
- `import "server-only"` présent dans les fichiers de `src/db/`, `src/adapters/`, `queries/`, et dans `src/config/env.ts`, `src/lib/logger.ts`.
- Aucune variable secrète préfixée `NEXT_PUBLIC_` ; secrets lus par `env` (`@src/config/env`, serveur seulement), variables publiques par `envPublic` (`@src/config/env-public`) dans les composants client. `process.env` direct reste normal pour `NODE_ENV`, `VERCEL`, `LOG_LEVEL`, `SITE_URL` et dans `src/config/`.
- `dangerouslySetInnerHTML` seulement après `isomorphic-dompurify`.
- `proxy.ts` (racine) : `matcher` présent, aucune décision d'accès qui ne soit pas répétée côté serveur ; une seule lecture en base permise : l'existence d'un contenu publié pour un vrai 404 (requête légère, recette `seo`, étape 6).
- Lectures dynamiques sous `Suspense` ; pas d'`export const dynamic`, `revalidate` ni `runtime` ; `error.tsx` avec `retry`.
- Journaux sans mot de passe, jeton ni donnée personnelle.
- Composants React : checklist de `react.md` (`pulse-aidd pile reference react.md`, § 7) pour chaque composant du diff.
- Couleurs par rôle du thème, aucune couleur Tailwind brute dans les composants (hors `src/components/ui/`).
- Migrations de `drizzle/` cohérentes avec les tables de `src/db/<domaine>/*.table.ts` (pas de `drizzle-kit push` sur la base partagée).
- Sécurité : `pulse-aidd defauts` sur le diff ; outils de `src/lib/securite/` (`pulse-aidd pile contexte security`).
- Architecture : chaque fichier à sa place (« Architecture du code ») ; `npm run check` (imports entre couches et niveaux de composants) et `npm test` (structure : 20 fichiers par dossier, tests dans `__tests__/`) passent.
