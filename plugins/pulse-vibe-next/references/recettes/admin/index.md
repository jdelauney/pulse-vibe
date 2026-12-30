# Recipe: admin

> When to use: pages reserved for the people who administer the site (FAQ, articles, received requests).

## Prerequisites

- Recipes `connexion`, `envoi-email` and `email` applied: a user signs in only with a verified address. Without verification, anyone could create an account with the administrator's address and take their place.
- Run the end-to-end journey `e2e/admin.spec.ts` (with Mailpit) by hand: the pack's CI does not.
- For the data the administration manages: `pulse-aidd pile entite <description.json>` with `"acces": "admin"` (`pulse-aidd pile reference entite.md`).

## Environment variables

| Name | Role |
|---|---|
| `ADMIN_EMAILS` | Addresses of the people who administer the site, separated by commas (`camille@exemple.fr,leo@exemple.fr`). Empty or absent: nobody administers the site. An address counts only once verified. |

Add the name to `.env.example`, **without a value**:

<!-- ajout: .env.example -->
```
# Adresses des personnes qui administrent le site, séparées par des virgules (adresse vérifiée exigée).
ADMIN_EMAILS=
```

The value goes in `.env.local` (development) and in the host's settings (production). For the end-to-end tests, add, locally only, the test address `admin@pulse-e2e.test` (domain reserved for testing: only Mailpit receives emails there).

## Created or modified files

| File | Role |
|---|---|
| `src/config/env.ts` (modified), `.env.example` (modified) | `ADMIN_EMAILS` |
| `src/core/compte/administration.rules.ts` | `estAdministrateur()`: address verified and present in the list |
| `src/lib/safe-action.ts` (modified) | `actionAdmin`, the action client reserved for the administration |
| `src/features/compte/queries/admin-connecte.query.ts` | `adminConnecte()`, on the page side: without session, `/connexion`; without the right, the « introuvable » page |
| `app/(admin)/layout.tsx`, `app/(admin)/admin/page.tsx`, `src/features/compte/components/containers/administration.container.tsx` | The administration page group (kept out of Google) and its home page `/admin` |
| `proxy.ts`, `next.config.ts` (modified) | `/admin`: quick redirect to sign-in, no caching |
| `src/core/compte/__tests__/administration.rules.test.ts`, `src/lib/__tests__/action-admin.test.ts` | Unit tests |
| `e2e/aides/admin.ts`, `e2e/admin.spec.ts` | End-to-end journey (Mailpit) |

## Steps

- Step 1 – The variable: `pulse-aidd pile recette admin etape 1`
- Step 2 – The rule: `pulse-aidd pile recette admin etape 2`
- Step 3 – The admin action client: `pulse-aidd pile recette admin etape 3`
- Step 4 – The administrator, on the page side: `pulse-aidd pile recette admin etape 4`
- Step 5 – The administration pages: `pulse-aidd pile recette admin etape 5`
- Step 6 – The quick redirect and the cache: `pulse-aidd pile recette admin etape 6`
- Step 7 – Try it: `pulse-aidd pile recette admin etape 7`
- Step 8 – Go live: `pulse-aidd pile recette admin etape 8`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Administration du site

  Règle: Seules les adresses vérifiées de la liste administrent le site

    @US-XXX-1 @unitaire
    Exemple: Une adresse de la liste, vérifiée, administre le site
      Étant donné la liste « camille@exemple.fr »
      Quand Camille est connectée avec cette adresse, vérifiée
      Alors elle administre le site

    @US-XXX-2 @unitaire
    Exemple: Une adresse de la liste, pas encore vérifiée, n'administre pas le site
      Étant donné la liste « camille@exemple.fr »
      Quand un compte avec cette adresse n'a pas confirmé son e-mail
      Alors il n'administre pas le site

  Règle: Les pages et les actions d'administration restent fermées aux autres

    @US-XXX-3 @unitaire
    Exemple: Léo ne lance pas une action d'administration
      Étant donné que Léo est connecté, sans être dans la liste
      Quand il envoie une action d'administration
      Alors il lit « Action réservée à l'administration du site. »

    @US-XXX-4 @bout-en-bout
    Exemple: Léo n'ouvre pas la page d'administration
      Étant donné que Léo est connecté, sans être dans la liste
      Quand il ouvre /admin
      Alors la page « introuvable » s'affiche
```

## Ready plan tasks

- [ ] **Tn – L'administration du site** · US-XXX
  - Objectif : les adresses vérifiées de `ADMIN_EMAILS` ouvrent `/admin` et lancent les actions d'administration ; les autres non
  - Dépend de : recettes `connexion`, `envoi-email` et `email`
  - Fichiers : à créer : `src/core/compte/administration.rules.ts`, `src/features/compte/queries/admin-connecte.query.ts`, `src/features/compte/components/containers/administration.container.tsx`, `app/(admin)/layout.tsx`, `app/(admin)/admin/page.tsx`, `src/core/compte/__tests__/administration.rules.test.ts`, `src/lib/__tests__/action-admin.test.ts`, `e2e/aides/admin.ts`, `e2e/admin.spec.ts` · à modifier : `src/config/env.ts`, `.env.example`, `src/lib/safe-action.ts`, `proxy.ts`, `next.config.ts`
  - Vérification : US-XXX critères 1 à 4 – `npm test` ; `/admin` ouverte avec un compte de la liste, puis avec un autre
  - Tests : critères 1 et 2 (unitaire, `administration.rules.test.ts`) ; critère 3 (unitaire, `action-admin.test.ts`) ; critère 4 (bout en bout, `e2e/admin.spec.ts`)

## Tests
Test code: `pulse-aidd pile recette admin tests`
## Security points

- **Verified address required**: `estAdministrateur` refuses an unconfirmed address, on top of the `email` recipe, which already refuses sign-in without confirmation.
- **Server-side check, on every call**: `actionAdmin` rereads the session for each action, `adminConnecte()` for each page. Hiding a link protects nothing.
- **Discreet administration**: a user without the right gets the « introuvable » page, not « accès refusé »; the pages are `noindex` and uncached (`cheminsPrives`).
- **List out of the code**: `ADMIN_EMAILS` lives in `.env.local` and at the host; adding or removing an address takes effect when the server restarts (`npm run dev`; online: redeploy), without migration.

## Known pitfalls

- **Capitals and spaces**: `Camille@Exemple.fr , leo@exemple.fr` works: the comparison ignores them.
- **`notFound()` under `<Suspense>`**: the page answers 200 (the response has already started) with the « introuvable » content. So the tests check the text, not the status.
- **Several roles** (writing, moderation): this recipe has only one. If several are needed, prefer a role in the database (better-auth's `admin` extension).

## Sources

- better-auth, "Email & Password" documentation: `requireEmailVerification`, `emailVerified` field of the session.
- Next.js 16.4, embedded documentation: `04-functions/not-found.md`, `03-file-conventions/route-groups.md`.
- RFC 2606: the `.test` domain is reserved for testing.

## Points to check

- The `e2e/admin.spec.ts` journey, by hand.
