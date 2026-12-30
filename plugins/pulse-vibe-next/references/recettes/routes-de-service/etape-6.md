### 6. The scheduled task

A scheduled task calls a site route at a fixed time (here, each night, deleting events received over 30 days ago). On Vercel, the call is a **GET** with the header `Authorization: Bearer <CRON_SECRET>`, added by Vercel. The route compares this secret in constant time (`porteurValide`): a link, robot or image calling it gets 401, and nothing is deleted.

The route only checks the call; the deletion goes through the use-case.

<!-- fichier: app/api/taches/purge/route.ts -->
```ts
// app/api/taches/purge/route.ts
import { env } from "@src/config/env";
import { PurgerEvenements } from "@src/core/evenements/use-cases/purger-evenements.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleEvenementRepository } from "@src/db/evenements/evenement.repository";
import {
  refuse,
  secretManquant,
} from "@src/lib/securite/reponses-de-service";
import { porteurValide } from "@src/lib/securite/secret-egal";
import { connection } from "next/server";

// Tâche planifiée : seul l'appel qui porte CRON_SECRET passe ; lue à chaque appel, jamais à la construction.
export async function GET(requete: Request) {
  await connection();
  const secret = env.CRON_SECRET;
  if (!secret) return secretManquant("CRON_SECRET");
  if (!porteurValide(requete.headers.get("authorization"), secret))
    return refuse();
  await new PurgerEvenements(new DrizzleEvenementRepository(getDb())).executer();
  return Response.json({ fait: true });
}
```

**On Vercel**, declare the task in `vercel.json` (UTC time). The free plan accepts one task per day at most (a more frequent expression makes the go-live fail), triggered within the planned hour; Vercel runs tasks only in production.

<!-- remplacer-ligne: vercel.json début: "buildCommand" hebergement: vercel -->
```json
  "buildCommand": "npm test && node scripts/migrer.mjs --vercel && npm run build",
  "crons": [{ "path": "/api/taches/purge", "schedule": "0 3 * * *" }]
```

**On a server** (`serveur` or `docker` hosting), a server timer calls the route. The script reads `CRON_SECRET` and the port in the `.env` of the folder where it is run, and passes the secret to `curl` through its input: it does not appear in the server's process list.

<!-- fichier: scripts/tache.sh hebergement: docker,serveur -->
```bash
#!/usr/bin/env bash
# Appelle une tâche planifiée du site sur cette machine : bash scripts/tache.sh purge
# Lancé depuis le dossier du site sur le serveur (celui du .env), par une minuterie systemd ou cron.
set -euo pipefail

tache="${1:-}"
if [[ ! "$tache" =~ ^[a-z-]+$ ]]; then
  echo "Usage : bash scripts/tache.sh <tâche> (ex. purge)" >&2
  exit 2
fi

lire() { sed -n "s/^$1=//p" .env 2>/dev/null | tail -n 1; }
secret="${CRON_SECRET:-$(lire CRON_SECRET)}"
port="${APP_PORT:-${PORT:-$(lire APP_PORT)}}"
port="${port:-$(lire PORT)}"
if [ -z "$secret" ]; then
  echo "CRON_SECRET manque dans .env : pulse-aidd secrets generer CRON_SECRET" >&2
  exit 1
fi

printf 'header = "Authorization: Bearer %s"\n' "$secret" |
  curl -fsS --max-time 120 --config - "http://127.0.0.1:${port:-3000}/api/taches/$tache"
echo
```

`serveur` hosting: a systemd timer of the site's account, next to its service (`~/.config/systemd/user/`). Replace `<dossier>` with the site's folder on the server (the one of `scripts/deployer.sh` and `.env`):

```ini
# ~/.config/systemd/user/site-purge.service
[Unit]
Description=Tâche planifiée du site : purge

[Service]
Type=oneshot
WorkingDirectory=<dossier>
ExecStart=/bin/bash <dossier>/scripts/tache.sh purge
```

```ini
# ~/.config/systemd/user/site-purge.timer
[Unit]
Description=Purge chaque nuit à 3 h

[Timer]
OnCalendar=*-*-* 03:00:00
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now site-purge.timer
systemctl --user list-timers          # prochaine exécution
journalctl --user -u site-purge -n 20 # dernières exécutions
```

`docker` hosting: a line in the `cron` table of the account that runs the site (`crontab -e`), from the folder of `compose.production.yml`:

```bash
0 3 * * * cd <dossier> && bash scripts/tache.sh purge >> taches.log 2>&1
```
