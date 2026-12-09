### 6. La tâche planifiée

Une tâche planifiée appelle une route du site à heure fixe (ici, chaque nuit, l'effacement des événements reçus il y a plus de 30 jours). Sur Vercel, l'appel est un **GET** avec l'en-tête `Authorization: Bearer <CRON_SECRET>`, ajouté par Vercel. La route compare ce secret en temps constant (`porteurValide`) : un lien, un robot ou une image qui l'appellent reçoivent 401, et rien n'est effacé.

L'écriture passe par le use-case, jamais directement dans la route : la route ne fait que vérifier l'appel.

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

**Sur Vercel**, déclarez la tâche dans `vercel.json` (heure UTC). L'offre gratuite accepte une tâche par jour au plus, déclenchée dans l'heure prévue ; elle ne tourne qu'en production.

<!-- remplacer-ligne: vercel.json début: "buildCommand" hebergement: vercel -->
```json
  "buildCommand": "npm test && node scripts/migrer.mjs --vercel && npm run build",
  "crons": [{ "path": "/api/taches/purge", "schedule": "0 3 * * *" }]
```

**Sur un serveur** (hébergement `serveur` ou `docker`), une minuterie du serveur appelle la route. Le script lit `CRON_SECRET` et le port dans le `.env` du dossier où il est lancé, et passe le secret à `curl` par son entrée : il n'apparaît pas dans la liste des programmes du serveur.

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

Hébergement `serveur` : une minuterie systemd du compte du site, à côté de son service (`~/.config/systemd/user/`). Remplacez `<dossier>` par le dossier du site sur le serveur (celui de `scripts/deployer.sh` et du `.env`) :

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

Hébergement `docker` : une ligne dans la table `cron` du compte qui lance le site (`crontab -e`), depuis le dossier du `compose.production.yml` :

```bash
0 3 * * * cd <dossier> && bash scripts/tache.sh purge >> taches.log 2>&1
```
