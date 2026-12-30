# Pulse Next.js pack – for /pulse:secrets

Fill in `docs/secrets.md` from this index of the variables of the skeleton and recipes (cells ready to copy, in French). When handling a variable, read its sheet: `pulse-aidd pile secrets fiche <NOM>`. Dashboard labels change: on a discrepancy, the official documentation prevails (rule 15).

## Variable index

| NOM | rôle | fournisseur | page de renouvellement |
|---|---|---|---|
| `DATABASE_URL`, `DATABASE_URL_DIRECT` | adresses de la base : l'application et les migrations ; même mot de passe, renouvelées ensemble ; une valeur par environnement | Neon | console Neon → la branche → Roles → Reset password |
| `POSTGRES_PASSWORD` | mot de passe de la base PostgreSQL du serveur (hébergement docker, profil `base`) ; les adresses s'en déduisent ; seulement dans le `.env` du serveur | serveur (valeur générée) | `\password app` dans la base, puis `.env` du serveur |
| `NEON_API_KEY` | sauvegarde de la base avant chaque migration de production, avec `NEON_PROJECT_ID` (pas un secret) ; `NEON_ENDPOINT_PRODUCTION` en est déduit | Neon | console Neon → Settings → API keys |
| `BETTER_AUTH_SECRET` | signe les sessions de connexion (recette `connexion`) | projet (valeur générée) | aucune : `pulse-aidd secrets generer` |
| `BETTER_AUTH_SECRETS` | forme versionnée du précédent : l'ancienne valeur reste lisible pendant la transition | projet (valeur générée) | aucune : `pulse-aidd secrets generer --versionne` |
| `BETTER_AUTH_URL` | adresse du site, pas un secret ; une valeur par environnement | projet | aucune |
| `STRIPE_SECRET_KEY` | clé de l'API de paiement (recette `paiement`) ; une valeur par environnement | Stripe | https://dashboard.stripe.com/apikeys → Roll key |
| `STRIPE_WEBHOOK_SECRET` | vérifie les événements envoyés par Stripe ; une valeur par environnement | Stripe | https://dashboard.stripe.com/webhooks → Roll secret |
| `SMTP_PASSWORD` | envoi des e-mails (recette `envoi-email`), avec `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` et `MAIL_FROM` (réglages) | fournisseur d'e-mail | chez le fournisseur : un nouvel identifiant d'envoi |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | accès au bucket des fichiers (recette `fichiers`, stockage `s3`), avec `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET` et `S3_FORCE_PATH_STYLE` (réglages) | service de stockage S3 choisi par la personne | chez le service : une nouvelle clé limitée au bucket |
| `UPSTASH_REDIS_REST_TOKEN` | limite d'envois partagée (recette `limite`, option Redis), avec `UPSTASH_REDIS_REST_URL` (adresse) | Upstash | console Upstash → la base → Reset Credentials |
| `FORMULAIRE_SECRET` | signe le délai des formulaires publics (recette `formulaire-public`) | projet (valeur générée) | aucune : `pulse-aidd secrets generer` |
| `CRON_SECRET`, `REVALIDATION_SECRET`, `WEBHOOK_SECRET` | routes appelées par des services : tâche planifiée, rafraîchissement du cache, webhook entrant (recette `routes-de-service`) ; `WEBHOOK_SECRET` se saisit aussi chez le service | projet (valeur générée) | aucune : `pulse-aidd secrets generer` |
| `TURNSTILE_SECRET_KEY` | contrôle anti-robot des formulaires (recette `formulaire-public`, option Turnstile), avec `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (publique) | Cloudflare Turnstile | Cloudflare → Turnstile → le widget → Settings → Rotate Secret Key |

## Accounts on the computer

The host's accounts are further down, with its variables.

- **GitHub token** (`gh`, CI): https://github.com/settings/tokens → create the new one, update the CI, delete the old one; `gh auth refresh` for `gh`'s token. Test: `gh auth status`. GitHub automatically revokes a token pushed to a public repository.
