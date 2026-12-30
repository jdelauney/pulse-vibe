# Recipe: formulaire-public

> When to use: a form open without login (contact, quote, newsletter) must slow down robots and bursts of submissions.

## Prerequisites

- Recipe `limite` applied (`pulse-aidd pile recette limite`): `exigerLimite` and `NomLimite` of `src/lib/limite.ts`.
- Skeleton packages: `next-safe-action`, `zod`, `@tanstack/react-form`, `sonner`. If one is missing, install its latest version: `npm install <paquet>`.
- For the contact example: the shadcn text area, `npx shadcn@latest add textarea`.
- Turnstile option: a Cloudflare account (free plan) and a widget created in **Turnstile**, for the site's domain and `localhost`.
- To run by hand: end-to-end tests (`e2e/formulaire-public.spec.ts`, and `e2e/turnstile.spec.ts` with Cloudflare's test keys).

## Environment variables

| Name | Role |
|---|---|
| `FORMULAIRE_SECRET` | Signs the forms' delay token (32 characters at least, generated: `pulse-aidd secrets generer FORMULAIRE_SECRET`) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile option: the widget's site key, public (it appears in the page) |
| `TURNSTILE_SECRET_KEY` | Turnstile option: the widget's secret key, server side only |

In `src/config/env.ts`, add in `server: { … }`:

<!-- ajout: src/config/env.ts après: server: { -->
```ts
    // Recette formulaire-public : signe le jeton de délai des formulaires (32 caractères au moins).
    FORMULAIRE_SECRET: z.string().min(32),
```

In `.env.example`, add the name without a value (the Turnstile variables are added only with the option):

<!-- ajout: .env.example -->
```
FORMULAIRE_SECRET=
```

`FORMULAIRE_SECRET` becomes mandatory: add a test value in `VARIABLES_VALIDES` of `tests/helpers/env-de-test.ts` (skeleton helper):

<!-- ajout: tests/helpers/env-de-test.ts après: export const VARIABLES_VALIDES: Record<string, string> = { -->
```ts
  FORMULAIRE_SECRET: "x".repeat(32),
```

## Created or modified files

| File | Role |
|---|---|
| `src/config/env.ts`, `.env.example` (modified) | `FORMULAIRE_SECRET` (and the Turnstile secret key with the option) |
| `src/config/env-public.ts` (modified, Turnstile option) | The Turnstile site key, public |
| `tests/helpers/env-de-test.ts` (modified) | Test value of `FORMULAIRE_SECRET` in `VARIABLES_VALIDES` |
| `src/lib/helpers/formulaire-public/champs.ts` | Names of the protection fields, honeypot field check |
| `src/lib/helpers/formulaire-public/jeton.ts` | Class `JetonFormulaire`: signs and checks the delay token |
| `app/api/jeton-formulaire/route.ts` | Gives the browser a token when the form opens |
| `src/hooks/use-protection-formulaire.ts` | Browser-side protection, called by the container |
| `src/components/shared/elements/champ-piege.tsx` | The invisible honeypot field |
| `src/lib/formulaire-public.ts` | `actionFormulairePublic`: the checks before the action, and the assembly point of the objects they use |
| `src/features/contact/…` (schema, action, section, container), `app/(public)/contact/page.tsx` | Example: protected contact form |
| `src/components/ui/textarea.tsx` | shadcn text area (example) |
| Tests: `src/lib/helpers/formulaire-public/__tests__/`, `src/features/contact/actions/__tests__/`, `e2e/formulaire-public.spec.ts` | Unit, integration, end to end |
| `src/core/shared/verification-robot.port.ts` (Turnstile option) | The interface `VerificationRobot` |
| `src/adapters/turnstile/turnstile.adapter.ts` and its tests (Turnstile option) | Class `TurnstileAdapter`: checks the widget's answer with Cloudflare; the two keys go together |
| `e2e/turnstile.spec.ts` (Turnstile option) | The real widget, with Cloudflare's test keys |
| `src/components/shared/elements/widget-turnstile.tsx` (Turnstile option) | The widget |
| `next.config.ts` (modified, Turnstile option) | The widget's script and frame allowed by the CSP |

## Steps

<!-- commande: npx shadcn@latest add textarea -->

A public form gets three protections, checked on the server before the action, in this order (cheapest first):

1. **The honeypot field**: a field invisible to a person. A robot that fills every field gives itself away.
2. **The delay token**: when the form opens, the browser receives a token signed by the server, which proves that the form was opened on the site, and when. A submission less than 3 seconds after the opening is refused (probably a robot); after 2 hours, it is refused too, and the user reloads the page. In between, the token can be reused: it slows simple robots, not a robot that opens the page. If unwanted submissions continue despite the limit, move to Turnstile.
3. **The limit per IP address** of the recipe `limite` (5 submissions per minute).

Turnstile, as an option, adds a Cloudflare verification for the forms targeted by robots.

- Step 1 – The variable `FORMULAIRE_SECRET`: `pulse-aidd pile recette formulaire-public etape 1`
- Step 2 – The field names: `pulse-aidd pile recette formulaire-public etape 2`
- Step 3 – The signed token: `pulse-aidd pile recette formulaire-public etape 3`
- Step 4 – The token route: `pulse-aidd pile recette formulaire-public etape 4`
- Step 5 – The protection hook: `pulse-aidd pile recette formulaire-public etape 5`
- Step 6 – The honeypot field: `pulse-aidd pile recette formulaire-public etape 6`
- Step 7 – The checks before the action: `pulse-aidd pile recette formulaire-public etape 7`
- Step 8 – Protect a form: the contact example: `pulse-aidd pile recette formulaire-public etape 8`
- Step 9 – Try: `pulse-aidd pile recette formulaire-public etape 9`
- Step 10 – Go live: `pulse-aidd pile recette formulaire-public etape 10`
- Step option-turnstile – Option: Turnstile: `pulse-aidd pile recette formulaire-public etape option-turnstile`
- Step 11 – The Cloudflare widget and the variables: `pulse-aidd pile recette formulaire-public etape 11`
- Step 12 – The server-side verification: `pulse-aidd pile recette formulaire-public etape 12`
- Step 13 – Connect Turnstile to the checks: `pulse-aidd pile recette formulaire-public etape 13`
- Step 14 – The widget: `pulse-aidd pile recette formulaire-public etape 14`
- Step 15 – Hook, section and container: `pulse-aidd pile recette formulaire-public etape 15`
- Step 16 – The CSP allows Turnstile: `pulse-aidd pile recette formulaire-public etape 16`
- Step 17 – Try Turnstile: `pulse-aidd pile recette formulaire-public etape 17`
## CSRF

- Next.js server actions accept only `POST` requests from the site: Next.js refuses the request if the `Origin` header differs from the site's address (`Host`). With `form-action 'self'` (already in the skeleton's CSP) and `SameSite` cookies, no additional CSRF token is needed.
- An API route that receives a form checks the `Origin` header itself (model: recipe `mesure-reelle`).
- `experimental.serverActions.allowedOrigins` (in `next.config.ts`): add it only if the site is served behind another domain (proxy).
- Source: https://nextjs.org/docs/app/guides/data-security (section "Allowed origins").

## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Protection des formulaires publics

  Règle: Un robot qui remplit le champ piège est refusé

    @US-XXX-1 @unitaire
    Exemple: rempli, même avec une valeur qui n'est pas du texte : c'est un robot
      Étant donné le champ piège contient « https://exemple.fr », 0, false ou un objet
      Quand le champ piège est contrôlé
      Alors l'envoi est compté comme celui d'un robot

    @US-XXX-1 @integration @securite
    Exemple: champ piège rempli : refusé, et noté dans le journal sans le contenu
      Étant donné un envoi dont le champ piège contient « https://spam.example »
      Quand l'action reçoit l'envoi
      Alors elle répond « Rechargez la page et réessayez. »
      Et le journal ne contient pas « spam.example »

    @US-XXX-1 @bout-en-bout
    Exemple: un robot qui remplit le champ piège est refusé
      Étant donné le formulaire de contact est ouvert
      Quand un robot remplit le champ piège et envoie
      Alors la page affiche « Rechargez la page et réessayez. »

  Règle: Le formulaire doit avoir été ouvert sur le site, il y a au moins 3 secondes et moins de 2 heures

    @US-XXX-2 @unitaire
    Exemple: envoyé moins de 3 secondes après l'ouverture : trop rapide
      Étant donné un jeton signé il y a 2,999 secondes
      Quand le jeton est vérifié
      Alors il est « trop rapide »

    @US-XXX-2 @unitaire
    Exemple: ouvert depuis plus de 2 heures : expiré
      Étant donné un jeton signé il y a 2 heures et 1 milliseconde
      Quand le jeton est vérifié
      Alors il est « expiré »

    @US-XXX-2 @unitaire @securite
    Exemple: horodatage modifié ou autre secret : refusé
      Étant donné un jeton dont l'heure a été modifiée
      Quand le jeton est vérifié
      Alors il est refusé

    @US-XXX-2 @integration
    Exemple: envoyé une seconde après l'ouverture : message « trop rapide »
      Étant donné un formulaire ouvert il y a une seconde
      Quand il est envoyé
      Alors l'action répond « Envoi trop rapide. Patientez quelques secondes, puis réessayez. »

  Règle: Une personne qui prend le temps d'écrire envoie son message

    @US-XXX-3 @integration
    Exemple: une personne qui a pris le temps d'écrire : le message part
      Étant donné un formulaire ouvert il y a 5 secondes, champ piège vide
      Quand il est envoyé
      Alors le message est reçu

    @US-XXX-3 @bout-en-bout
    Exemple: une personne qui prend le temps d'écrire envoie son message
      Étant donné Camille ouvre la page de contact
      Quand Camille écrit son message et l'envoie après quelques secondes
      Alors Camille lit « Message envoyé. Merci ! »

  Règle: Les envois en rafale sont limités

    @US-XXX-4 @integration @securite
    Exemple: sixième envoi en une minute depuis la même adresse : limite atteinte
      Étant donné 5 envois depuis la même adresse dans la dernière minute
      Quand un sixième envoi arrive
      Alors l'action répond « Trop de tentatives. Réessayez dans 1 minute. »

  Règle: Le formulaire explique quoi faire s'il n'a pas pu se préparer

    @US-XXX-2 @bout-en-bout
    Exemple: sans jeton, le bouton reste désactivé et la page explique quoi faire
      Étant donné la demande du jeton échoue
      Quand la page de contact s'ouvre
      Alors la page affiche « Le formulaire n'a pas pu se préparer. Rechargez la page. »
      Et le bouton « Envoyer » reste désactivé

  Règle: Le widget Turnstile explique quoi faire s'il ne se charge pas (option)

    @US-XXX-5 @bout-en-bout
    Exemple: widget bloqué : la page explique quoi faire
      Étant donné Turnstile est actif et son script est bloqué
      Quand la page de contact s'ouvre
      Alors la page affiche « La vérification anti-robot n'a pas pu se charger. »
      Et le bouton « Envoyer » reste désactivé

  Règle: Turnstile refuse un envoi sans réponse valable (option)

    @US-XXX-5 @integration @securite
    Exemple: Turnstile actif et réponse absente : refusé
      Étant donné Turnstile est actif
      Quand un envoi arrive sans réponse du widget
      Alors l'action répond « La vérification anti-robot a échoué. Réessayez dans un instant. »

    @US-XXX-5 @integration
    Exemple: Cloudflare injoignable : refusé, et l'incident est journalisé
      Étant donné Cloudflare ne répond pas
      Quand la réponse du widget est vérifiée
      Alors l'envoi est refusé et l'incident est journalisé
```

## Ready plan tasks

- [ ] **Tn – Préparer la protection des formulaires publics** · US-XXX
  - Objectif : le site sait reconnaître un envoi de robot (champ piège, jeton de délai) et limiter les envois en rafale
  - Dépend de : la tâche « Compter les tentatives par adresse IP » de la recette `limite`
  - Fichiers : à créer : `src/lib/helpers/formulaire-public/champs.ts`, `src/lib/helpers/formulaire-public/jeton.ts`, `app/api/jeton-formulaire/route.ts`, `src/hooks/use-protection-formulaire.ts`, `src/components/shared/elements/champ-piege.tsx`, `src/lib/formulaire-public.ts` et leurs tests · à modifier : `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts` (`FORMULAIRE_SECRET`)
  - Vérification : US-XXX critères 1 et 2 – `npm test` passe
  - Tests : « rempli, même avec une valeur qui n'est pas du texte… », « envoyé moins de 3 secondes après l'ouverture… », « ouvert depuis plus de 2 heures… », « horodatage modifié ou autre secret… » (unitaires)
  - Action manuelle : `pulse-aidd secrets generer FORMULAIRE_SECRET`
- [ ] **Tn+1 – Protéger le formulaire de contact** · US-XXX
  - Objectif : une personne envoie un message ; un robot est refusé
  - Dépend de : Tn
  - Fichiers : à créer : `src/features/contact/schemas/contact.schema.ts`, `src/features/contact/actions/envoyer-message.action.ts`, `src/features/contact/components/sections/formulaire-contact.tsx`, `src/features/contact/components/containers/contact.container.tsx`, `app/(public)/contact/page.tsx`, `src/features/contact/actions/__tests__/envoyer-message.action.test.ts`, `e2e/formulaire-public.spec.ts` (exemple : adapter au projet)
  - Vérification : US-XXX critères 1 à 4 – `npm test` et `npm run test:e2e` passent ; essai manuel de l'étape 9
  - Tests : « une personne qui a pris le temps d'écrire… », « champ piège rempli… », « sixième envoi en une minute… » (intégration) ; « une personne qui prend le temps d'écrire envoie son message », « un robot qui remplit le champ piège est refusé », « sans jeton, le bouton reste désactivé… » (bout en bout)
  - Action manuelle : `pulse-aidd secrets generer FORMULAIRE_SECRET --envoyer production,preview --sans-local`, puis redéployer
- [ ] **Tn+2 (facultative) – Ajouter Turnstile** · US-XXX
  - Objectif : les formulaires visés par les robots passent aussi par la vérification de Cloudflare
  - Dépend de : Tn+1
  - Fichiers : à créer : `src/core/shared/verification-robot.port.ts`, `src/adapters/turnstile/turnstile.adapter.ts`, `src/adapters/turnstile/__tests__/turnstile.adapter.test.ts`, `src/adapters/turnstile/__tests__/variables-turnstile.test.ts`, `src/components/shared/elements/widget-turnstile.tsx`, `e2e/turnstile.spec.ts` · à modifier : `src/lib/formulaire-public.ts`, `src/hooks/use-protection-formulaire.ts`, la section et le container du formulaire, `src/features/contact/actions/__tests__/envoyer-message.action.test.ts`, `src/config/env.ts`, `src/config/env-public.ts`, `.env.example`, `next.config.ts`
  - Vérification : US-XXX critère 5 – `npm test` passe ; essai avec les clés de test de l'étape 17
  - Tests : « Turnstile actif et réponse absente : refusé », « Cloudflare injoignable… », « clé secrète sans clé de site… » (intégration) ; « widget bloqué : la page explique quoi faire » (bout en bout, avec les clés de test)
  - Action manuelle : créer le widget Turnstile, saisir les deux clés dans `.env` et dans Vercel (Production ; clés de test en Preview), puis redéployer

## Tests
Test code: `pulse-aidd pile recette formulaire-public tests`
## Security points

- **S5 – Validation**: the action's Zod schema is still checked on the server; it removes the protection fields.
- **S1, S2 – Secrets**: `FORMULAIRE_SECRET` and `TURNSTILE_SECRET_KEY` stay on the server (`server-only`, without `NEXT_PUBLIC_`). The Turnstile site key is public by nature.
- **S9 – Personal data**: the log records the form name and the refusal reason, without the IP address or the content. With Turnstile, Cloudflare receives the visitor's IP address: mention it in the privacy notice.
- **S10 – Abuse and costs**: the three protections of "Steps"; Turnstile as well for targeted forms.
- **S11 – Error messages**: each refusal says what to do (reload, wait, retry), without technical detail.
- **S12 – Headers**: the CSP opens to `https://challenges.cloudflare.com` only with the Turnstile option, for `script-src` and `frame-src`.

## Known pitfalls

- **End-to-end tests too fast**: the delay is measured with the server's clock (`page.clock` does not change it); the test waits 3 seconds (`page.waitForTimeout(3_200)`).
- **`getByRole("alert")` finds two elements in Playwright**: Next.js adds its own `role="alert"` element (navigation announcement). Filter by the expected text: `page.getByRole("alert").filter({ hasText: "…" })`.
- **Limit reached during end-to-end tests**: locally, all requests have the same address; space out the trials or raise `REGLES.formulairePublic` for their duration.
- **The widget's frame cannot be found in a Playwright test**: Turnstile displays it in a shadow DOM. Check instead that the button becomes active (the answer has arrived).

## Sources

- next-safe-action 8.7.3: middleware (`.use`, `clientInput`, `next`) https://next-safe-action.dev/docs/define-actions/middleware; `returnServerError` https://next-safe-action.dev/docs/concepts/error-handling
- Next.js 16.4: Route Handlers and `connection()` (bundled documentation, `01-app/03-api-reference/04-functions/connection.md`); server action security https://nextjs.org/docs/app/guides/data-security
- Node.js `crypto`: `createHmac`, `timingSafeEqual` https://nodejs.org/api/crypto.html
- Cloudflare Turnstile: server-side validation (address `siteverify`, `remoteip` optional, answer of 2048 characters at most, valid 5 minutes, single use) https://developers.cloudflare.com/turnstile/get-started/server-side-validation/; explicit rendering https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/; CSP (`script-src` and `frame-src`) https://developers.cloudflare.com/turnstile/reference/content-security-policy/; test keys https://developers.cloudflare.com/turnstile/troubleshooting/testing/

## Points to check

- The labels of the Turnstile dashboard when creating the widget.
- The widget's behavior on a phone with a real key (tried only with the test keys, on a computer).
