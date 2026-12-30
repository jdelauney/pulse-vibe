# Recipe: limite

> When to use: the site has a sign-in, a sign-up or a public form to protect from bursts of attempts (passwords, spam).

## Prerequisites

- The skeleton's database: by default, it stores the counters (no extra account or key).
- To protect the account: `connexion` recipe applied (actions `inscrire`, `connecter` and `changerMotDePasse`); with the `email` and `double-authentification` recipes, their actions too (step 7).
- For a form open to all (contact, quote, review): this recipe, then the `formulaire-public` recipe (`pulse-aidd pile recette formulaire-public`).
- Redis option (high-traffic site): see "Option: Redis (Upstash)" at the end of the steps.
- Upstash is never called by the pack's tests: try it by hand with a real account.

## Environment variables

| Name | Role |
|---|---|
| `LIMITE_STOCKAGE` | Optional. Where to store the counters: `base` (default, the project's database), `redis` (Upstash option) or `memoire` (tests, local development, or site on a single server: see "Known pitfalls") |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Only with `LIMITE_STOCKAGE=redis` (see the Redis option) |
| `PROXYS_DE_CONFIANCE` | Optional, declared by the skeleton. Number of proxies in front of the site, each adding an address to `x-forwarded-for`: `1` by default (Vercel, Caddy, provider's proxy); `2` for two chained proxies |

When the database is enough, `LIMITE_STOCKAGE` stays absent from `.env.example` and the online variables.

## Created or modified files

| File | Role |
|---|---|
| `src/core/shared/limiteur.port.ts` | The `Limiteur` interface, common to the three limiters (Strategy pattern) |
| `src/lib/helpers/limite/ip-et-message.ts` | Message, short fingerprint for the log (pure functions); the IP is read with the skeleton's `ipDuClient` |
| `src/lib/helpers/limite/limiteur-memoire.ts` | `LimiteurMemoire` class (tests, local development) |
| `src/db/limite/limite.table.ts`, `drizzle/<numéro>_<nom>.sql` | `limites` table and its migration |
| `src/db/limite/limite.repository.ts` | `DrizzleLimiteurRepository` class, the database limiter (default) |
| `src/lib/limite.ts` | Assembly point: the rules, the choice of limiter (object creation), `verifierLimite` and `exigerLimite` |
| `src/config/env.ts` (modified) | `LIMITE_STOCKAGE` (and the option's Upstash variables) |
| `tests/helpers/contrat-limiteur.ts` | Tests common to all limiters |
| `src/lib/helpers/limite/__tests__/`, `src/db/limite/__tests__/`, `src/lib/__tests__/limite.test.ts`, `src/config/__tests__/env-limite.test.ts` | Tests |
| `src/features/compte/actions/inscrire.action.ts`, `connecter.action.ts`, `changer-mot-de-passe.action.ts` (modified) | `exigerLimite` at the top |
| Actions of the `email`, `double-authentification` and `paiement` recipes (modified, if these recipes are applied) | `exigerLimite` at the top (step 7) |
| `src/adapters/limite/upstash.adapter.ts` and its test (Redis option) | `UpstashLimiteurAdapter` class, the Upstash limiter |

## Steps

- Step 1 – The limiters' contract: `pulse-aidd pile recette limite etape 1`
- Step 2 – The pure functions and the in-memory limiter: `pulse-aidd pile recette limite etape 2`
- Step 3 – The table and the migration: `pulse-aidd pile recette limite etape 3`
- Step 4 – The database limiter: `pulse-aidd pile recette limite etape 4`
- Step 5 – The variables: `pulse-aidd pile recette limite etape 5`
- Step 6 – The guard: `pulse-aidd pile recette limite etape 6`
- Step 7 – Protect the account actions: `pulse-aidd pile recette limite etape 7`
- Step 8 – Try it: `pulse-aidd pile recette limite etape 8`
- Step 9 – Go live: `pulse-aidd pile recette limite etape 9`
- Step option-redis – Option: Redis (Upstash), for a high-traffic site: `pulse-aidd pile recette limite etape option-redis`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Limite de requêtes

  Règle: Au-delà de la limite, la personne reçoit un message clair

    @US-XXX-1 @unitaire @securite
    Exemple: Sixième tentative de connexion en une minute : refusée avec un message en français
      Étant donné 5 tentatives de connexion depuis l'adresse 203.0.113.7 dans la dernière minute
      Quand une sixième tentative arrive
      Alors elle est refusée avec « Trop de tentatives. Réessayez dans 1 minute. »

    @US-XXX-1 @unitaire
    Exemple: Attente de 9 minutes et demie : le message annonce 10 minutes
      Étant donné la limite se termine dans 9 minutes et 30 secondes
      Quand le message est préparé
      Alors il dit « Trop de tentatives. Réessayez dans 10 minutes. »

    @US-XXX-1 @manuel @securite
    Exemple: Six mots de passe faux de suite sur le site : le sixième essai est bloqué
      Étant donné Camille a un compte
      Quand Camille se trompe de mot de passe six fois en moins d'une minute
      Alors Camille lit « Trop de tentatives. Réessayez dans 1 minute. »

  Règle: La limite s'applique par adresse IP du visiteur

    @US-XXX-2 @unitaire
    Exemple: L'adresse retenue est celle qu'ajoute le proxy de confiance
      Étant donné une requête qui porte « 198.51.100.9, 203.0.113.7 » dans x-forwarded-for, derrière un proxy
      Quand l'adresse du visiteur est lue
      Alors l'adresse retenue est « 203.0.113.7 »

  Règle: Chaque refus est journalisé sans l'adresse IP

    @US-XXX-5 @unitaire @securite
    Exemple: Le refus est journalisé avec la règle et une empreinte courte
      Étant donné 5 tentatives de connexion depuis l'adresse 203.0.113.7 dans la dernière minute
      Quand une sixième tentative arrive
      Alors le journal note la règle « connexion » et une empreinte, sans « 203.0.113.7 »

    @US-XXX-5 @unitaire
    Exemple: Par compte : deux personnes derrière la même adresse ont chacune leur limite
      Étant donné le compte A a changé 5 fois son mot de passe dans la minute
      Quand le compte B change le sien depuis la même adresse
      Alors le compte A est refusé et le compte B accepté

  Règle: Un même compte essayé depuis plusieurs adresses IP est freiné

    @US-XXX-6 @unitaire @securite
    Exemple: Onzième essai sur le compte de Camille depuis une onzième adresse IP : refusé
      Étant donné 10 essais de connexion sur « camille@exemple.fr » depuis 10 adresses IP en un quart d'heure
      Quand un onzième essai arrive sur « Camille@Exemple.fr » depuis une autre adresse
      Alors il est refusé, et les compteurs ne gardent pas l'adresse en clair

    @US-XXX-6 @unitaire @securite
    Exemple: Quatrième demande de mot de passe oublié vers la même adresse en une heure : refusée
      Étant donné 3 demandes vers « camille@exemple.fr » depuis 3 adresses IP dans l'heure
      Quand une quatrième demande arrive
      Alors elle est refusée et aucun e-mail ne part

  Règle: Limiteur indisponible : le site reste utilisable

    @US-XXX-3 @integration
    Exemple: L'incident est journalisé sans l'adresse IP
      Étant donné le limiteur ne répond pas
      Quand un formulaire public est envoyé
      Alors l'envoi est accepté et l'incident est journalisé

  Règle: Les compteurs restent justes quand des envois arrivent ensemble

    @US-XXX-4 @integration @securite
    Exemple: Dix envois simultanés avec une limite de trois : trois sont acceptés
      Étant donné une règle de 3 tentatives par minute
      Quand 10 tentatives arrivent au même instant depuis la même adresse
      Alors 3 sont acceptées et 7 refusées
```

## Ready plan tasks

- [ ] **Tn – Compter les tentatives par adresse IP** · US-XXX
  - Objectif : le site sait compter les tentatives par adresse IP et refuser au-delà de la limite, avec un message clair
  - Dépend de : —
  - Fichiers : à créer : `src/core/shared/limiteur.port.ts`, `src/lib/helpers/limite/ip-et-message.ts`, `src/lib/helpers/limite/limiteur-memoire.ts`, `src/db/limite/limite.table.ts`, migration dans `drizzle/`, `src/db/limite/limite.repository.ts`, `src/lib/limite.ts`, `tests/helpers/contrat-limiteur.ts` et les tests de la section « Tests » · à modifier : `src/config/env.ts`
  - Vérification : US-XXX critères 1 à 5 – `npm test` passe (base PGlite et mémoire)
  - Tests : « Sixième tentative de connexion en une minute… », « Attente de 9 minutes et demie… », « L'adresse retenue est celle qu'ajoute le proxy de confiance » (unitaires) ; « L'incident est journalisé sans l'adresse IP », « des envois simultanés ne dépassent jamais la limite » (intégration)
- [ ] **Tn+1 – Freiner les essais en rafale** · US-XXX
  - Objectif : la connexion, l'inscription, le changement de mot de passe (et les actions des recettes `email` et `double-authentification`) refusent les essais en rafale
  - Dépend de : Tn
  - Fichiers : à modifier : `src/features/compte/actions/inscrire.action.ts`, `src/features/compte/actions/connecter.action.ts`, `src/features/compte/actions/changer-mot-de-passe.action.ts` (et les actions du tableau de l'étape 7 selon les recettes appliquées)
  - Vérification : US-XXX critères 1 et 6 – six mots de passe faux en moins d'une minute : le message s'affiche
  - Tests : « Onzième essai sur le compte de Camille… », « Quatrième demande de mot de passe oublié… » (unitaires) ; « Six mots de passe faux de suite sur le site… » (manuel)
- [ ] **Tn+2 (facultative) – Passer les compteurs sur Redis** · US-XXX
  - Objectif : les compteurs sont rangés dans Upstash pour tenir un fort trafic
  - Dépend de : Tn
  - Fichiers : à créer : `src/adapters/limite/upstash.adapter.ts`, `src/adapters/limite/__tests__/upstash.adapter.test.ts` · à modifier : `src/config/env.ts`, `src/lib/limite.ts`, `src/config/__tests__/env-limite.test.ts`, `.env.example`
  - Vérification : `npm test` passe, dont « Upstash injoignable : la tentative est laissée passer » ; un essai sur le site montre les clés `limite:…` dans la console Upstash
  - Action manuelle : créer la base Upstash (Francfort, offre gratuite), saisir `LIMITE_STOCKAGE=redis`, `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN` dans `.env` et chez l'hébergeur, puis redéployer

## Tests
Test code: `pulse-aidd pile recette limite tests`
## Security points

- **S1, S2 – Secrets**: with the Redis option, `UPSTASH_REDIS_REST_TOKEN` stays on the server (`server-only`, without `NEXT_PUBLIC_`).
- **S10 – Abuse and costs**: counted by IP address (sign-in, sign-up, passwords, code, public forms), by account (settings, payment, code attempts) and by email address entered, whatever the IP (sign-in, emails sent to one address). Emails triggered by a stranger stay bounded. Thresholds: `REGLES` (step 6).
- **S9 – Personal data**: the `limites` table keeps IP addresses, account identifiers and email address fingerprints (never the email address in clear), deleted after about a day (Redis: at the end of each window). Mention it in the privacy notice (the database host, or Upstash, and its region). The log keeps only a truncated fingerprint of the identifier (step 6): it remains pseudonymous data.
- **S11 – Error messages**: the message only says to wait, and for how long.
- The limit adds to the other protections: the session and the Zod schema are still checked in each action.

## Known pitfalls

- **All local requests count as one IP**: locally, `x-forwarded-for` is absent and the identifier is `inconnue`. A Playwright path that signs in more than 5 times per minute hits the limit: space out the sign-ins or raise `REGLES` during the trials.
- **Forgeable IP**: the browser can write `x-forwarded-for` itself; only the address added by the trusted proxy counts (`PROXYS_DE_CONFIANCE`, e.g. `2` with a CDN in front of Caddy). A site reachable without its proxy lets callers choose their address: keep the site's port closed to the public.
- **Single server (docker, server)**: one instance counts all attempts: `LIMITE_STOCKAGE=memoire` is enough there (nothing written to the database; counters restart from zero on restart). The database stays the default.
- **Several people behind one IP** (company, school, event, shared Wi-Fi): they share the limit. If a group uses the site at the same time from one place, raise the numbers in `REGLES` for as long as needed.
- **`LIMITE_STOCKAGE=memoire` on Vercel**: each instance counts on its own, the limit no longer holds; a warning appears in the logs. Set `base` or remove the variable.
- **`npm run db:generate` asks for `DATABASE_URL_DIRECT`**: the skeleton's two Neon addresses are in `.env` ("pooled" address and direct address).
- **Project that applied the old recipe (Upstash only, `src/adapters/limite/limite.adapter.ts`)**: create the files of steps 1 to 6 and of the Redis option, delete `limite.adapter.ts` and its test, replace the imports with `@src/lib/limite`, then add `LIMITE_STOCKAGE=redis` to keep Upstash (or nothing to move to the database, with the migration of step 3). Verify with `npm run check && npm test`.
- **Upstash free plan exceeded** (Redis option): each check uses Redis commands; watch the counter in the Upstash console.

## Sources

- PostgreSQL, `INSERT … ON CONFLICT DO UPDATE`: https://www.postgresql.org/docs/current/sql-insert.html
- Drizzle, `onConflictDoUpdate`: https://orm.drizzle.team/docs/insert#on-conflict-do-update ; PGlite: https://orm.drizzle.team/docs/connect-pglite
- @upstash/ratelimit 2.2.0, installed package: `dist/index.d.ts` (`timeout`, `ephemeralCache`, `RatelimitResponse`, `Duration` including `${number} ms`); `dist/index.mjs` (after the delay: `success: true`, reason `timeout`)
- @upstash/redis 1.39.0: `nodejs.d.ts` (`url`, `token`)
- Upstash: https://upstash.com/pricing/redis (free plan); https://upstash.com/docs/devops/developer-api/redis/create_database_global (regions `eu-central-1`, `eu-west-1`)
- Vercel: https://vercel.com/docs/headers/request-headers (`x-forwarded-for` rewritten by the platform, `x-real-ip`)
- better-auth: https://www.better-auth.com/docs/concepts/rate-limit ("Server-side requests using `auth.api` bypass rate limiting")
- next-safe-action 8.7.3: `dist/index.d.mts` (`returnServerError`)
- Next.js 16.4, embedded documentation: `01-app/03-api-reference/04-functions/headers.md`

## Points to check

- The actual refusal at the sixth attempt on a real Neon database and with a real Upstash database: manual test planned (US-XXX-1).
- The exact labels of the Upstash console (database creation, REST API section) and what happens to a free database left unused for long: not stated on the pricing page.
- The duration of the Upstash failure test in CI (2 seconds at most thanks to `timeout`): extend it if CI is slow.
