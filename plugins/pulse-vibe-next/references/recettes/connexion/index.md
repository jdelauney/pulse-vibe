# Recipe: connexion

> When to use: the application has accounts: email sign-up, sign-in, password, sign-out, reserved pages.

## Prerequisites

- The pack skeleton is in place (`pulse-aidd pile squelette`): `src/db/db-client.ts` (`getDb()`, type `Db`), `drizzle.config.ts` (reads `src/db/*/*.table.ts`), `src/config/env.ts` (`env` object, t3 env), `src/lib/logger.ts`, `src/lib/safe-action.ts` (`actionPublique`), `tests/helpers/base-de-test.ts` (`creerBaseDeTest()`).
- The project database exists, with its addresses in `.env`: `DATABASE_URL` (Neon: the "pooled" address, with `-pooler`) and, except MariaDB, `DATABASE_URL_DIRECT` (direct address).
- Packages: those of the skeleton (`drizzle-orm`, `drizzle-kit`, `next-safe-action`, `zod`, `@tanstack/react-form`, `sonner`), plus the latest `better-auth`: `npm install better-auth` (recipe checked with 1.7.25), which includes the Drizzle adapter (`better-auth/adapters/drizzle`).
- Skeleton shadcn components: `button`, `field`, `input`, `sonner`. The root layout (`app/layout.tsx`) renders `<Toaster />` (`@src/components/ui/sonner`); if missing, add it after `{children}`.
- `vitest.config.ts` replaces `server-only` with an empty module (alias `"server-only"` → `tests/helpers/server-only-vide.ts`). If the alias is missing, add it, or write `vi.mock("server-only", () => ({}))` at the top of each test that imports `@src/db`.
- **Without email**: this recipe does not verify addresses and offers no « mot de passe oublié ». The user changes their password from « Mon compte », once signed in. The `email` recipe adds both.

## Environment variables

| Name | Where | Value |
|---|---|---|
| `BETTER_AUTH_SECRET` | `.env`, Vercel (Production and Preview) | At least 32 random characters, a different value per environment: `pulse-aidd secrets generer BETTER_AUTH_SECRET` (`.env`), then `pulse-aidd secrets generer BETTER_AUTH_SECRET --envoyer production,preview --sans-local` (Vercel). Nothing is displayed. |
| `BETTER_AUTH_SECRETS` | optional, added during a rotation | Versioned form `2:<nouvelle>,1:<ancienne>` (better-auth 1.5 and later), read directly by better-auth: see `/pulse:secrets renouveler BETTER_AUTH_SECRET`. Absent at first. |
| `BETTER_AUTH_URL` | `.env`, Vercel | Site address: `http://localhost:3000` locally, `https://<projet>.vercel.app` (or the domain) in production. With another `PORT`, adapt it (for example `http://localhost:3001`). |
| `DATABASE_URL` | already there | Database, for the application |
| `DATABASE_URL_DIRECT` | already there | Except MariaDB: direct address (drizzle-kit) |

Add the two new names to `.env.example`, **without a value**:

<!-- ajout: .env.example -->
```
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=
```

Generate the secret only with `pulse-aidd secrets generer`. Leave aside the generators that display their result (`npx auth secret`, `openssl rand`): the secret would go through the conversation.

## Created or modified files

| File | Role |
|---|---|
| `src/config/env.ts` (modified) | Adds `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and, optional, `BETTER_AUTH_SECRETS` |
| `.env.example`, `tests/helpers/env-de-test.ts` (modified) | The two new names, without a value; their test values |
| `src/db/compte/auth.table.ts` | Tables `user`, `session`, `account`, `verification` (better-auth CLI output) |
| `drizzle/<numéro>_<nom>.sql` | Generated migration |
| `src/core/compte/mot-de-passe-compromis.port.ts` | `DetecteurMotsDePasseCompromis` interface |
| `src/adapters/hibp/hibp.adapter.ts` | `HibpMotDePasseAdapter` class: Have I Been Pwned through k-anonymity, 3 seconds at most |
| `src/adapters/auth/mot-de-passe-compromis.ts` | `refuserMotDePasseCompromis`: the rule plugged into better-auth |
| `src/adapters/auth/auth.adapter.ts` | better-auth on the server: `creerAuth(db, options)`, `getAuth()`, `enTetesDeSession()`, closed HTTP paths |
| `src/lib/auth-client.ts` | better-auth client for React (session read in the browser) |
| `app/api/auth/[...all]/route.ts` | better-auth HTTP address |
| `tests/securite.test.ts` (modified) | better-auth route in `ROUTES_SANS_ORIGINE` |
| `src/lib/safe-action.ts` (modified) | Adds `actionConnectee` |
| `src/features/compte/queries/utilisateur-connecte.query.ts` | `utilisateurConnecte()` for pages |
| `src/features/compte/schemas/compte.schema.ts` | Zod schemas shared by form and action |
| `src/features/compte/constants/messages.ts` | Compromised password message |
| `src/features/compte/actions/inscrire.action.ts` | `inscrire` action |
| `src/features/compte/actions/connecter.action.ts` | `connecter` action |
| `src/features/compte/actions/changer-mot-de-passe.action.ts` | `changerMotDePasse` action |
| `src/features/compte/actions/deconnecter.action.ts` | `deconnecter` action |
| `src/features/compte/components/sections/formulaire-inscription.tsx` | Sign-up fields and validation |
| `src/features/compte/components/sections/formulaire-connexion.tsx` | Sign-in fields and validation |
| `src/features/compte/components/sections/formulaire-mot-de-passe.tsx` | Password change fields and validation |
| `src/features/compte/components/containers/inscription.container.tsx` | Wires `inscrire` to the sign-up form |
| `src/features/compte/components/containers/connexion.container.tsx` | Wires `connecter` to the sign-in form |
| `src/features/compte/components/containers/mot-de-passe.container.tsx` | Wires `changerMotDePasse` to its form, success message |
| `src/features/compte/components/containers/bouton-deconnexion.container.tsx` | « Se déconnecter » button |
| `src/features/compte/components/containers/compte.container.tsx` | Content of « Mon compte »: reads the signed-in user |
| `app/(public)/inscription/page.tsx` | Public sign-up page |
| `app/(public)/connexion/page.tsx` | Public sign-in page |
| `app/(connecte)/layout.tsx` | Signed-in pages kept out of Google (`noindex`) |
| `app/(connecte)/compte/page.tsx` | « Mon compte » page |
| `proxy.ts` | Quick redirect to `/connexion` without a session cookie |
| `next.config.ts` (modified) | Signed-in pages and session in `cheminsPrives` (no cache) |
| `src/adapters/auth/__tests__/auth.adapter.test.ts` | better-auth + PGlite integration tests |
| `src/adapters/hibp/__tests__/hibp.adapter.test.ts` | Adapter tests, simulated service |
| `tests/pages-connectees.test.ts` | Fails if a page of `app/(connecte)/` does not read the session in a container |
| `src/features/compte/schemas/__tests__/compte.schema.test.ts` | Schema unit tests |
| `e2e/aides/connexion.ts` | Playwright helper `connecterNouvelUtilisateur(page)` |
| `e2e/compte.spec.ts` | End-to-end journey |
| `e2e/securite.spec.ts` (modified) | Sign-in and sign-up pages without CSP violation |

## Steps

<!-- commande: npm install better-auth -->

- Step 1 – The validated variables: `pulse-aidd pile recette connexion etape 1`
- Step 2 – The better-auth tables and their migration: `pulse-aidd pile recette connexion etape 2`
- Step 3 – better-auth on the server: `pulse-aidd pile recette connexion etape 3`
- Step 4 – The React client and the better-auth route: `pulse-aidd pile recette connexion etape 4`
- Step 5 – The signed-in action client: `pulse-aidd pile recette connexion etape 5`
- Step 6 – The signed-in user, on the page side: `pulse-aidd pile recette connexion etape 6`
- Step 7 – The shared schemas: `pulse-aidd pile recette connexion etape 7`
- Step 8 – The actions: `pulse-aidd pile recette connexion etape 8`
- Step 9 – The forms: sections (TanStack Form + Field): `pulse-aidd pile recette connexion etape 9`
- Step 10 – The containers: actions wired, session read: `pulse-aidd pile recette connexion etape 10`
- Step 11 – The pages: `pulse-aidd pile recette connexion etape 11`
- Step 12 – The quick redirect to sign-in (`proxy.ts`): `pulse-aidd pile recette connexion etape 12`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Compte personnel

  Règle: On crée un compte avec un nom, une adresse e-mail et un mot de passe d'au moins 8 caractères

    @US-XXX-1 @integration
    Exemple: Camille crée son compte et arrive sur « Mon compte »
      Étant donné aucun compte n'existe pour « camille@exemple.fr »
      Quand Camille crée son compte avec le nom « Camille Martin », l'adresse « camille@exemple.fr » et le mot de passe « motdepasse-solide »
      Alors la page « Mon compte » affiche « Connecté en tant que Camille Martin »

    @US-XXX-1 @integration @securite
    Exemple: Le mot de passe n'est jamais enregistré en clair
      Quand Camille crée son compte avec le mot de passe « motdepasse-solide »
      Alors la base ne contient pas le texte « motdepasse-solide »

    @US-XXX-2 @integration
    Exemple: Une adresse déjà utilisée est refusée
      Étant donné un compte existe pour « camille@exemple.fr »
      Quand quelqu'un crée un compte avec l'adresse « camille@exemple.fr »
      Alors le message « Un compte existe déjà avec cette adresse. Connectez-vous. » s'affiche

    @US-XXX-2 @unitaire
    Plan du scénario: Une saisie invalide est refusée avec un message sous le champ
      Quand Camille crée son compte avec <champ> « <saisie> »
      Alors le message « <message> » s'affiche sous le champ

      Exemples:
        | champ           | saisie       | message                  |
        | le nom          |              | Indiquez votre nom.      |
        | l'adresse       | camille@     | Adresse e-mail invalide. |
        | le mot de passe | court        | 8 caractères au moins.   |

  Règle: Seule la bonne combinaison adresse et mot de passe ouvre une session

    @US-XXX-3 @integration @securite
    Exemple: Mauvais mot de passe : la connexion est refusée
      Étant donné Camille a un compte avec le mot de passe « motdepasse-solide »
      Quand Camille se connecte avec le mot de passe « mauvais-mot-de-passe »
      Alors le message « Adresse e-mail ou mot de passe incorrect. » s'affiche
      Et Camille reste sur la page de connexion

    @US-XXX-3 @bout-en-bout @securite
    Exemple: Sans session, « Mon compte » renvoie vers la connexion
      Étant donné personne n'est connecté
      Quand quelqu'un ouvre l'adresse « /compte »
      Alors la page « Se connecter » s'affiche

    @US-XXX-3 @unitaire @securite
    Exemple: Chaque page réservée lit la session
      Quand une page de app/(connecte)/ ne lit pas la session dans un de ses containers
      Alors le test des pages réservées échoue

    @US-XXX-3 @manuel @securite
    Exemple: Une action réservée envoyée sans session est refusée
      Étant donné personne n'est connecté
      Quand quelqu'un envoie directement la demande de changement de mot de passe
      Alors la demande est refusée avec « Connexion requise »

  Règle: Une personne connectée change son mot de passe en donnant l'actuel

    @US-XXX-4 @bout-en-bout
    Exemple: Camille change son mot de passe puis se reconnecte avec le nouveau
      Étant donné Camille est connectée
      Quand Camille remplace « motdepasse-solide » par « nouveau-mot-de-passe »
      Alors le message « Mot de passe modifié. » s'affiche
      Et Camille se reconnecte avec « nouveau-mot-de-passe »

    @US-XXX-4 @integration @securite
    Exemple: Mot de passe actuel faux : rien ne change
      Étant donné Camille est connectée
      Quand Camille donne « faux » comme mot de passe actuel
      Alors le message « Mot de passe actuel incorrect. » s'affiche
      Et l'ancien mot de passe fonctionne toujours

    @US-XXX-4 @integration @securite
    Exemple: Après le changement, l'ancien mot de passe ne marche plus
      Étant donné Camille a changé son mot de passe pour « nouveau-mot-de-passe »
      Quand Camille se connecte avec « motdepasse-solide »
      Alors la connexion est refusée

    @US-XXX-4 @unitaire
    Exemple: Confirmation différente : le changement est refusé
      Quand Camille saisit « nouveau-mot-de-passe » puis « nouveau-mot-de-passx » en confirmation
      Alors le message « Les deux mots de passe sont différents. » s'affiche sous la confirmation

  Règle: Un mot de passe déjà paru dans une fuite de données est refusé

    @US-XXX-6 @integration @securite
    Exemple: Mot de passe compromis : l'inscription est refusée
      Quand Camille crée son compte avec un mot de passe paru dans une fuite
      Alors le message « Ce mot de passe circule sur Internet après une fuite de données. Choisissez-en un autre. » s'affiche

    @US-XXX-6 @integration
    Exemple: Service de vérification injoignable : l'inscription passe
      Étant donné le service des fuites de mots de passe ne répond pas
      Quand Camille crée son compte
      Alors son compte est créé et l'incident est journalisé sans le mot de passe

  Règle: Se déconnecter ferme la session

    @US-XXX-5 @bout-en-bout @securite
    Exemple: Après la déconnexion, « Mon compte » renvoie vers la connexion
      Étant donné Camille est connectée
      Quand Camille clique sur « Se déconnecter »
      Alors la page « Se connecter » s'affiche
      Et l'adresse « /compte » renvoie vers la connexion
```

## Ready plan tasks

> US terminée quand : une personne crée son compte, se connecte, change son mot de passe et se déconnecte ; « Mon compte » est inaccessible sans session.

- [ ] **T1 – Tables et configuration de better-auth** · US-XXX
  - Objectif : la base sait enregistrer les comptes et les sessions
  - Dépend de : —
  - Fichiers : à créer : `src/db/compte/auth.table.ts`, `src/core/compte/mot-de-passe-compromis.port.ts`, `src/adapters/hibp/hibp.adapter.ts`, `src/adapters/auth/mot-de-passe-compromis.ts`, `src/adapters/auth/auth.adapter.ts`, `src/lib/auth-client.ts`, `app/api/auth/[...all]/route.ts`, `src/adapters/auth/__tests__/auth.adapter.test.ts`, `src/adapters/hibp/__tests__/hibp.adapter.test.ts`, migration dans `drizzle/` · à modifier : `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts`, `tests/securite.test.ts`
  - Vérification : US-XXX critères 1 à 4 et 6 – `npm test` passe ; `npm run db:migrate` crée les 4 tables
  - Tests : « Le mot de passe n'est jamais enregistré en clair » (intégration) ; « Une adresse déjà utilisée est refusée » (intégration) ; « Mauvais mot de passe : la connexion est refusée » (intégration) ; « Mot de passe actuel faux » (intégration) ; « Après le changement, l'ancien mot de passe ne marche plus » (intégration) ; « Mot de passe compromis… », « Service de vérification injoignable… » (intégration)
  - Attention : `BETTER_AUTH_SECRET` se génère avec `pulse-aidd secrets generer BETTER_AUTH_SECRET`, jamais affiché (S1)
- [ ] **T2 – Actions et client « connecté »** · US-XXX
  - Objectif : chaque écriture du compte passe par une action validée, et les pages savent qui est connecté
  - Dépend de : T1
  - Fichiers : à créer : `src/features/compte/schemas/compte.schema.ts`, `src/features/compte/constants/messages.ts`, `src/features/compte/actions/inscrire.action.ts`, `src/features/compte/actions/connecter.action.ts`, `src/features/compte/actions/changer-mot-de-passe.action.ts`, `src/features/compte/actions/deconnecter.action.ts`, `src/features/compte/queries/utilisateur-connecte.query.ts`, `src/features/compte/schemas/__tests__/compte.schema.test.ts` · à modifier : `src/lib/safe-action.ts`
  - Vérification : US-XXX critères 2 et 4 – `npm test`, `npm run check` et `npm run typecheck` passent
  - Tests : « Une saisie invalide est refusée avec un message sous le champ » (unitaire) ; « Confirmation différente » (unitaire)
  - Attention : un fichier par action ; chaque fichier d'`actions/` commence par `"use server"` et n'exporte que son action next-safe-action
- [ ] **T3 – Pages, formulaires et renvoi vers la connexion** · US-XXX
  - Objectif : la personne s'inscrit, se connecte, change son mot de passe et se déconnecte depuis l'écran
  - Dépend de : T2
  - Fichiers : à créer : `src/features/compte/components/sections/formulaire-inscription.tsx`, `src/features/compte/components/sections/formulaire-connexion.tsx`, `src/features/compte/components/sections/formulaire-mot-de-passe.tsx`, `src/features/compte/components/containers/inscription.container.tsx`, `src/features/compte/components/containers/connexion.container.tsx`, `src/features/compte/components/containers/mot-de-passe.container.tsx`, `src/features/compte/components/containers/bouton-deconnexion.container.tsx`, `src/features/compte/components/containers/compte.container.tsx`, `app/(public)/inscription/page.tsx`, `app/(public)/connexion/page.tsx`, `app/(connecte)/layout.tsx`, `app/(connecte)/compte/page.tsx`, `proxy.ts`, `tests/pages-connectees.test.ts` · à modifier : `next.config.ts`
  - Vérification : US-XXX critères 1 à 5 – `npm run check` et `npm run build` passent ; parcours complet à la main en local
  - Tests : « Chaque page réservée lit la session » (unitaire) ; « Une action réservée envoyée sans session est refusée » (manuel)
  - Attention : les sections reçoivent tout par props, les containers appellent `useAction` ; lecture de session dans un container sous `<Suspense>` ; `id` des champs préfixés par `useId()`
- [ ] **T4 – Parcours de bout en bout** · US-XXX
  - Objectif : le parcours complet est vérifié automatiquement, et l'aide de connexion sert aux autres recettes
  - Dépend de : T3
  - Fichiers : à créer : `e2e/aides/connexion.ts`, `e2e/compte.spec.ts` · à modifier : `e2e/securite.spec.ts`
  - Vérification : US-XXX critères 1, 3, 4 et 5 – `npm run test:e2e` passe
  - Tests : « Camille crée son compte et arrive sur « Mon compte » » (bout en bout) ; « Sans session, « Mon compte » renvoie vers la connexion » (bout en bout) ; « Camille change son mot de passe puis se reconnecte avec le nouveau » (bout en bout) ; « Après la déconnexion… » (bout en bout)
- [ ] **T5 – Mise en ligne** · US-XXX
  - Objectif : la connexion marche sur le site en ligne
  - Dépend de : T4
  - Fichiers : aucun
  - Vérification : US-XXX critère 1 – `BETTER_AUTH_SECRET` et `BETTER_AUTH_URL` réglées chez l'hébergeur ; migrations appliquées par la mise en ligne ; inscription réussie sur l'adresse publique
  - Attention : la protection contre les essais répétés de mot de passe vient de la recette `limite` ; appliquez-la avant d'ouvrir le site au public

## Tests
Test code: `pulse-aidd pile recette connexion tests`
## Security points

- **S1 – Secrets out of the code**: `BETTER_AUTH_SECRET` and the database addresses live in `.env` (ignored by Git) and in Vercel; `.env.example` keeps only the names. `src/config/env.ts` refuses to start if a variable is missing, and its message names the variable without showing a value.
- **S2 – Client-side keys**: no `NEXT_PUBLIC_` variable; `auth-client.ts` needs no key (same domain).
- **S3 – Data access control**: the user's id always comes from the session (`ctx.utilisateur.id`, `utilisateurConnecte().id`), never from a form field.
- **S4 – Reserved pages and actions**: `actionConnectee` rereads the session on every call (a Server Action is a public address); each page of `app/(connecte)/` rereads the session with `utilisateurConnecte()` in a container (« Mon compte »: `CompteContainer`), and `tests/pages-connectees.test.ts` fails for a page that forgets it. `proxy.ts` is only a quick redirect (step 12).
- **S5 – Input validation**: each action revalidates with its Zod schema (maximum lengths included). `disabledPaths` closes all of better-auth's HTTP write addresses (sign-up, sign-in, password, profile `/update-user`, address, deletion, sessions…): writes go only through the validated actions. Session read (`/get-session`), `/ok` and `/error` stay open; the test « seuls les chemins de lecture restent ouverts » checks it.
- **Compromised passwords**: refused according to Have I Been Pwned, which receives only 5 characters of the SHA-1 hash; service unreachable: password accepted, incident logged without the password (step 3).
- **Passwords and sessions**: better-auth hashes passwords (scrypt); 8 to 128 characters; session cookie `HttpOnly`, `SameSite=Lax`, `__Secure-` prefix in production, set by better-auth (`__Host-` is not possible, but the cookie has no `Domain` attribute and applies to `/`, the essence of that prefix); 7-day session, extended each day of use; password change requires the current one and signs out the other devices (`revokeOtherSessions: true`). better-auth also refuses HTTP requests from an origin other than `BETTER_AUTH_URL`.
- **S9 – Personal data**: only the name, email and hashed password are stored (plus the IP address and browser of each session, columns `ip_address` and `user_agent`): cite them in the privacy notice. Deleting a `user` erases their sessions and accounts (`onDelete: "cascade"`).
- **S10 – Abuse**: without the `limite` recipe, nothing slows repeated password attempts (better-auth's built-in limit does not apply to the actions' `auth.api` calls): apply it before opening the site to the public.
- **S11 – Error messages**: messages in French, without technical detail; `handleServerError` logs the error on the server and returns a generic message. Sign-in answers the same message for an unknown address and a wrong password. A refused sign-in is logged without the address or password (step 8). Sign-up says « Un compte existe déjà », a common compromise without a confirmation email; with the `email` recipe, it answers the same thing whether or not the address already has an account.

## Known pitfalls

- **`next build` fails on `/compte` during prerendering**: read the request **before** `getAuth()`, with `enTetesDeSession()` (or `const enTetes = await headers();` on its own line), never `getAuth().api.getSession({ headers: await headers() })` in a page.
- **Sent back to `/connexion` right after « Mot de passe modifié »**: the session was read with `headers()` alone, which carries the old cookie. Read it with `enTetesDeSession()`.
- **`npx auth generate` refuses to start** ("Please remove import 'server-only'"): use the recipe's `src/db/compte/auth.table.ts` file. For a better-auth plugin that adds tables, run the CLI on a temporary file without `server-only`, copy the new tables into `auth.table.ts`, add them to the `schema` object of `auth.adapter.ts`, then delete the temporary file.
- **`npm run check` reports `noRestrictedImports` in `src/adapters/auth/`**: the project's `biome.json` predates the authentication adapter exception. Copy into `overrides`, right after the one for `src/adapters/**`, the `src/adapters/auth/**` override of the pack skeleton (it closes only `app/` and the features).
- **`authClient.signIn.email` answers 404**: `disabledPaths` closes this address. Call the `connecter` action. A recipe that adds a better-auth HTTP journey removes its path from `disabledPaths`.
- **Everyone is signed out after a change of `BETTER_AUTH_SECRET`**, even with `BETTER_AUTH_SECRETS`: expected. Procedure: `/pulse:secrets renouveler BETTER_AUTH_SECRET`.
- **« Ce mot de passe circule sur Internet » during trials**: a common password (`motdepasse123`) has already leaked. Choose a rare one, like `MOT_DE_PASSE_DE_TEST` in the end-to-end tests. The development server calls the real service; without network, the password is accepted (warning in the log).

## Sources

- Installation, variables `BETTER_AUTH_SECRET` / `BETTER_AUTH_URL`, route `toNextJsHandler`: https://www.better-auth.com/docs/installation
- Secret rotation (`secrets`, `BETTER_AUTH_SECRETS=2:…,1:…`, first version for new encryptions, next ones for rereading): https://www.better-auth.com/docs/reference/options ; reading of `BETTER_AUTH_SECRETS` and cookie signature by the current secret only: code of `better-auth@1.7.7` (`dist/context/create-context.mjs`, `dist/context/secret-utils.mjs`, `dist/api/routes/session.mjs`), read on 2026-10-07
- Next.js, `nextCookies()` (last plugin), `auth.api.getSession({ headers })`, `proxy.ts` and `getSessionCookie` ("only checks for the existence of a session cookie; it does not validate it"): https://www.better-auth.com/docs/integrations/next
- Drizzle adapter (`schema` passed to `drizzleAdapter`), CLI `npx auth@latest generate`: https://www.better-auth.com/docs/adapters/drizzle
- Email and password (`requireEmailVerification`, lengths 8–128, `autoSignIn`, `changePassword` and `revokeOtherSessions`, scrypt hashing): https://www.better-auth.com/docs/authentication/email-password
- Sessions (7 days, extended each day): https://www.better-auth.com/docs/concepts/session-management
- Rate limit (production only; "Server-side requests using `auth.api` bypass rate limiting"): https://www.better-auth.com/docs/concepts/rate-limit
- `baseURL`, `trustedOrigins`: https://www.better-auth.com/docs/reference/options ; `disabledPaths`: type `BetterAuthOptions` of the package `@better-auth/core@1.7.7` (tested: HTTP 404, `auth.api` intact)
- next-safe-action: https://next-safe-action.dev/docs/define-actions/middleware ; https://next-safe-action.dev/docs/concepts/error-handling (`returnServerError`); https://next-safe-action.dev/docs/execute-actions/hooks/useaction
- shadcn + TanStack Form: https://ui.shadcn.com/docs/forms/tanstack-form
- Next.js 16.4 (embedded docs `node_modules/next/dist/docs/`): `01-app/02-guides/authentication-with-cache-components.md` (session under `<Suspense>`, recheck in each action); `01-app/01-getting-started/16-proxy.md` and `01-app/03-api-reference/03-file-conventions/proxy.md` (`proxy`, `matcher`, Node.js runtime); `01-app/03-api-reference/04-functions/cookies.md` (re-render in the same response after a changed cookie)
- better-auth 1.7.25, package code (read on 2026-11-16): `dist/api/dispatch.mjs` (`hooks.before` also applies to `auth.api`); `dist/api/index.mjs` (`disabledPaths`: exact path); `dist/plugins/haveibeenpwned/index.mjs` (the plugin refuses the password, error 500, when the service does not answer, without timeout: hence the recipe's adapter, same method, which lets it through).
- Have I Been Pwned, Pwned Passwords (`GET https://api.pwnedpasswords.com/range/{5 caractères}`, no key, header `Add-Padding`): https://haveibeenpwned.com/API/v3#PwnedPasswords

## Points to check

- **Vercel preview deployments**: with `BETTER_AUTH_URL` set to the production address, better-auth refuses HTTP requests from another origin ("Invalid origin", tried). Actions go through `auth.api`; only `/api/auth/get-session`, called from a preview, would be refused. Documented lead: `baseURL: { allowedHosts: ["<projet>.vercel.app", "*.vercel.app"], protocol: "https", fallback: "https://<projet>.vercel.app" }`. Not tried.
- **Real Have I Been Pwned**: the adapter is tested with a simulated service; see the real call at the first local sign-up (no « Mots de passe compromis non vérifiés » warning in the log).
- **Real Neon connection**: replay the journey once on Neon (`npm run db:migrate`, then an online sign-up).
- **Dates without time zone in the better-auth tables**: the CLI generates `timestamp` without `with time zone`, unlike rule 26 of the stack sheet. No effect while the database runs in UTC (Neon does); left as is so it can be regenerated.
