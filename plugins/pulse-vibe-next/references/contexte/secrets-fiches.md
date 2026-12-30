# Pulse Next.js pack – secret sheets

One sheet per variable of the skeleton and recipes, read by `pulse-aidd pile secrets fiche <NOM>`. Gestures between « » are for the user. Dashboard labels change: follow the path given and what the user sees on screen; on a discrepancy, the official documentation cited prevails (rule 15). Pages consulted on 2026-10-06 or 2026-10-07.

## The variables

### `DATABASE_URL` and `DATABASE_URL_DIRECT`

- **Role**: addresses of the Neon database. `DATABASE_URL` (« pooled », the host contains `-pooler`) serves the application; `DATABASE_URL_DIRECT` (without `-pooler`) the migrations. Both contain the **same password**: renew them together.
- **One value per environment**: `.env` holds the addresses of the `dev` branch; online, the Vercel–Neon integration writes `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (the direct address, read by `drizzle.config.ts` instead of `DATABASE_URL_DIRECT`) for Production and for each preview: nothing to send from the computer. Without the integration: the main branch's two addresses, `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (required by the build), go through `.env.envoi` (`pulse-aidd secrets preparer <NOM> --fichier .env.envoi` for each).
- **Expected prefix**: `postgresql://` (or `postgres://`).
- **Where to renew**: « console Neon → le projet → sélecteur **Branch** (la branche de production) → **Postgres database** → **Roles** → menu du rôle → **Reset password** → **Reset**. Le nouveau mot de passe s'affiche ; les adresses complètes se copient ensuite depuis le bouton **Connect** (choisir « pooled » puis direct). » No CLI command for this operation.
- **Effect**: immediate for new connections; connections already open stay active until the compute restarts. Each Neon branch has its own roles: renew the `dev` branch (`.env`) separately. A branch created from production copies its role **with its password**: until the `dev` password has been reset, the addresses in `.env` also open production. Reset the `dev` one once (same path, `dev` branch), then copy its two addresses into `.env` and run `pulse-aidd secrets verifier DATABASE_URL` (the new addresses work). For the main branch, the integration copies the new password to Vercel; it applies to the next deployment (`pulse-aidd secrets redeployer`).
- **Grace period**: none. Interruption between the reset and the end of the redeployment (a few minutes): warn, choose an off-peak time, prepare everything beforehand (`.env` open, commands ready), then proceed without a pause according to the branch:
  - `dev` branch (`.env`, no effect online): reset → `.env` → `verifier`;
  - main branch (production): reset in Neon → Vercel variables (with the Vercel–Neon integration: updated by themselves; without it: `.env.envoi` → `envoyer`) → `redeployer`.
- **After a leak**: reset, then **restart the compute** to close the connections opened with the old password: « **Postgres database** → **Computes** → **Restart compute** » (cuts current connections, intended here).
- **Test**: `pulse-aidd secrets verifier DATABASE_URL` (connection and `select 1` with the project's driver; also checks that both addresses have the same password), then a page that reads the database in production, and `npm run db:migrate`, which must pass with the direct address.
- **Traces**: « console Neon → **Monitoring** » (connections, queries) over the exposure period.
- Sources: https://neon.com/docs/manage/roles ; https://neon.com/faqs/rotate-database-password-after-leak ; https://neon.com/docs/manage/computes ; https://neon.com/docs/connect/connection-pooling.

### `POSTGRES_PASSWORD`

- **Role**: password of the `app` account of the server's PostgreSQL database (docker hosting, `COMPOSE_PROFILES=base`). `compose.production.yml` derives `DATABASE_URL` and `DATABASE_URL_DIRECT` from it. Serveur hosting: the same password is written in both addresses of the server's `.env`. It lives only on the server.
- **Length**: at least 32 characters, drawn at random on the server: `openssl rand -hex 32`.
- **Where to renew**: in the database, then in the server's `.env`. « Docker : `docker compose -f compose.production.yml exec db psql -U app -d app`, puis `\password app` (le nouveau mot de passe, deux fois, sans l'afficher), `\q` ; changer `POSTGRES_PASSWORD` dans `.env`. Serveur : `sudo -u postgres psql -c '\password app'`, puis les deux adresses de `.env`. » The `POSTGRES_PASSWORD` variable is used only when the database is created: changing it alone does not change the password.
- **Effect**: immediate for new connections; the site keeps its open connections until the restart.
- **Grace period**: none. Without a pause: `\password` → `.env` → restart (docker: `./scripts/deployer.sh`; serveur: `systemctl --user restart <nom du paquet>`), then check `/api/sante`.
- **After a leak**: the database listens only on the server (Docker's internal network, or `localhost`): a leak alone does not open it, but renew the password at once.
- **Test**: on the server, `/api/sante` answers 200 after the restart.
- Sources: https://www.postgresql.org/docs/current/app-psql.html (`\password`) ; https://hub.docker.com/_/postgres (`POSTGRES_PASSWORD`, read only when the database is created).

### `NEON_API_KEY`

- **Role**: creates the backup branch before each production migration (`scripts/migrer.mjs`), with `NEON_PROJECT_ID` (project identifier, not a secret). In Production only, through `.env.envoi`: it does not belong in `.env` (`pulse-aidd secrets` reports it). At each send to production, the tool also derives `NEON_ENDPOINT_PRODUCTION` from it (main branch's endpoint, not a secret), sent for Preview: the preview guard of `scripts/migrer.mjs`. A key rotation updates it.
- **Form**: usually starts with `napi_` (not guaranteed by Neon: the probe requires no prefix).
- **Where to renew**: « console Neon → **Settings** (de l'organisation) → **API keys** → **Create new** → **Project-scoped** → le projet du site (une clé personnelle : **Account settings** → **API keys**). La clé s'affiche une seule fois. » After the send and the redeployment: « révoquer l'ancienne dans la même liste (**Revoke**) ».
- **Effect**: revocation is immediate. A project-scoped key can create and delete the branches of that project only. Vercel cannot restrict a variable to the build: in Production, the site's code can read the key at runtime; so create a dedicated key, limited to the project, renewed every year.
- **Grace period**: yes, as long as the old key is not revoked.
- **After a leak**: revoke at once, then check the project's branch list (**Branches**) and the operation history.
- **Test**: `pulse-aidd secrets` asks Neon for the project `NEON_PROJECT_ID` with this key (read-only): accepted, or « clé ou identifiant de projet refusés ». Without `NEON_PROJECT_ID`, no test. After the redeployment, the next production migration shows « Sauvegarde créée » in Vercel's build log.
- Source: https://neon.com/docs/manage/api-keys.

### `BETTER_AUTH_SECRET`

- **Role**: signs the session cookies and encrypts better-auth's internal data (`connexion` recipe).
- **Length**: at least 32 characters, drawn at random: `pulse-aidd secrets generer BETTER_AUTH_SECRET` (nothing is displayed). A different value per environment: `pulse-aidd secrets generer BETTER_AUTH_SECRET --envoyer production,preview --sans-local`.
- **Where to renew**: in the project only (generated value).
- **Effect**: the session cookie's signature uses only the current secret (checked in the code of better-auth 1.7.7): after a change, **everyone is signed out** and signs in again. Accounts and data stay intact.
- **Grace period**: none for sessions. Choose a quiet moment and warn the users.
- **After a leak**: new value alone (without keeping the old one), redeployment, then delete the sessions in the database (`session` table) to close those a third party may have opened. This deletes data: ask for the user's agreement first.
- **Test**: `pulse-aidd secrets verifier BETTER_AUTH_SECRET` (length), then, after the redeployment, sign in on the site and reload a restricted page.
- Source: https://www.better-auth.com/docs/reference/options (`secret`, `secrets`).

### `BETTER_AUTH_SECRETS`

- **Role**: the versioned form of the secret (better-auth 1.5 and later): `BETTER_AUTH_SECRETS=2:<nouvelle>,1:<ancienne>`. The first version serves new signatures and new encryptions; the following ones only **read back** the data encrypted with them. When present, better-auth reads it instead of `BETTER_AUTH_SECRET` (kept only to read back older data).
- **Useful when** the project encrypts data with better-auth (third-party sign-in tokens, two-factor authentication, cached session cookie): this data stays readable after the rotation. Sessions are signed out, as with `BETTER_AUTH_SECRET`.
- **Generate**: `pulse-aidd secrets generer BETTER_AUTH_SECRETS --versionne --ancien BETTER_AUTH_SECRET` (first time), then `pulse-aidd secrets generer BETTER_AUTH_SECRETS --versionne` at each rotation. Send: `pulse-aidd secrets envoyer BETTER_AUTH_SECRETS`.
- **Remove the old version**: at the next deployment, once the data encrypted with it has been rewritten or is no longer used: `pulse-aidd secrets elaguer BETTER_AUTH_SECRETS`, send, redeployment. After a leak: `--versionne --seul` (no old version kept).
- **Test**: `pulse-aidd secrets verifier BETTER_AUTH_SECRETS` (form, unique versions, first version of at least 32 characters), then signing in on the site.
- Sources: https://www.better-auth.com/docs/reference/options ; https://www.better-auth.com/blog/1-5.

### `BETTER_AUTH_URL`

- **Role**: site address (`http://localhost:3000` locally, the production address online). It is **not a secret**: it may go through the conversation.
- **Expected prefix**: `http://` or `https://`.

### `STRIPE_SECRET_KEY`

- **Role**: secret key of the Stripe API (`paiement` recipe).
- **Expected prefix**: `sk_test_` (test mode), `sk_live_` (live mode), `rk_test_` or `rk_live_` (restricted key, advised by Stripe to limit rights). Test and live modes have separate keys: the live key goes only in Production, through `.env.envoi`; `.env` keeps the test key (`pulse-aidd secrets` reports a live key found in `.env`).
- **Where to renew**: « https://dashboard.stripe.com/apikeys → menu ⋯ de la clé → **Roll key** (“Faire tourner la clé”) → réglage **Expiration** : *maintenant* ou une date → copier la nouvelle valeur (montrée **une seule fois** en mode live : garder l'onglet ouvert jusqu'à l'enregistrement). » **Expire key** revokes without creating.
- **Effect**: with an expiry date, the old and new keys both work until that date; « maintenant » cuts the old one at once.
- **Grace period**: up to **7 days**. Planned renewal: 24 hours are usually enough. After a leak: « maintenant ».
- **Test**: `pulse-aidd secrets verifier STRIPE_SECRET_KEY` (read call on the balance: accepted, or « valide sans ce droit » for a restricted key), then a test payment in Preview. Before expiring the old key: **Workbench → Logs**, filtered on the old key, must be empty.
- **Traces**: Workbench → Logs (requests per key), unusual payments and refunds.
- Source: https://docs.stripe.com/keys (French labels to confirm on screen).

### `STRIPE_WEBHOOK_SECRET`

- **Role**: verifies the signature of the events sent by Stripe (`paiement` recipe).
- **Expected prefix**: `whsec_`.
- **Two different values**: locally, the one shown by `stripe listen`; online, that of the webhook destination. Renewing production leaves the local `.env` as is: use `pulse-aidd secrets preparer STRIPE_WEBHOOK_SECRET --fichier .env.envoi`, then `envoyer … --env production --depuis .env.envoi --vider`.
- **Where to renew**: « https://dashboard.stripe.com/webhooks → la destination → menu ⋯ → **Roll secret** → expiration immédiate ou différée ».
- **Effect**: during the delay, Stripe signs each event with every active secret; the library accepts either signature.
- **Grace period**: up to **24 hours**. After a leak: immediate.
- **Test**: no direct test of the value. After the redeployment: send a test event to the destination (destination's tab, or `stripe trigger checkout.session.completed`) and check for a 2xx response in the list of attempts.
- Source: https://docs.stripe.com/webhooks.

### `SMTP_PASSWORD`

- **Role**: e-mail sending password (`envoi-email` recipe), with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `MAIL_FROM` (settings, not secrets).
- **Where to renew**: at the project's e-mail provider, per its official documentation: « dans les réglages de sécurité du compte d'envoi, la page des **mots de passe d'application** (ou des clés SMTP, ou des appareils connectés) : créer le nouveau mot de passe d'application, nommé d'après le projet, **avant** de supprimer l'ancien ». Many providers require two-step verification to create one; changing the account password may revoke **all** its application passwords; a key is often shown only once.
- **Effect**: deleting the old credential is immediate.
- **Grace period**: yes, as long as both credentials coexist.
- **Test**: `pulse-aidd secrets verifier SMTP_PASSWORD` (authentication with the server, without sending), then a real send to a test address after the redeployment.
- **Traces**: the provider's sending log (volumes, bounces, complaints).

### `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`

- **Role**: the access key to the file bucket, at the S3-compatible service chosen by the user (`fichiers` recipe, `s3` storage), with `S3_ENDPOINT` (service address, prefix `https://`), `S3_REGION`, `S3_BUCKET` and `S3_FORCE_PATH_STYLE` (settings, not secrets). The key's two values change together.
- **Where to renew**: « dans l'espace du service S3, à la page des clés d'accès : créer une nouvelle clé, limitée au bucket du projet (lire, écrire, supprimer et lister ses objets), puis copier son identifiant et son secret (souvent montré **une seule fois**). Après vérification sur le site : supprimer l'ancienne clé. » The exact path is in the service's documentation.
- **Effect**: deleting a key is usually immediate.
- **Grace period**: yes, with two active keys during the switch.
- **Test**: `pulse-aidd secrets verifier S3_SECRET_ACCESS_KEY` (opens the bucket with a read, `HeadBucket`, with the project's client: nothing is written), then a real file upload on the site.
- **Traces**: the bucket's access log or statistics, if the service offers them (read and write requests).
- **Format**: no prefix common to all services.

### `UPSTASH_REDIS_REST_TOKEN`

- **Role**: the token of the Upstash Redis database (`limite` recipe, Redis option: `LIMITE_STOCKAGE=redis`), with `UPSTASH_REDIS_REST_URL` (address, prefix `https://`, not a secret).
- **Where to renew**: « console Upstash → la base → **Reset Credentials** (ou **Reset Password**) → confirmer en tapant le nom de la base → copier le nouveau jeton REST ».
- **Effect**: **immediate**; the password, the REST token and the read-only token change together.
- **Grace period**: none. Short interruption until the restart: same preparation as for Neon. During the interruption, the limit no longer applies: submissions go through and each incident is logged.
- **Test**: `pulse-aidd secrets verifier UPSTASH_REDIS_REST_TOKEN` (PONG response), then a submission of a rate-limited form on the site.
- **Traces**: « console Upstash → la base → **Usage / Metrics** ».
- Sources: https://upstash.com/docs/redis/features/security ; https://upstash.com/blog/rotate-upstash-secrets-after-vercel-incident (2026-04-19).

### `FORMULAIRE_SECRET`

- **Role**: signs the delay token of public forms (`formulaire-public` recipe).
- **Length**: at least 32 characters, drawn at random: `pulse-aidd secrets generer FORMULAIRE_SECRET` (nothing is displayed). A different value per environment.
- **Where to renew**: in the project only (generated value).
- **Effect**: forms opened before the change are refused once (« Rechargez la page et réessayez. »); after a reload, everything works. No data is lost.
- **Grace period**: none; a form can be reloaded.
- **Test**: `pulse-aidd secrets verifier FORMULAIRE_SECRET` (length), then the submission of a public form on the site after the redeployment.

### `CRON_SECRET`

- **Role**: opens the scheduled tasks (`routes-de-service` recipe). On Vercel, this name is imposed: Vercel sends it itself in the `Authorization` header.
- **Length**: at least 32 characters, drawn at random: `pulse-aidd secrets generer CRON_SECRET` (nothing is displayed). A different value per environment.
- **Where to renew**: in the project only (generated value).
- **Effect**: on Vercel, the next task uses the new value after the redeployment. On a server, `scripts/tache.sh` rereads it from `.env` at each call.
- **Grace period**: none; a missed task runs at its next time.
- **Test**: `pulse-aidd secrets verifier CRON_SECRET` (length), then, online, « **Settings → Cron Jobs → Run** » (Vercel) or `bash scripts/tache.sh purge` (server): response `{"fait":true}`.

### `REVALIDATION_SECRET`

- **Role**: opens on-demand cache refresh (`routes-de-service` recipe), called by an editing tool or a script.
- **Length**: at least 32 characters: `pulse-aidd secrets generer REVALIDATION_SECRET`. A different value per environment.
- **Where to renew**: in the project, then in each tool that calls the route.
- **Effect**: a tool that keeps the old value gets 401 until it is updated; pages are still served, only less fresh.
- **Grace period**: none.
- **Test**: `pulse-aidd secrets verifier REVALIDATION_SECRET` (length), then the call of the recipe's step 5: response `{"rafraichi":"contenus"}`.

### `WEBHOOK_SECRET`

- **Role**: verifies the signature of the events sent by an external service (`routes-de-service` recipe). For Stripe, it is `STRIPE_WEBHOOK_SECRET`.
- **Length**: at least 32 characters: `pulse-aidd secrets generer WEBHOOK_SECRET`, then the same value entered at the service. If the service provides its own secret: put the service's in `WEBHOOK_SECRET`.
- **Where to renew**: in the project and at the service, at the same moment.
- **Effect**: between the two changes, events are refused (401); none is lost if the service resends them (most retry for several hours or days).
- **Grace period**: that of the service's resends.
- **Test**: `pulse-aidd secrets verifier WEBHOOK_SECRET` (length), then a test event sent from the service's dashboard: response 200.

### `TURNSTILE_SECRET_KEY`

- **Role**: the secret key of the Cloudflare Turnstile widget (`formulaire-public` recipe, Turnstile option), with `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (site key, public: it appears in the page).
- **Where to renew**: « tableau de bord Cloudflare → **Turnstile** → le widget → **Settings** → **Rotate Secret Key** → copier la nouvelle clé ».
- **Effect**: the rotation lasts two hours; meanwhile, both the old and new keys are accepted.
- **Grace period**: two hours: enter the new key in Vercel and redeploy within this time.
- **Test**: `pulse-aidd secrets verifier TURNSTILE_SECRET_KEY` (Cloudflare recognizes the key, without checking a visitor), then the submission of a protected form on the site.
- **Traces**: « tableau de bord Cloudflare → Turnstile → **Analytics** ».
- Sources: https://developers.cloudflare.com/turnstile/troubleshooting/rotate-secret-key/ ; https://developers.cloudflare.com/turnstile/get-started/server-side-validation/.
