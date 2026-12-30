# Recipe: paiement

> When to use: a signed-in user pays a fixed amount (access, product, appointment) on the Stripe payment page, in test mode.

## Prerequisites

- The pack skeleton is in place (`pulse-aidd pile squelette`): `src/db/db-client.ts` (`getDb()`, type `Db`), `src/config/env.ts` (object `env`, t3 env), `src/core/shared/result.ts` (`Result`, `ok()`, `echec()`), `src/lib/errors/{erreur-service,reponse-erreur}.ts`, `src/lib/logger.ts`, `tests/helpers/base-de-test.ts` (`creerBaseDeTest()`).
- The recipe `connexion` is applied (`pulse-aidd pile recette connexion`): `utilisateurConnecte()`, `actionConnectee` (`ctx.utilisateur` = `{ id, nom, email }`), the table `user`, the group `app/(connecte)/`, `proxy.ts` and the variable `BETTER_AUTH_URL`.
- The recipe `liste` provides `formaterMontant()` in `src/lib/helpers/format/format.ts`; without it, add this function (step 9).
- Package to install: `npm install stripe` (latest version; recipe verified with 23.0.0, which pins the API version `2026-09-30.endive` and requires Node.js 20 or later). For the tests: `vitest` and `@electric-sql/pglite`, already in the skeleton.
- A Stripe account, used **in test mode (sandbox)**: no real card, no real money.
- The Stripe CLI, to receive webhooks locally: `npm install -g @stripe/cli`, then `stripe login` (the browser opens to link the CLI to the account).
- **Switching to live mode is the user's decision**: Stripe account activation (identity, bank account), production keys, terms of sale, legal notice. The recipe stops at test mode.

## Environment variables

| Name | Role | Where to find it |
|---|---|---|
| `STRIPE_SECRET_KEY` | Test mode secret key (starts with `sk_test_`) | Stripe dashboard → « Développeurs » → « Clés API » (`VOTRE_CLE_ICI`) |
| `STRIPE_WEBHOOK_SECRET` | Webhook signing secret (starts with `whsec_`) | Locally: shown by `stripe listen`. Online: page of the webhook destination |

`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is not needed: Stripe hosts the payment page and the browser reaches it by a redirect. It is used only if a card form is embedded in the site.

Add these lines in `server: { … }` of `src/config/env.ts`:

<!-- ajout: src/config/env.ts après: server: { -->
```ts
    STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
```

For the tests that check validation, add test values in `VARIABLES_VALIDES` of `tests/helpers/env-de-test.ts` (skeleton helper):

<!-- ajout: tests/helpers/env-de-test.ts après: export const VARIABLES_VALIDES: Record<string, string> = { -->
```ts
  STRIPE_SECRET_KEY: "sk_test_cle-de-test",
  STRIPE_WEBHOOK_SECRET: "whsec_secret-de-test",
```

Add both names, **without a value**, to `.env.example`:

<!-- ajout: .env.example -->
```
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
```

## Created or modified files

| File | Role |
|---|---|
| `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts` (modified) | The two Stripe variables |
| `src/core/paiement/commande.entity.ts` | Class `Commande` (and `CommandeVue`), statuses, offer, payment event, confirmation result |
| `src/core/paiement/paiement.errors.ts` | Codes of the expected errors (invalid signature, offer already paid) |
| `src/core/paiement/commande-repository.port.ts` | Interface `CommandeRepository`: what the use cases expect from the database |
| `src/core/paiement/passerelle-paiement.port.ts` | Interface `PasserellePaiement`: what the use cases expect from Stripe |
| `src/core/paiement/use-cases/ouvrir-paiement.use-case.ts` | Class `OuvrirPaiement`: creates the order, opens the payment page, links the two |
| `src/core/paiement/use-cases/confirmer-paiement.use-case.ts` | Class `ConfirmerPaiement`: accepts only a collected payment, once per event |
| `src/db/paiement/commande.table.ts`, `src/db/paiement/evenement-stripe.table.ts` | Tables `commande` and `evenement_stripe` |
| `drizzle/<numéro>_<nom>.sql` | Generated migration |
| `src/db/paiement/commande.repository.ts` | Class `DrizzleCommandeRepository` (database received through the constructor): writes, read, ownership condition |
| `src/adapters/payment/payment.adapter.ts` | Class `StripePaiementAdapter` (keys received through the constructor): Stripe client, payment session, signature check, failures as `ErreurService` |
| `src/features/paiement/constants/offre.ts` | Label and price, on the server |
| `src/features/paiement/actions/payer.action.ts` | Action `payerAction`: assembles `OuvrirPaiement` with its repository and its adapter |
| `src/features/paiement/webhooks/stripe-paiement.webhook.ts` | Receives the Stripe message, checks the signature, triggers `ConfirmerPaiement` |
| `src/features/paiement/queries/commande-par-session.query.ts` | The user's order for a session, as plain data (`server-only`) |
| `src/features/paiement/components/sections/bouton-payer.tsx`, `statut-paiement.tsx` | Button « Payer » and message of the page « Merci » (props) |
| `src/features/paiement/components/containers/bouton-payer.container.tsx` | Connects the action `payerAction` |
| `src/features/paiement/components/containers/offre-paiement.container.tsx` | Reads the session (restricted page), then renders the button |
| `src/features/paiement/components/containers/statut-paiement.container.tsx` | Reads the session and the order |
| `app/api/stripe/webhook/route.ts` | Receives the webhooks (delegates to `features/paiement/webhooks/`) |
| `app/(connecte)/paiement/page.tsx`, `app/(connecte)/paiement/merci/page.tsx` | Pages « Paiement » and « Merci » |
| `src/lib/helpers/format/format.ts` (without the recipe `liste`) | `formaterMontant()` |
| `proxy.ts` (modified) | `"/paiement/:path*"` in the `matcher` |
| `next.config.ts` (modified) | `"/paiement/:path*"` in `cheminsPrives` (no cache) |
| `tests/securite.test.ts` (modified) | Webhook route in `ROUTES_SANS_ORIGINE` |
| `src/core/paiement/use-cases/__tests__/ouvrir-paiement.use-case.test.ts`, `confirmer-paiement.use-case.test.ts` | Unit tests of the use cases (doubles that implement the interfaces) |
| `src/adapters/payment/__tests__/payment.adapter.test.ts` | Tests of `StripePaiementAdapter` (Stripe doubled, real signatures) |
| `src/db/paiement/__tests__/commande.repository.test.ts` | Integration tests on the test database |
| `src/features/paiement/webhooks/__tests__/stripe-paiement.webhook.test.ts` | Webhook tests (responses, log) |

## Steps

<!-- commande: npm install stripe -->

The path:

1. The user clicks « Payer 19,00 € ». The action `payerAction` (through `OuvrirPaiement`) creates an `en_attente` order, then a Stripe Checkout session, and redirects to the Stripe page.
2. After the payment, Stripe sends the user back to `/paiement/merci`, **and** sends a signed webhook to `/api/stripe/webhook`.
3. The webhook checks the signature, then `ConfirmerPaiement` records the event identifier (once only) and moves the order to `payee`. **Only the webhook decides that an order is paid**: the page « Merci » only reads the status.

The domain is named `paiement`: `src/core/paiement/` (rules and ports), `src/db/paiement/` (database storage), `src/features/paiement/` (action, webhook, screen). The Stripe service lives in `src/adapters/payment/` (class `StripePaiementAdapter`). The Route Handler `app/api/stripe/webhook/route.ts` stays thin: it passes the request to the feature's webhook (architecture.md §7).

- Step 1 – The variables: `pulse-aidd pile recette paiement etape 1`
- Step 2 – The business core: entity, error and ports: `pulse-aidd pile recette paiement etape 2`
- Step 3 – The use cases: `pulse-aidd pile recette paiement etape 3`
- Step 4 – The tables and their migration: `pulse-aidd pile recette paiement etape 4`
- Step 5 – The repository: `pulse-aidd pile recette paiement etape 5`
- Step 6 – The payment adapter: `pulse-aidd pile recette paiement etape 6`
- Step 7 – The offer and the action that opens the payment: `pulse-aidd pile recette paiement etape 7`
- Step 8 – The webhook: `pulse-aidd pile recette paiement etape 8`
- Step 9 – The screens: `pulse-aidd pile recette paiement etape 9`
- Step 10 – The redirect to sign-in: `pulse-aidd pile recette paiement etape 10`
- Step 11 – Receive webhooks locally: `pulse-aidd pile recette paiement etape 11`
- Step 12 – Pay with the test cards: `pulse-aidd pile recette paiement etape 12`
- Step 13 – Go live (still in test mode): `pulse-aidd pile recette paiement etape 13`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Paiement

  Règle: Un paiement confirmé par Stripe marque la commande payée, une seule fois

    @US-XXX-1 @integration
    Exemple: Paiement de 19 € confirmé : la commande de Camille est payée
      Étant donné Camille a une commande de 19 € en attente
      Quand Stripe confirme le paiement de 19 €
      Alors la commande de Camille est payée

    @US-XXX-1 @unitaire
    Exemple: Un paiement encaissé est transmis aux commandes
      Étant donné Stripe annonce un paiement encaissé
      Quand le serveur traite l'événement
      Alors la confirmation est transmise aux commandes

    @US-XXX-1 @unitaire
    Exemple: Un événement sans paiement encaissé est ignoré
      Étant donné Stripe annonce un événement sans paiement encaissé
      Quand le serveur traite l'événement
      Alors rien n'est transmis aux commandes

    @US-XXX-1 @manuel
    Exemple: Camille paie avec la carte de test 4242 et voit la confirmation
      Étant donné Camille est connectée, en mode test
      Quand Camille paie 19 € avec la carte 4242 4242 4242 4242
      Alors Camille lit « Paiement reçu : « Accès complet » est activé. »

    @US-XXX-2 @integration @securite
    Exemple: Le même événement reçu deux fois est traité une seule fois
      Étant donné Camille a une commande de 19 € en attente
      Quand Stripe envoie deux fois la même confirmation
      Alors la confirmation est traitée une fois, puis reconnue comme déjà traitée

  Règle: Le montant payé doit être celui de la commande

    @US-XXX-3 @integration @securite
    Exemple: Un montant différent de la commande laisse la commande en attente
      Étant donné Camille a une commande de 19 € en attente
      Quand Stripe confirme un paiement de 1 €
      Alors la commande de Camille reste en attente

    @US-XXX-3 @integration @securite
    Exemple: Le bon montant dans une autre devise laisse la commande en attente
      Étant donné Camille a une commande de 19 € en attente
      Quand Stripe confirme un paiement de 1 900 yens
      Alors la commande de Camille reste en attente

  Règle: Seuls les messages signés par Stripe sont acceptés

    @US-XXX-4 @unitaire @securite
    Exemple: Un message correctement signé est accepté
      Étant donné un message signé avec le secret du webhook
      Quand le message arrive sur le webhook
      Alors le webhook répond 200

    @US-XXX-4 @unitaire @securite
    Exemple: Un message à la signature fausse est refusé
      Étant donné un message signé avec un autre secret
      Quand le message arrive sur le webhook
      Alors le webhook répond 400

    @US-XXX-4 @unitaire @securite
    Exemple: Un corps modifié après la signature est refusé
      Étant donné un message signé avec le secret du webhook
      Et son contenu est modifié après la signature
      Quand le serveur vérifie le message
      Alors le message est refusé

    @US-XXX-4 @unitaire @securite
    Exemple: Un message sans signature est refusé
      Étant donné un message sans en-tête de signature
      Quand le message arrive sur le webhook
      Alors le webhook répond 400

    @US-XXX-4 @unitaire @securite
    Exemple: Un message refusé n'écrit ni son contenu ni sa signature dans le journal
      Étant donné un message signé avec un autre secret, qui contient l'adresse de Camille
      Quand le message arrive sur le webhook
      Alors le journal note seulement « signature invalide »
      Et le journal ne contient ni l'adresse de Camille ni la signature

  Règle: Seul un paiement encaissé confirme la commande

    @US-XXX-8 @unitaire
    Exemple: Un paiement différé (non payé) ne confirme rien
      Étant donné Stripe annonce une session terminée dont le paiement n'est pas encore encaissé
      Quand le serveur lit le message
      Alors aucune confirmation n'en sort

    @US-XXX-8 @unitaire
    Exemple: Le paiement différé réussi confirme la commande
      Étant donné Stripe annonce un paiement différé réussi
      Quand le serveur lit le message
      Alors la confirmation porte la commande de Camille et le montant payé

    @US-XXX-8 @unitaire
    Exemple: Un autre type d'événement ne confirme rien
      Étant donné Stripe envoie un événement d'un autre type
      Quand le serveur lit le message
      Alors aucune confirmation n'en sort

  Règle: La page de paiement s'ouvre avec le prix du serveur

    @US-XXX-6 @unitaire
    Exemple: Camille ouvre le paiement : sa commande est reliée à la session Stripe
      Étant donné Camille est connectée
      Quand Camille ouvre le paiement
      Alors sa commande est créée et reliée à la session de paiement
      Et Camille reçoit l'adresse de la page de Stripe

    @US-XXX-6 @unitaire
    Exemple: La session est ouverte avec le prix du serveur et l'adresse de retour de Stripe
      Étant donné l'offre « Accès complet » à 19 €
      Quand le serveur ouvre la session de paiement
      Alors la session porte le prix de l'offre et la commande
      Et l'adresse de retour reçoit l'identifiant de la session

  Règle: Une panne est signalée sans secret ni donnée personnelle

    @US-XXX-7 @unitaire @securite
    Exemple: Un refus de Stripe lève une erreur de service « paiement » sans donnée personnelle
      Étant donné Stripe refuse la création de la session avec un message qui cite l'adresse de Camille
      Quand le serveur ouvre la session de paiement
      Alors une erreur de service « paiement » est levée
      Et son message et sa cause ne contiennent ni l'adresse de Camille ni la clé secrète

    @US-XXX-7 @unitaire
    Exemple: Une session sans adresse de paiement est une panne de service
      Étant donné Stripe répond sans adresse de paiement
      Quand le serveur ouvre la session de paiement
      Alors une erreur de service « paiement » est levée

    @US-XXX-7 @unitaire @securite
    Exemple: Une panne de la base répond 500 avec un message générique, et Stripe renverra le message
      Étant donné un message correctement signé
      Et la base est en panne
      Quand le message arrive sur le webhook
      Alors le webhook répond 500 avec un message générique

  Règle: Une personne accède seulement à ses propres commandes

    @US-XXX-9 @integration
    Exemple: Camille retrouve sa commande par la session de paiement
      Étant donné Camille a une commande reliée à une session de paiement
      Quand Camille ouvre la page « Merci » de cette session
      Alors la commande est trouvée

    @US-XXX-9 @integration @securite
    Exemple: Léo ne voit pas la commande de Camille
      Étant donné Camille a une commande reliée à une session de paiement
      Quand Léo ouvre la page « Merci » de cette session
      Alors la commande est introuvable

    @US-XXX-9 @integration @securite
    Exemple: Léo ne peut pas relier sa session à la commande de Camille
      Étant donné Camille a une commande reliée à une session de paiement
      Quand Léo essaie de relier sa propre session à cette commande
      Alors la session de la commande de Camille reste la sienne

  Règle: Une offre n'est jamais payée deux fois

    @US-XXX-10 @unitaire @securite
    Exemple: Deux onglets : la page de paiement encore ouverte est rendue
      Étant donné Camille a ouvert la page de paiement dans un onglet
      Quand Camille clique sur « Payer » dans un second onglet
      Alors la même page de paiement s'ouvre, et une seule commande est en attente

    @US-XXX-10 @unitaire @securite
    Exemple: Offre déjà payée : refusée
      Étant donné Camille a déjà payé « Accès complet »
      Quand Camille clique de nouveau sur « Payer »
      Alors Camille lit « Vous avez déjà payé cette offre. » et aucune page de paiement ne s'ouvre

  Règle: Une carte refusée ne débloque rien

    @US-XXX-5 @manuel
    Exemple: Carte refusée : la commande reste en attente
      Étant donné Camille est connectée, en mode test
      Quand Camille paie avec la carte 4000 0000 0000 0002
      Alors Stripe affiche un refus et la commande de Camille reste en attente
```

## Ready plan tasks

> US terminée quand : une personne connectée paie sur la page de Stripe (mode test), sa commande passe « payée » grâce au webhook signé, une seule fois, et personne d'autre ne voit sa commande.

- [ ] **Tn – Enregistrer les commandes** · US-XXX
  - Objectif : la base garde les commandes et les événements Stripe déjà traités
  - Dépend de : —
  - Fichiers : à créer : `src/core/paiement/commande.entity.ts`, `paiement.errors.ts`, `commande-repository.port.ts`, `src/db/paiement/commande.table.ts`, `evenement-stripe.table.ts`, `commande.repository.ts`, `src/db/paiement/__tests__/commande.repository.test.ts`, migration dans `drizzle/` · à modifier : `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts`
  - Vérification : US-XXX critères 1 à 3 et 9 – `npm test` passe ; `npm run db:migrate` crée les tables `commande` et `evenement_stripe`
  - Tests : « Paiement de 19 € confirmé… », « Le même événement reçu deux fois… », « Un montant différent… », « Léo ne voit pas la commande de Camille » (intégration)
  - Action manuelle : créer le compte Stripe, rester en mode test, copier la clé secrète de test dans `.env`
- [ ] **Tn+1 – Payer sur la page de Stripe** · US-XXX
  - Objectif : une personne connectée clique sur « Payer » et arrive sur la page de paiement de Stripe
  - Dépend de : Tn
  - Fichiers : à créer : `src/core/paiement/passerelle-paiement.port.ts`, `src/core/paiement/use-cases/ouvrir-paiement.use-case.ts`, `src/adapters/payment/payment.adapter.ts`, `src/features/paiement/constants/offre.ts`, `actions/payer.action.ts`, `components/sections/bouton-payer.tsx`, `components/containers/bouton-payer.container.tsx`, `components/containers/offre-paiement.container.tsx`, `app/(connecte)/paiement/page.tsx`, `src/core/paiement/use-cases/__tests__/ouvrir-paiement.use-case.test.ts`, `src/adapters/payment/__tests__/payment.adapter.test.ts`, `src/lib/helpers/format/format.ts` (sans la recette `liste`) · à modifier : `proxy.ts`, `next.config.ts`
  - Vérification : US-XXX critères 6, 7 et 10 – « Payer 19,00 € » ouvre la page Stripe avec « Accès complet » et 19,00 €
  - Tests : « Camille ouvre le paiement… », « Deux onglets… », « Offre déjà payée… », « La session est ouverte avec le prix du serveur… », « Un refus de Stripe lève une erreur de service « paiement »… » (unitaires) ; le parcours Stripe se vérifie à la main (« Camille paie avec la carte de test 4242… »)
- [ ] **Tn+2 – Confirmer le paiement par webhook** · US-XXX
  - Objectif : un paiement réussi passe la commande en « payée », une seule fois, et la page « Merci » l'affiche
  - Dépend de : Tn+1
  - Fichiers : à créer : `src/core/paiement/use-cases/confirmer-paiement.use-case.ts`, `src/features/paiement/webhooks/stripe-paiement.webhook.ts`, `queries/commande-par-session.query.ts`, `components/sections/statut-paiement.tsx`, `components/containers/statut-paiement.container.tsx`, `app/api/stripe/webhook/route.ts`, `app/(connecte)/paiement/merci/page.tsx`, `src/core/paiement/use-cases/__tests__/confirmer-paiement.use-case.test.ts`, `src/features/paiement/webhooks/__tests__/stripe-paiement.webhook.test.ts` · à modifier : `tests/securite.test.ts`
  - Vérification : US-XXX critères 1 à 5, 7 et 8 – avec `stripe listen`, payer avec 4242 : « Paiement reçu » ; avec 4000 0000 0000 0002 : refus, commande en attente
  - Tests : « Un message correctement signé est accepté », « Un message à la signature fausse est refusé », « Un message refusé n'écrit ni son contenu ni sa signature dans le journal », « Une panne de la base répond 500… », « Un paiement encaissé est transmis aux commandes », « Un événement sans paiement encaissé est ignoré » (unitaires, doublures) ; « Un paiement différé (non payé) ne confirme rien » (unitaire)
  - Attention : lire le corps avec `lireCorpsBorne` avant toute autre lecture ; un `JSON.parse` puis `JSON.stringify` casse la signature
  - Action manuelle : lancer `stripe listen` et copier le secret `whsec_…` dans `.env`
- [ ] **Tn+3 – Recevoir les paiements de test sur le site en ligne** · US-XXX
  - Objectif : le site en ligne confirme les paiements de test
  - Dépend de : Tn+2
  - Fichiers : aucun
  - Vérification : US-XXX critère 1 – payer avec 4242 sur le site en ligne : « Paiement reçu »
  - Action manuelle : créer la destination de webhook dans Stripe ; saisir `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` chez l'hébergeur (Vercel, ou `.env` du serveur) ; redéployer

## Tests
Test code: `pulse-aidd pile recette paiement tests`
## Security points

- **S1, S2 – Secrets**: `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` stay on the server (`server-only`, without `NEXT_PUBLIC_`). Stripe failures come out without secret or personal data (step 6).
- **S3, S4 – Access**: `payerAction` is a signed-in action; the order carries `utilisateurId` from the session; the repository filters by `utilisateurId`; the page « Merci » reads only an order of the signed-in user.
- **S5 – Validation**: the price comes from `OFFRE`, on the server; the webhook compares the paid amount (`amount_total`) and its currency (`currency`) with those of the order. Return addresses: step 7.
- **S10 – Duplicates and abuse**: paying twice is prevented (step 3); each event is processed once (its identifier is the primary key of `evenement_stripe`, written in the same transaction as the update), and only an `en_attente` order moves to `payee`. With the recipe `limite`, payment openings are bounded per account (step 7 of `limite`).
- **S11 – Error messages**: a badly signed webhook receives « Signature invalide. », without detail; the log receives neither the body nor the signature. A failure answers with a generic message (step 8).

## Known pitfalls

- **« Paiement en cours de confirmation » stays displayed locally**: `stripe listen` must run during the payment.
- **Duplicate or out-of-order events**: Stripe can resend an event (up to three days in live mode, three times within a few hours in a sandbox) and does not guarantee the order.
- **Delayed payments** (direct debit, transfer): `checkout.session.completed` arrives with `payment_status` at `unpaid`; the order moves to `payee` on the event `checkout.session.async_payment_succeeded`.
- **`payment_method_types`**: removed from session creation in stripe 23. Payment methods are set in the Stripe dashboard.
- **Both Stripe variables become mandatory**: `env` validates them at load. Fill them in `.env` before building or starting the site (a dummy value starting with `sk_` and `whsec_` is enough as long as no payment is tried, even in test mode). Verification build without them (CI): `SKIP_ENV_VALIDATION=1 npm run build`.
- **Lone "en_attente" order**: if Stripe fails after the order is created, the row stays "en_attente", without a session. It is invisible to the user and never moves to "payee"; a cleanup task can delete it later.
- **Event ignored, then resent**: an event whose amount does not match is recorded as received, the order stays "en_attente". If Stripe resends it, the answer is "deja_traite": the order does not change. Fix the cause (amount, order), then start a **new** payment.
- **Languages**: with the recipe `langues`, `success_url` and `cancel_url` stay the French addresses (without prefix), always valid; the pages go under `app/[locale]/(connecte)/paiement/` and `app/api/stripe/` stays in place.

## Sources

- stripe 23.0.0, installed package: `CHANGELOG.md` (API version `2026-09-30.endive`, removal of `payment_method_types`, Node.js 20); `README.md` (client created on demand); `esm/Webhooks.d.ts` (`constructEvent`, `generateTestHeaderString`)
- Stripe: https://docs.stripe.com/checkout/fulfillment?payment-ui=stripe-hosted (events, `payment_status`, single processing, `{CHECKOUT_SESSION_ID}`); https://docs.stripe.com/webhooks (duplicates, order, retries); https://docs.stripe.com/testing (cards); https://docs.stripe.com/stripe-cli/install (`npm install -g @stripe/cli`)
- Next.js 16.4, bundled documentation: `01-app/03-api-reference/03-file-conventions/route.md` ("Webhooks", `request.text()`); `01-app/01-getting-started/15-route-handlers.md`
- next-safe-action 8.7.3: `dist/hooks.d.mts` (`useAction`, `hasNavigated`)

## Points to check

- A complete payment with a real Stripe account in test mode (`stripe listen`, card 4242): never run.
- The action `payerAction`, called by `useAction`, ends with `redirect()` to an external address (Stripe): check that the browser reaches the payment page and that `hasNavigated` keeps the button blocked.
- Stripe's wait before redirecting to `success_url` (up to 10 seconds to let the webhook answer, per the Stripe documentation; immediate with `stripe listen`).
