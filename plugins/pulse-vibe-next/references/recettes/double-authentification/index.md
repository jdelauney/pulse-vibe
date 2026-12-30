# Recipe: double-authentification

> When to use: a 6-digit code received by email is added to the password; each user activates it in « Mon compte ».

## Prerequisites

- Recipes `connexion`, `envoi-email` and `email` applied: `creerAuth` with its `envoyeur` (an `EnvoyeurEmail` from `envoi-email`), `EmailsCompte`, `utilisateurConnecte()` (with `email`), « Mon compte » from the `email` recipe (`aria-labelledby` sections), Mailpit and the Playwright helpers `e2e/aides/connexion.ts` (`email` recipe) and `e2e/aides/mailpit.ts` (`envoi-email` recipe).
- No new package: the `twoFactor` plugin is included in `better-auth` (`better-auth/plugins/two-factor`; recipe checked with better-auth 1.7.25).
- Run the end-to-end test (`e2e/double-authentification.spec.ts`, with Mailpit) by hand: the pack's CI does not.
- `limite` recipe recommended: it bounds code attempts and resends (step 7 of `limite`).

## Environment variables

No new variable: the code goes through the `envoi-email` recipe's mail server.

## Created or modified files

| File | Role |
|---|---|
| `src/db/compte/auth.table.ts` (modified), `drizzle/<numéro>_<nom>.sql` | The plugin's `two_factor_enabled` column and `two_factor` table, and their migration |
| `src/adapters/auth/auth.adapter.ts` (modified) | `twoFactor` plugin: 6-digit code by email, 5 minutes, 5 attempts, stored hashed; its HTTP paths closed |
| `src/core/compte/emails-compte.rules.ts` (modified) | `codeDeConnexion`: the code in the body, never in the subject |
| `src/features/compte/queries/utilisateur-connecte.query.ts` (modified) | `doubleAuthentification`: the setting's state |
| `src/features/compte/schemas/compte.schema.ts` (modified) | `schemaCodeConnexion`, `schemaReglageDoubleAuthentification` |
| `src/features/compte/actions/connecter.action.ts` (modified) | Sends the code and leads to `/connexion/code` when two-factor authentication is active |
| `src/features/compte/actions/verifier-code.action.ts`, `renvoyer-code.action.ts` | Actions `verifierCode` and `renvoyerCode` |
| `src/features/compte/actions/activer-double-authentification.action.ts`, `desactiver-double-authentification.action.ts` | Actions `activerDoubleAuthentification` and `desactiverDoubleAuthentification` (password asked) |
| `src/features/compte/components/sections/formulaire-code.tsx`, `containers/code-connexion.container.tsx` | Code entry and resend |
| `src/features/compte/components/sections/formulaire-double-authentification.tsx`, `containers/double-authentification.container.tsx` | The setting in « Mon compte » |
| `src/features/compte/components/containers/compte.container.tsx` (modified) | « Double authentification » section |
| `app/(public)/connexion/code/page.tsx` | « Code de connexion » page |
| `src/core/compte/__tests__/code-de-connexion.rules.test.ts`, `src/adapters/auth/__tests__/auth-double-authentification.test.ts` | Unit and integration tests |
| `e2e/double-authentification.spec.ts` | End-to-end journey (Mailpit) |

## Steps

The journey once the recipe is in place:

1. In « Mon compte », Camille enters her password and activates two-factor authentication.
2. At her next sign-in, the password is no longer enough: better-auth opens no session, sets a `two_factor` cookie (10 minutes) and the `connecter` action emails a 6-digit code. The « Code de connexion » page appears.
3. Camille enters the code (valid 5 minutes, 5 attempts): the session opens, « Mon compte » appears. Code lost or expired: « Renvoyer le code ».
4. To deactivate, she enters her password in « Mon compte ».

- Step 1 – The tables: `pulse-aidd pile recette double-authentification etape 1`
- Step 2 – better-auth: `pulse-aidd pile recette double-authentification etape 2`
- Step 3 – The code email: `pulse-aidd pile recette double-authentification etape 3`
- Step 4 – The session and the schemas: `pulse-aidd pile recette double-authentification etape 4`
- Step 5 – The actions: `pulse-aidd pile recette double-authentification etape 5`
- Step 6 – The forms: sections and containers: `pulse-aidd pile recette double-authentification etape 6`
- Step 7 – The code page and « Mon compte »: `pulse-aidd pile recette double-authentification etape 7`
- Step 8 – Try locally: `pulse-aidd pile recette double-authentification etape 8`
- Step 9 – Go live: `pulse-aidd pile recette double-authentification etape 9`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Double authentification

  Règle: Avec la double authentification, un code reçu par e-mail s'ajoute au mot de passe

    @US-XXX-1 @bout-en-bout
    Exemple: Camille se connecte avec le code reçu
      Étant donné Camille a activé la double authentification
      Quand Camille se connecte avec son mot de passe
      Alors la page « Code de connexion » s'affiche
      Et le code reçu par e-mail ouvre « Mon compte »

    @US-XXX-1 @integration @securite
    Exemple: Un code faux est refusé
      Étant donné Camille a donné son mot de passe
      Quand Camille saisit un code faux
      Alors le message « Code incorrect. Vérifiez les 6 chiffres reçus par e-mail. » s'affiche

    @US-XXX-1 @unitaire @securite
    Exemple: Le code n'apparaît pas dans l'objet de l'e-mail
      Quand l'e-mail du code « 482913 » est préparé
      Alors son objet est « Votre code de connexion »

  Règle: Les essais de code sont comptés

    @US-XXX-2 @integration @securite
    Exemple: Après 5 codes faux, il faut un nouveau code
      Étant donné Camille a saisi 5 codes faux
      Quand Camille saisit le bon code
      Alors le message « Trop d'essais. Demandez un nouveau code. » s'affiche

    @US-XXX-2 @integration @securite
    Exemple: Le compte qui attend son code se lit dans le cookie, pour compter ses essais
      Étant donné Camille a donné son mot de passe et attend son code
      Quand le cookie de sa connexion est lu
      Alors il désigne le compte de Camille, et un cookie inventé ne désigne personne

  Règle: Activer et désactiver demandent le mot de passe

    @US-XXX-3 @integration @securite
    Exemple: Mauvais mot de passe : rien ne change
      Étant donné Camille est connectée
      Quand Camille active la double authentification avec un mauvais mot de passe
      Alors le message « Mot de passe incorrect. » s'affiche
      Et la double authentification reste désactivée
```

## Ready plan tasks

> US terminée quand : une personne active la double authentification, se connecte avec le code reçu par e-mail, et la désactive avec son mot de passe.

- [ ] **T1 – Le plugin et ses tables** · US-XXX
  - Objectif : better-auth sait demander, envoyer et vérifier un code de connexion
  - Dépend de : —
  - Fichiers : à modifier : `src/db/compte/auth.table.ts`, `src/adapters/auth/auth.adapter.ts`, `src/core/compte/emails-compte.rules.ts` · à créer : migration dans `drizzle/`, `src/core/compte/__tests__/code-de-connexion.rules.test.ts`, `src/adapters/auth/__tests__/auth-double-authentification.test.ts`
  - Vérification : US-XXX critères 1 à 3 – `npm test` passe ; `npm run db:migrate` ajoute la colonne et la table
  - Tests : « Un code faux est refusé », « Après 5 codes faux… », « Le compte qui attend son code se lit dans le cookie… », « Mauvais mot de passe : rien ne change » (intégration) ; « Le code n'apparaît pas dans l'objet de l'e-mail » (unitaire)
- [ ] **T2 – Les écrans** · US-XXX
  - Objectif : la personne active, désactive, et saisit son code depuis l'écran
  - Dépend de : T1
  - Fichiers : à modifier : `src/features/compte/queries/utilisateur-connecte.query.ts`, `src/features/compte/schemas/compte.schema.ts`, `src/features/compte/actions/connecter.action.ts`, `src/features/compte/components/containers/compte.container.tsx` · à créer : `src/features/compte/actions/verifier-code.action.ts`, `renvoyer-code.action.ts`, `activer-double-authentification.action.ts`, `desactiver-double-authentification.action.ts`, `src/features/compte/components/sections/formulaire-code.tsx`, `formulaire-double-authentification.tsx`, `src/features/compte/components/containers/code-connexion.container.tsx`, `double-authentification.container.tsx`, `app/(public)/connexion/code/page.tsx`
  - Vérification : US-XXX critère 1 – `npm run check`, `npm run typecheck` et `npm run build` passent ; parcours à la main avec Mailpit
  - Attention : avec la recette `limite`, garder `exigerLimite("connexion")` en tête de `connecter` et ajouter les lignes des nouvelles actions (étape 7 de `limite`)
- [ ] **T3 – Parcours de bout en bout** · US-XXX
  - Objectif : le parcours complet est vérifié automatiquement
  - Dépend de : T2
  - Fichiers : à créer : `e2e/double-authentification.spec.ts`
  - Vérification : US-XXX critère 1 – Mailpit lancé, `npm run test:e2e` passe
  - Tests : « Camille se connecte avec le code reçu » (bout en bout)

## Tests
Test code: `pulse-aidd pile recette double-authentification tests`
## Security points

- **S4 – Session**: with two-factor authentication active, no session opens on the password alone; the `two_factor` cookie (signed, 10 minutes) only designates the sign-in awaiting its code.
- **S5 – Input validation**: the code goes through `schemaCodeConnexion` (6 digits) in the action; the HTTP paths `/two-factor/…` are closed (`disabledPaths`); the open paths test of the `connexion` recipe checks it.
- **Code**: 6 random digits, valid 5 minutes, 5 attempts, stored hashed in the database (`storeOTP: "hashed"`); in the email body only, never in its subject. Activating and deactivating ask for the password.
- **S9 – Logs**: a refused code is logged with its reason and the request id, never the code or the address.
- **S10 – Abuse**: without the `limite` recipe, nothing bounds code resends, each giving 5 more attempts: its per-account limit is necessary (step 2). Thresholds: `limite`.
- **Known limit**: the code goes to the account's address. Someone who already reads the user's mailbox can also change their password (« mot de passe oublié »); two-factor authentication mainly protects against a guessed or reused password.

## Known pitfalls

- **« Code de connexion » page showing « Le temps de connexion est dépassé »**: the `two_factor` cookie lasts 10 minutes. Start again from the sign-in page.
- **Code never received**: Mailpit stopped locally, or mail server down online (better-auth logs "Failed to send two-factor OTP"). « Renvoyer le code » sends a new one.
- **`authClient.twoFactor.*` answers 404**: `disabledPaths` closes these paths. Use the actions `verifierCode`, `renvoyerCode`, `activerDoubleAuthentification` and `desactiverDoubleAuthentification`.
- **Languages**: with the `langues` recipe, the code page goes under `app/[locale]/(public)/connexion/code/`.

## Sources

- better-auth 1.7.25, package code (read on 2026-11-16): `dist/plugins/two-factor/index.mjs` (`enableTwoFactor` with `method: "otp"`, `disableTwoFactor`, hook after `/sign-in/email` that deletes the session and sets the `two_factor` cookie, `twoFactorCookieMaxAge`); `dist/plugins/two-factor/otp/index.mjs` (`otpOptions`: `period` in minutes, `digits`, `allowedAttempts`, `storeOTP`, `sendOTP` sent by `runInBackgroundOrAwait`); `dist/plugins/two-factor/verify-two-factor.mjs`; `dist/plugins/two-factor/error-code.mjs` (error codes); tables: `npx auth@1.7.25 generate` with the plugin
- https://www.better-auth.com/docs/plugins/2fa

## Points to check

- The end-to-end journey with a provider's real mail server: delay before the code arrives.
- Reading the `two_factor` cookie with `enTetesDeSession()` in the `connecter` action, right after it is set: replay the end-to-end test (Mailpit) at each major Next.js version.
