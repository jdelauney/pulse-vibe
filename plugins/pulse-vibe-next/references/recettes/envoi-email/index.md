# Recipe: envoi-email

> When to use: the application sends e-mails (confirmation, notification, reminder), with or without accounts.

## Prerequisites

- Skeleton only. The recipe `email` (account e-mails) and any feature that sends an e-mail rely on `envoi-email`.
- Package to install: `npm install nodemailer` (latest version; recipe checked with 10.6.1). If `@types/nodemailer` is present, uninstall it (`npm uninstall @types/nodemailer`): it conflicts with the types shipped by Nodemailer 10.
- **Mailpit** on the computer. It captures every e-mail sent locally: nothing leaves for real addresses.
  - Windows: `winget install --id axllent.mailpit --exact` (or the archive `mailpit-windows-amd64.zip` from https://github.com/axllent/mailpit/releases, to unzip in a folder of the PATH).
  - macOS: `brew install mailpit`, then `brew services start mailpit` to run it in the background.
  - Linux (and macOS): `sudo sh < <(curl -sL https://raw.githubusercontent.com/axllent/mailpit/develop/install.sh)`.
  - Start: `mailpit` in a terminal. It receives e-mails on SMTP port **1025** and shows them on **http://localhost:8025**.
- For the live site, a sending address at the e-mail provider chosen by the user: an address created for the project (never their personal mailbox), preferably on the project's domain name. Get from this provider (often in its help, « configurer un logiciel de messagerie » or « SMTP »):
  - the **SMTP server address** (`SMTP_HOST`);
  - **port 587** (`SMTP_PORT`, STARTTLS encryption; 465 if the provider says so);
  - the **username** (`SMTP_USER`, often the full e-mail address);
  - an **application password** (or SMTP key) created for the project, distinct from the account password (`SMTP_PASSWORD`). The user pastes it themselves in `.env`, then at the host; it never goes through the conversation. They revoke it at the provider when it is no longer used.
- To try by hand: sending through Mailpit and through a real SMTP server.

## Environment variables

| Name | Role | Locally (Mailpit) | Online (given by the provider) |
|---|---|---|---|
| `SMTP_HOST` | SMTP server | `localhost` | the SMTP server address |
| `SMTP_PORT` | Port | `1025` | `587` |
| `SMTP_USER` | Username | empty | the username (often the sending address) |
| `SMTP_PASSWORD` | Password | empty | the application password (`VOTRE_MOT_DE_PASSE_ICI`) |
| `MAIL_FROM` | Displayed sender | `Mon projet <ne-pas-repondre@exemple.fr>` | `Mon projet <contact@domaine-du-projet.fr>` (the sending address) |

Add these lines in `server: { … }` of `src/config/env.ts`, after `DATABASE_URL`:

<!-- ajout: src/config/env.ts après: DATABASE_URL: z.url(), -->
```ts
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().positive(),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().min(1),
```

For the tests that check the validation, add test values in `VARIABLES_VALIDES` of `tests/helpers/env-de-test.ts` (skeleton helper):

<!-- ajout: tests/helpers/env-de-test.ts après: DATABASE_URL: "postgresql://localhost:5432/essai", -->
```ts
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
  MAIL_FROM: "Mon projet <ne-pas-repondre@exemple.fr>",
```

Add the five names, **without values**, to `.env.example`:

<!-- ajout: .env.example -->
```
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM=
```

Online, enter them at the host: in Vercel (Production and Preview), or in the server's `.env`. `SMTP_HOST`, `SMTP_PORT` and `MAIL_FROM` are mandatory: if one is missing, the site stops at startup with a message that names it. `SMTP_USER` and `SMTP_PASSWORD` are optional, because Mailpit asks for none: online, check that they are entered.

## Created or modified files

| File | Role |
|---|---|
| `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts` (modified) | The five SMTP variables |
| `src/core/email/email.port.ts` | The contracts: type `MessageEmail` (`a`, `sujet`, `texte`, `html`, `repondreA`, `piecesJointes`), interface `EnvoyeurEmail` (what the business code receives), interface `TransportEmail` (what a sending provider supplies) |
| `src/adapters/email/nodemailer.adapter.ts` | Class `NodemailerTransport` (implements `TransportEmail`): SMTP configuration received by the constructor, transport created once, bounded delays; throws `ErreurService("email", …)` if the sending fails |
| `src/adapters/email/email.adapter.ts` | Class `ServiceEmail` (implements `EnvoyeurEmail`): site sender, `X-Environment` header in development, log without address; `getEnvoyeurEmail()`, the only place that assembles the sending from `env` |
| `src/adapters/email/__tests__/email.adapter.test.ts` | Unit tests of `ServiceEmail`, with a transport double |
| `src/adapters/email/__tests__/nodemailer.adapter.test.ts` | Unit tests of `NodemailerTransport`, with a Nodemailer double: settings, reply, attachment, server failure |
| `e2e/aides/mailpit.ts` | Reads Mailpit in Playwright, for the journeys of the features that send an e-mail |

## Steps

<!-- commande: npm install nodemailer -->

The path of an e-mail once the recipe is in place:

1. A feature (action, use-case, better-auth configuration) receives an `EnvoyeurEmail` and calls `envoyer({ a, sujet, texte, html })`.
2. `ServiceEmail` adds the site's sender and, in development, the header `X-Environment: development`, then passes the e-mail to the transport.
3. `NodemailerTransport` hands it to the SMTP server: Mailpit locally, the e-mail provider's online.
4. The server log records the sending.

To change provider, write another class that implements `TransportEmail`, without touching the rest.

- Step 1 – Mailpit and the variables: `pulse-aidd pile recette envoi-email etape 1`
- Step 2 – The contracts: `pulse-aidd pile recette envoi-email etape 2`
- Step 3 – The Nodemailer transport: `pulse-aidd pile recette envoi-email etape 3`
- Step 4 – The service and the assembly: `pulse-aidd pile recette envoi-email etape 4`
- Step 5 – Send from a feature: `pulse-aidd pile recette envoi-email etape 5`
- Step 6 – Try locally: `pulse-aidd pile recette envoi-email etape 6`
- Step 7 – Go live: `pulse-aidd pile recette envoi-email etape 7`
## Gherkin scenarios to add to the spec

With the recipe `email`, the last scenario is also in its scenarios: include it only once.

```gherkin
# language: fr
Fonctionnalité: Envoi des e-mails

  Règle: Chaque e-mail part avec l'expéditeur du site

    @US-XXX-1 @unitaire
    Exemple: Un e-mail part avec l'expéditeur du site
      Étant donné l'expéditeur du site est « Mon projet <ne-pas-repondre@exemple.fr> »
      Quand l'application envoie à Camille l'e-mail « Votre réservation est confirmée »
      Alors l'e-mail part de « Mon projet <ne-pas-repondre@exemple.fr> » vers Camille

    @US-XXX-1 @unitaire
    Exemple: Un e-mail envoyé pendant le développement porte une marque
      Étant donné l'application tourne sur l'ordinateur de développement
      Quand l'application envoie un e-mail
      Alors l'e-mail porte l'en-tête « X-Environment: development »
      Et son sujet reste celui prévu

  Règle: La réponse va à l'adresse choisie, et les pièces jointes suivent

    @US-XXX-2 @unitaire
    Exemple: La réponse à une notification va à la personne qui a écrit
      Quand l'application envoie une notification qui se répond à Camille, avec l'invitation « rendez-vous.ics » jointe
      Alors le serveur d'e-mail reçoit l'adresse de réponse de Camille
      Et la pièce jointe « rendez-vous.ics »

  Règle: Le journal du serveur ne contient aucune adresse de destinataire

    @US-XXX-3 @unitaire @securite
    Exemple: L'envoi est journalisé sans l'adresse ni le sujet
      Quand l'application envoie un e-mail à Camille
      Alors le journal note l'envoi et son identifiant, sans l'adresse ni le sujet
      Et il ne contient pas l'adresse de Camille

  Règle: Un serveur d'e-mail lent n'immobilise pas le site

    @US-XXX-4 @unitaire
    Exemple: L'attente du serveur d'e-mail est bornée
      Quand l'envoi des e-mails est réglé
      Alors la connexion au serveur attend 10 secondes au plus
      Et un serveur muet pendant 20 secondes est abandonné

  Règle: Une panne du serveur d'e-mail est signalée comme une panne de service

    @US-XXX-5 @unitaire
    Exemple: L'échec de l'envoi lève une erreur de service « email » sans l'adresse
      Étant donné le serveur d'e-mail refuse l'adresse de Camille
      Quand l'application envoie un e-mail à Camille
      Alors une erreur de service « email » est levée
      Et ni son message ni sa cause ne contiennent l'adresse de Camille
```

## Ready plan tasks

- [ ] **Tn – Envoyer des e-mails** · US-XXX
  - Objectif : l'application sait envoyer un e-mail, visible dans Mailpit
  - Dépend de : —
  - Fichiers : à créer : `src/core/email/email.port.ts`, `src/adapters/email/nodemailer.adapter.ts`, `src/adapters/email/email.adapter.ts`, `src/adapters/email/__tests__/email.adapter.test.ts`, `src/adapters/email/__tests__/nodemailer.adapter.test.ts`, `e2e/aides/mailpit.ts` · à modifier : `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts`
  - Vérification : US-XXX critères 1 à 5 – `npm test` passe
  - Tests : « Un e-mail part avec l'expéditeur du site », « Un e-mail envoyé pendant le développement porte une marque », « L'envoi est journalisé sans l'adresse ni le sujet » (service) ; « La réponse à une notification va à la personne qui a écrit », « L'attente du serveur d'e-mail est bornée », « L'échec de l'envoi lève une erreur de service « email » sans l'adresse » (transport)
  - Action manuelle : installer et lancer Mailpit ; remplir les variables SMTP dans `.env`
- [ ] **Tn+1 – Envoyer les e-mails du site en ligne** · US-XXX
  - Objectif : le site en ligne envoie de vrais e-mails
  - Dépend de : Tn et la première tâche qui envoie un e-mail
  - Fichiers : aucun
  - Vérification : US-XXX critère 1 – déclencher l'envoi sur le site en ligne avec sa propre adresse : l'e-mail arrive
  - Action manuelle : saisir `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` dans Vercel (Production et Preview) ou dans le `.env` du serveur, puis redéployer

## Tests
Test code: `pulse-aidd pile recette envoi-email tests`
## Security points

- **S1 – Secrets outside the code**: `SMTP_PASSWORD` lives in `.env` and at the host; the user enters the password themselves, outside the conversation.
- **S2 – Client-side keys**: no `NEXT_PUBLIC_` variable; `src/adapters/email/email.adapter.ts` and `nodemailer.adapter.ts` start with `import "server-only"`.
- **S6 – Display without injection**: the HTML of an e-mail is composed in `src/core/<domaine>/`, and each value entered by someone (name, message) goes through an escaping function there (`echapperHtml` of the recipe `email`, for example).
- **S9 – Personal data**: the log records the message identifier and the number of recipients, without address or subject (a subject can quote a name or entered text). An SMTP failure is logged without the server's text or the recipient's address (step 3).
- **S10 – Abuse and costs**: an e-mail triggered by a stranger (contact form, booking without account) goes through the recipe `limite` before opening to the public. Each provider limits the number of e-mails per day (get the figure from it): Mailpit for all trials, the provider only for the live site.
- **Reply and sender**: the sender stays `MAIL_FROM`; an address entered by a visitor goes only in `repondreA`, after validation by the action's Zod schema.

## Known pitfalls

- **Port 25 blocked by Vercel**: use 587 or 465.
- **Mailpit off**: the sending fails with `ECONNREFUSED` (an `ErreurService("email", …)` in the log). Start `mailpit` before `npm run dev` and before `npm run test:e2e`.
- **Mailpit started, nothing arrives (`ETIMEDOUT`)**: Nodemailer asks the DNS for `localhost`, and some routers answer another address. Set `SMTP_HOST=127.0.0.1`.
- **Application password**: many providers first require two-step verification on the account. Changing the account password can revoke all its application passwords at once. At some providers, this password also opens the mailbox for reading: reserve this address for the project. The sender usually stays the sending account's address: keep `MAIL_FROM` on it.
- **E-mails filed as spam**: with your own domain, configure SPF, DKIM and DMARC at the provider; keep `MAIL_FROM` on this domain.
- **`npm run check` reports `noRestrictedImports` in `src/core/`**: e-mail contents and use-cases receive an `EnvoyeurEmail` and import only `@src/core/email/email.port`. `getEnvoyeurEmail()` is called in an action, a route or `auth.adapter.ts`.
- **A test that calls `getEnvoyeurEmail()`**: it would read `env` and open a connection. Pass a double that implements `EnvoyeurEmail` (`{ async envoyer() {} }`, or a class that keeps the messages).
- **Recipients partly refused**: Nodemailer considers the e-mail sent if at least one address is accepted; `ServiceEmail` then logs the number of refusals (« E-mail refusé pour une partie des destinataires »).

## Sources

- Nodemailer 10.6.1 (latest version on the npm registry on 2026-11-23): https://nodemailer.com/ (`sendMail` returns a promise; `info.messageId`, `info.rejected`: the e-mail counts as sent if one address is accepted; a transport created once and reused; Node.js 20 at least); https://nodemailer.com/smtp (`host`, `port`, `secure` for 465, `requireTLS`, `auth` absent = no username, `connectionTimeout` 2 min, `greetingTimeout` 30 s, `socketTimeout` 10 min by default, `pool`); https://nodemailer.com/smtp/pooled (connections reused, closed after 4 min without sending, e-mail queued again if the server cuts a reused connection); https://nodemailer.com/message (`to`: an address or an array, `replyTo`, `headers`, `attachments`); https://nodemailer.com/message/attachments (`filename`, `content` as text, `Buffer` or stream, `contentType`)
- Mailpit: https://mailpit.axllent.org/docs/install/ (ports 1025 and 8025); https://mailpit.axllent.org/docs/usage/search-filters/; API: `server/ui/api/v1/swagger.json` of the repository axllent/mailpit; winget package `axllent.mailpit`
- Vercel, SMTP ports: https://vercel.com/kb/guide/serverless-functions-and-smtp
- Next.js 16.4, bundled documentation: `01-app/03-api-reference/04-functions/after.md`

## Points to check

- Sending through a real SMTP server remains to be tried, as do connections kept open (`pool`) between two requests on Vercel.
- Sending through `after()` on Vercel: the e-mail must leave after the response (reception, and Vercel logs without errors).
