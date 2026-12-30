# Recipe: email

> When to use: account e-mails: confirmed address, forgotten password, address change, account deletion.

## Prerequisites

- Recipes `connexion` and `envoi-email` applied: `creerAuth`, `getAuth`, actions `inscrire` and `connecter`, `CompteContainer`, Playwright helpers `e2e/aides/connexion.ts`, components `Field`, `Input`, `Button` and the action client (recipe `connexion`); `EnvoyeurEmail`, `getEnvoyeurEmail()`, Mailpit and the Playwright helper `e2e/aides/mailpit.ts` (recipe `envoi-email`).
- To run by hand: end-to-end tests (`e2e/email.spec.ts`, with Mailpit) and sending through a real SMTP server.

## Environment variables

No new variable: account e-mails go through the mail server of the recipe `envoi-email` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`).

## Created or modified files

| File | Role |
|---|---|
| `src/core/compte/emails-compte.rules.ts` | Class `EmailsCompte`: contents of the account e-mails (stateless), including the address change alert and the deletion confirmation |
| `src/adapters/auth/auth.adapter.ts` (modified) | better-auth configuration (keeps the library's form): address verification, forgotten password, "existing account" e-mail, address change, account deletion; receives the e-mail sender (`EnvoyeurEmail` of the recipe `envoi-email`) through its options |
| `src/features/compte/schemas/compte.schema.ts` (modified) | `schemaMotDePasseOublie`, `schemaNouveauMotDePasse`, `schemaChoixMotDePasse`, `schemaChangementAdresse`, `schemaConfirmationSuppression` |
| `src/features/compte/actions/inscrire.action.ts`, `connecter.action.ts` (modified) | `inscrire` returns a message; `connecter` translates `EMAIL_NOT_VERIFIED` |
| `src/features/compte/actions/demander-nouveau-mot-de-passe.action.ts` | Action `demanderNouveauMotDePasse` |
| `src/features/compte/actions/choisir-nouveau-mot-de-passe.action.ts` | Action `choisirNouveauMotDePasse` |
| `src/features/compte/actions/changer-adresse-email.action.ts` | Action `changerAdresseEmail` |
| `src/features/compte/actions/demander-suppression-compte.action.ts`, `confirmer-suppression-compte.action.ts` | Actions `demanderSuppressionCompte` and `confirmerSuppressionCompte` |
| `src/features/compte/components/sections/formulaire-inscription.tsx`, `formulaire-connexion.tsx` (modified) | Message « Ouvrez l'e-mail », link « Mot de passe oublié ? » |
| `src/features/compte/components/containers/inscription.container.tsx` (modified) | Passes the action's message to the section |
| `src/features/compte/components/sections/formulaire-mot-de-passe-oublie.tsx` | Fields and validation of the link request |
| `src/features/compte/components/sections/formulaire-nouveau-mot-de-passe.tsx` | Fields and validation of the new password |
| `src/features/compte/components/containers/mot-de-passe-oublie.container.tsx` | Connects `demanderNouveauMotDePasse` to its form |
| `src/features/compte/components/containers/nouveau-mot-de-passe.container.tsx` | Connects `choisirNouveauMotDePasse` to its form, with the token |
| `src/features/compte/components/containers/lien-mot-de-passe.container.tsx` | Reads the page address: form if the link is valid, otherwise a message |
| `src/features/compte/components/containers/adresse-verifiee.container.tsx` | Landing of the confirmation links: « Adresse vérifiée », or expired link |
| `src/features/compte/components/sections/formulaire-adresse.tsx`, `containers/changement-adresse.container.tsx` | Change the e-mail address |
| `src/features/compte/components/sections/suppression-compte.tsx`, `confirmation-suppression.tsx`, `containers/suppression-compte.container.tsx`, `confirmation-suppression.container.tsx`, `lien-suppression.container.tsx` | Delete the account: request, then confirmation |
| `src/features/compte/components/containers/compte.container.tsx` (modified) | « Mon compte »: address and deletion sections |
| `app/(public)/mot-de-passe-oublie/page.tsx`, `nouveau-mot-de-passe/page.tsx`, `adresse-verifiee/page.tsx`, `compte-supprime/page.tsx`, `app/(connecte)/compte/supprimer/page.tsx` | The new pages |
| `src/core/compte/__tests__/emails-compte.rules.test.ts` | Unit tests of `EmailsCompte` |
| `src/adapters/auth/__tests__/auth-email.test.ts` | Integration tests of the account e-mails |
| `src/adapters/auth/__tests__/auth.adapter.test.ts` (modified) | Tests of the recipe `connexion` adapted to address verification |
| `e2e/aides/connexion.ts` (modified), `e2e/email.spec.ts` | Journeys with Mailpit (helper `e2e/aides/mailpit.ts` of the recipe `envoi-email`) |

## Steps

The journey once the recipe is in place:

1. Camille signs up: the screen shows « Compte créé. Ouvrez l'e-mail… ». No session is opened.
2. She clicks the link in the e-mail (`/api/auth/verify-email?token=…`, valid 1 hour): better-auth confirms the address and sends her to `/adresse-verifiee` (« Adresse vérifiée, vous pouvez vous connecter »), without opening a session. She logs in.
3. If she logs in before confirming, the login is refused and a new confirmation e-mail is sent.
4. If she forgot her password: she receives a link `/api/auth/reset-password/<jeton>`; better-auth sends her to `/nouveau-mot-de-passe?token=…` (or `?error=INVALID_TOKEN` if the link has expired), where she chooses a new password.
5. In « Mon compte », she changes her address: the new one receives a confirmation link, the old one an alert. The address changes on the click.
6. In « Mon compte », she requests the deletion of her account: she receives a link to `/compte/supprimer`, which asks for a last confirmation. The account and its data are erased, then `/compte-supprime` announces it.

- Step 1 – Mailpit started: `pulse-aidd pile recette email etape 1`
- Step 2 – Sending, from the recipe `envoi-email`: `pulse-aidd pile recette email etape 2`
- Step 3 – The e-mail contents: `pulse-aidd pile recette email etape 3`
- Step 4 – better-auth: `pulse-aidd pile recette email etape 4`
- Step 5 – The schemas: `pulse-aidd pile recette email etape 5`
- Step 6 – The actions: `pulse-aidd pile recette email etape 6`
- Step 7 – The existing forms: `pulse-aidd pile recette email etape 7`
- Step 8 – The two new forms: sections and containers: `pulse-aidd pile recette email etape 8`
- Step 9 – The new public pages: `pulse-aidd pile recette email etape 9`
- Step 10 – Change the e-mail address: `pulse-aidd pile recette email etape 10`
- Step 11 – Delete the account: `pulse-aidd pile recette email etape 11`
- Step 12 – « Mon compte »: `pulse-aidd pile recette email etape 12`
- Step 13 – The tests of the recipe `connexion`: `pulse-aidd pile recette email etape 13`
- Step 14 – Try locally: `pulse-aidd pile recette email etape 14`
- Step 15 – Go live: `pulse-aidd pile recette email etape 15`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: E-mails du compte

  Règle: Une adresse est confirmée par un lien reçu par e-mail avant la première connexion

    @US-XXX-1 @bout-en-bout
    Exemple: Camille s'inscrit, confirme son adresse, puis se connecte
      Étant donné aucun compte n'existe pour l'adresse de Camille
      Quand Camille s'inscrit puis clique sur le lien de l'e-mail reçu
      Alors la page affiche « Adresse vérifiée, vous pouvez vous connecter. »
      Et après sa connexion, « Mon compte » affiche « Connecté en tant que Camille Martin »

    @US-XXX-1 @integration @securite
    Exemple: Le lien confirme l'adresse sans ouvrir de session, et vaut 1 heure
      Quand Camille ouvre le lien de confirmation
      Alors aucune session n'est ouverte
      Et le lien expire 1 heure après son envoi

    @US-XXX-1 @integration @securite
    Exemple: Adresse non confirmée : la connexion est refusée et un nouvel e-mail part
      Étant donné Camille s'est inscrite sans cliquer sur le lien de confirmation
      Quand Camille se connecte avec son mot de passe
      Alors la connexion est refusée
      Et un nouvel e-mail « Confirmez votre adresse e-mail » part vers Camille

    @US-XXX-1 @unitaire
    Exemple: L'e-mail de Camille contient son lien de confirmation
      Étant donné un lien de confirmation pour Camille
      Quand l'e-mail de confirmation est préparé
      Alors son texte et son HTML contiennent ce lien

  Règle: Une inscription avec une adresse déjà prise ne révèle rien

    @US-XXX-2 @integration @securite
    Exemple: La propriétaire de l'adresse est prévenue par e-mail
      Étant donné Camille a un compte confirmé
      Quand quelqu'un s'inscrit avec l'adresse de Camille
      Alors Camille reçoit l'e-mail « Votre compte existe déjà »

  Règle: Un mot de passe oublié se remplace grâce à un lien valable 1 heure

    @US-XXX-3 @bout-en-bout
    Exemple: Camille choisit un nouveau mot de passe depuis l'e-mail reçu
      Étant donné Camille a un compte confirmé
      Quand Camille demande un lien, l'ouvre et choisit « nouveau-secret-42 »
      Alors Camille lit « Mot de passe modifié. Connectez-vous. »

    @US-XXX-3 @integration
    Exemple: Camille choisit un nouveau mot de passe et se connecte avec
      Étant donné Camille a un compte confirmé
      Quand Camille choisit « nouveau-secret-42 » avec le lien reçu
      Alors Camille se connecte avec « nouveau-secret-42 »

    @US-XXX-3 @integration @securite
    Exemple: Un lien déjà utilisé ne sert plus
      Étant donné Camille a déjà changé son mot de passe avec un lien
      Quand ce même lien sert une deuxième fois
      Alors le changement est refusé

    @US-XXX-3 @integration @securite
    Exemple: Un nouveau mot de passe paru dans une fuite est refusé
      Quand Camille choisit un mot de passe paru dans une fuite avec le lien reçu
      Alors le changement est refusé

    @US-XXX-3 @integration @securite
    Exemple: Une adresse inconnue reçoit la même réponse, sans e-mail
      Étant donné aucun compte n'existe pour « inconnu@exemple.fr »
      Quand quelqu'un demande un lien pour « inconnu@exemple.fr »
      Alors la réponse est la même que pour une adresse connue
      Et aucun e-mail ne part

  Règle: Une nouvelle adresse est confirmée par un lien, l'ancienne est prévenue

    @US-XXX-6 @bout-en-bout
    Exemple: Camille change d'adresse : le lien arrive à la nouvelle, l'alerte à l'ancienne
      Étant donné Camille est connectée
      Quand Camille demande à changer pour une nouvelle adresse puis ouvre le lien reçu à celle-ci
      Alors l'ancienne adresse reçoit « Changement de votre adresse e-mail »
      Et Camille se connecte avec la nouvelle adresse

    @US-XXX-6 @integration @securite
    Exemple: Adresse déjà prise : même réponse, aucun e-mail vers elle
      Étant donné un compte existe pour « dominique@exemple.fr »
      Quand Camille demande à changer pour « dominique@exemple.fr »
      Alors la réponse est la même que pour une adresse libre
      Et aucun e-mail ne part vers « dominique@exemple.fr »

  Règle: Un compte se supprime après confirmation par un lien reçu par e-mail

    @US-XXX-7 @bout-en-bout
    Exemple: Camille supprime son compte
      Étant donné Camille est connectée
      Quand Camille demande la suppression, ouvre le lien reçu et confirme
      Alors la page affiche « Votre compte et vos données sont effacés. »
      Et la connexion avec son ancienne adresse est refusée

    @US-XXX-7 @integration @securite
    Exemple: Un lien inventé ne supprime rien
      Quand quelqu'un confirme la suppression avec un jeton inventé
      Alors le compte reste en place

    @US-XXX-7 @integration @securite
    Exemple: Le lien reçu par Camille ne supprime pas le compte de Léo
      Étant donné Camille a demandé la suppression de son compte
      Quand Léo, connecté, confirme avec le lien reçu par Camille
      Alors la confirmation est refusée
      Et les comptes de Camille et de Léo restent en place

  Règle: Un nom saisi s'affiche comme du texte dans l'e-mail

    @US-XXX-4 @unitaire @securite
    Exemple: Un nom contenant du HTML est neutralisé
      Étant donné une personne nommée « <img src=x onerror=alert(1)> »
      Quand l'e-mail de mot de passe oublié est préparé
      Alors le HTML de l'e-mail affiche ce nom comme du texte

    @US-XXX-4 @unitaire @securite
    Exemple: L'e-mail de confirmation ne reprend aucun texte saisi par la personne qui s'inscrit
      Étant donné quelqu'un s'inscrit avec l'adresse d'une autre personne et un nom de son choix
      Quand l'e-mail de confirmation est préparé
      Alors il commence par « Bonjour, » sans ce nom

  Règle: Une panne du serveur d'e-mail est signalée comme une panne de service

    @US-XXX-5 @unitaire
    Exemple: L'échec de l'envoi lève une erreur de service « email » sans l'adresse
      Étant donné le serveur d'e-mail refuse l'adresse de Camille
      Quand l'application envoie un e-mail à Camille
      Alors une erreur de service « email » est levée
      Et ni son message ni sa cause ne contiennent l'adresse de Camille
```

## Ready plan tasks

- [ ] **Tn – Les contenus des e-mails du compte** · US-XXX
  - Objectif : les e-mails du compte (confirmation, mot de passe, adresse, suppression) sont prêts à partir
  - Dépend de : la tâche « Envoyer des e-mails » de la recette `envoi-email`
  - Fichiers : à créer : `src/core/compte/emails-compte.rules.ts`, `src/core/compte/__tests__/emails-compte.rules.test.ts`
  - Vérification : US-XXX critères 1, 4 et 5 – `npm test` passe
  - Tests : « L'e-mail de Camille contient son lien de confirmation » (unitaire) ; « Un nom contenant du HTML est neutralisé » (unitaire) ; « L'échec de l'envoi lève une erreur de service « email » sans l'adresse » (transport, recette `envoi-email`)
  - Action manuelle : lancer Mailpit
- [ ] **Tn+1 – Confirmer l'adresse à l'inscription** · US-XXX
  - Objectif : une personne confirme son adresse par e-mail avant sa première connexion
  - Dépend de : Tn
  - Fichiers : à modifier : `src/adapters/auth/auth.adapter.ts`, `src/features/compte/actions/inscrire.action.ts`, `src/features/compte/actions/connecter.action.ts`, `src/features/compte/components/sections/formulaire-inscription.tsx`, `src/features/compte/components/containers/inscription.container.tsx`, `src/adapters/auth/__tests__/auth.adapter.test.ts`, `e2e/aides/connexion.ts` · à créer : `src/adapters/auth/__tests__/auth-email.test.ts`, `src/features/compte/components/containers/adresse-verifiee.container.tsx`, `app/(public)/adresse-verifiee/page.tsx`
  - Vérification : US-XXX critères 1 et 2 – s'inscrire, ouvrir l'e-mail dans Mailpit, cliquer : « Adresse vérifiée, vous pouvez vous connecter » s'affiche ; se connecter
  - Tests : « Adresse non confirmée : la connexion est refusée… », « Le lien confirme l'adresse sans ouvrir de session… », « La propriétaire de l'adresse est prévenue par e-mail » (intégration)
  - Attention : les comptes créés avant cette tâche n'ont pas d'adresse confirmée ; les supprimer de la base de développement ; adapter `e2e/aides/connexion.ts` dans cette tâche (`pulse-aidd pile recette email tests`), sinon les parcours existants échouent à la connexion
- [ ] **Tn+2 – Remplacer un mot de passe oublié** · US-XXX
  - Objectif : une personne qui a oublié son mot de passe en choisit un nouveau
  - Dépend de : Tn+1
  - Fichiers : à modifier : `src/features/compte/schemas/compte.schema.ts`, `src/features/compte/components/sections/formulaire-connexion.tsx` · à créer : `src/features/compte/actions/demander-nouveau-mot-de-passe.action.ts`, `src/features/compte/actions/choisir-nouveau-mot-de-passe.action.ts`, `src/features/compte/components/sections/formulaire-mot-de-passe-oublie.tsx`, `src/features/compte/components/sections/formulaire-nouveau-mot-de-passe.tsx`, `src/features/compte/components/containers/mot-de-passe-oublie.container.tsx`, `src/features/compte/components/containers/nouveau-mot-de-passe.container.tsx`, `src/features/compte/components/containers/lien-mot-de-passe.container.tsx`, `app/(public)/mot-de-passe-oublie/page.tsx`, `app/(public)/nouveau-mot-de-passe/page.tsx`
  - Vérification : US-XXX critère 3 – demander un lien, l'ouvrir depuis Mailpit, choisir un mot de passe, se connecter avec
  - Tests : « Camille choisit un nouveau mot de passe et se connecte avec », « Un lien déjà utilisé ne sert plus », « Une adresse inconnue reçoit la même réponse, sans e-mail » (intégration)
  - Attention : les sections reçoivent tout par props, les containers appellent `useAction` ; le jeton va au container, pas au formulaire
- [ ] **Tn+3 – Changer d'adresse et supprimer son compte** · US-XXX
  - Objectif : depuis « Mon compte », la personne change d'adresse (lien à la nouvelle, alerte à l'ancienne) et supprime son compte après confirmation par e-mail
  - Dépend de : Tn+2
  - Fichiers : à créer : `src/features/compte/actions/changer-adresse-email.action.ts`, `demander-suppression-compte.action.ts`, `confirmer-suppression-compte.action.ts`, `src/features/compte/components/sections/formulaire-adresse.tsx`, `suppression-compte.tsx`, `confirmation-suppression.tsx`, `src/features/compte/components/containers/changement-adresse.container.tsx`, `suppression-compte.container.tsx`, `confirmation-suppression.container.tsx`, `lien-suppression.container.tsx`, `app/(connecte)/compte/supprimer/page.tsx`, `app/(public)/compte-supprime/page.tsx` · à modifier : `src/features/compte/components/containers/compte.container.tsx`
  - Vérification : US-XXX critères 6 et 7 – les deux parcours à la main, avec Mailpit
  - Tests : « Adresse déjà prise : même réponse… », « Un lien inventé ne supprime rien », « Le lien reçu par Camille ne supprime pas le compte de Léo » (intégration)
  - Attention : chaque table métier qui appartient à une personne référence `user.id` avec `onDelete: "cascade"` : ses lignes partent avec le compte
- [ ] **Tn+4 – Parcours de bout en bout avec Mailpit** · US-XXX
  - Objectif : les parcours avec e-mail sont vérifiés automatiquement
  - Dépend de : Tn+3
  - Fichiers : à créer : `e2e/email.spec.ts`
  - Vérification : US-XXX critères 1, 3, 6 et 7 – Mailpit lancé, `npm run test:e2e` passe
  - Tests : « Camille s'inscrit, confirme son adresse, puis se connecte », « Camille choisit un nouveau mot de passe depuis l'e-mail reçu », « Camille change d'adresse… », « Camille supprime son compte » (bout en bout)
- [ ] **Tn+5 – Envoyer les e-mails du site en ligne** · US-XXX
  - Objectif : le site en ligne envoie de vrais e-mails
  - Dépend de : Tn+4
  - Fichiers : aucun
  - Vérification : US-XXX critère 1 – s'inscrire sur le site en ligne avec sa propre adresse : l'e-mail arrive
  - Action manuelle : vérifier que les variables de la recette `envoi-email` sont saisies chez l'hébergeur (sa tâche « Envoyer les e-mails du site en ligne »), puis redéployer

## Tests
Test code: `pulse-aidd pile recette email tests`
## Security points

- **S1, S2 – Secrets and client-side keys**: those of the mail server, handled by the recipe `envoi-email`.
- **S5 – Input validation**: each form goes through a Zod schema in its action. `disabledPaths` closes every better-auth HTTP write address (link, password, address, deletion); only the two links received by e-mail stay open.
- **S6 – Display without injection**: each value inserted in the HTML of an e-mail goes through `echapperHtml`, in `EmailsCompte`.
- **S9 – Personal data**: log and SMTP errors without address, subject or link (the link contains a token): recipe `envoi-email`. The address confirmation e-mail goes to an unproven address, so it leaves out the entered name: nobody can have their text carried by the site's domain.
- **S10 – Abuse and costs**: sign-up and forgotten password send e-mails at a stranger's request; address change and deletion, at a logged-in user's. Apply the recipe `limite` before opening to the public.
- **S11 – Error messages**: sign-up, forgotten password and address change give the same answer whether or not an account exists; the e-mail is sent after the response (`after()`). A refused login is logged with its reason, without the address.
- Short links: 1 hour for address confirmation, password and deletion; the password and deletion links work once. The confirmation link opens no session. A new password closes the other sessions.
- **Account deletion**: the link's token is bound to the account that requested it: presented by another session, it is refused (`INVALID_TOKEN`). The database erases sessions, accounts and the rows of each business table linked to `user.id` in cascade.
- **S5 – Return addresses of the links**: better-auth checks the `callbackURL` of the address confirmation and password links: a path of the site, or an address in `trustedOrigins` (`BETTER_AUTH_URL`); any other site is refused (`INVALID_CALLBACK_URL`), as are the paths `//…` and `/\…`.

## Known pitfalls

- **Mail server** (port, application password, spam): pitfalls of the recipe `envoi-email`.
- **Mailpit off**: the sending fails silently on screen (better-auth logs « Failed to run background task », with the transport's `ErreurService`). Start `mailpit` before `npm run dev` and before `npm run test:e2e`.
- **Accounts created before the recipe**: their address is not confirmed; they can no longer log in. In development, delete them. Online, logging in sends them a confirmation e-mail (`sendOnSignIn`).
- **`authClient.requestPasswordReset`, `changeEmail` or `deleteUser` answers 404**: `disabledPaths` closes these addresses. Use the actions of `src/features/compte/actions/`.
- **Business table data left after a deletion**: its `utilisateurId` column must reference `user.id` with `onDelete: "cascade"` (recipe `connexion`, step 2). A file stored elsewhere (S3 service or server folder, recipe `fichiers`) must be erased by `user.deleteUser.beforeDelete`.
- **`after()` outside a request**: `tacheDeFond` stays absent from `creerAuth` in tests; only `getAuth()` provides it.
- **`npm run check` reports `noRestrictedImports` in `src/core/compte/`**: the e-mail contents (`EmailsCompte`) import only `src/core/`: not Next, Nodemailer or `@src/lib`.
- **Languages**: if the recipe `langues` is applied, the new pages go under `app/[locale]/(public)/` (and `app/[locale]/(connecte)/`), and their `PageProps` takes the key `"/[locale]/…"`.

## Sources

- better-auth 1.7.25, package types and code (read on 2026-11-16): `@better-auth/core/dist/types/init-options.d.mts` (`emailVerification`, `autoSignInAfterVerification`, `emailAndPassword`, `onExistingUserSignUp`, `user.changeEmail`, `user.deleteUser`, `advanced.backgroundTasks`); `better-auth/dist/api/routes/update-user.mjs` (`/change-email`: address already taken → `status: true` without e-mail; `/delete-user`: token `delete-account-…`, `sendDeleteAccountVerification` receives `token`); `email-verification.mjs` (`change-email-verification`: the address changes on the click; `?error=` added to `callbackURL`); `dispatch.mjs` (`hooks.after` sees `ctx.context.session` and `returned`); `better-auth/dist/api/routes/password.mjs` (`/request-password-reset`, `/reset-password/:token` which redirects to `?token=` or `?error=INVALID_TOKEN`); `sign-up.mjs` (same answer for an address already taken when `requireEmailVerification` is on); `api/index.mjs` (`disabledPaths`: exact path)
- Next.js 16.4, bundled documentation: `01-app/03-api-reference/04-functions/after.md`; `01-app/01-getting-started/08-caching.md` (reading `searchParams` under `<Suspense>`)
- Mail server, Nodemailer, Mailpit and providers: sources of the recipe `envoi-email`.

## Points to check

- The end-to-end tests with Mailpit itself.
- Sending on Vercel through `after()` and a provider's real SMTP server (recipe `envoi-email`): observe at task Tn+5 the reception, and Vercel logs without « Failed to run background task ».
