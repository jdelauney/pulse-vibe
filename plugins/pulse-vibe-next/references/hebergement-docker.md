# Pulse Next.js pack – go-live on a server with Docker

`docker` hosting: the site runs in a container on a rented server (VPS), next to its PostgreSQL database (or with Neon). Guide one step at a time: the user acts, then verify before the next step. They type the server commands in an SSH session (`ssh <compte>@<adresse du serveur>`, from the computer's terminal; on Windows too).

## Values of docs/technical.md

In place of the Vercel lines and sections of the pack's values (`pulse-aidd pile reference technical.md`):

- Line `**Hébergement** : docker`, under `**Pack de pile Pulse** : next`.
- « Pile retenue » table, « Hébergement » row: `Serveur {{fournisseur}} avec Docker : image du site (sortie standalone de Next.js), compose.production.yml ; HTTPS par {{Caddy | le proxy du fournisseur}}`. « Données » row: `{{PostgreSQL sur le serveur (conteneur db) | Neon (Postgres), région Francfort}}`.
- Command « Déployer »: `sur le serveur, dans le dossier du site : ./scripts/deployer.sh` (build and tests in the image, copy of the database if it is on the server, migrations, then the site); rollback: `./scripts/deployer.sh retour`.
- « Données et contrôle d'accès », « Où sont les données »: the server (Docker volume `donnees`) and the country of its data center, or Neon. « Sauvegarde et restauration »: database on the server, a copy (`pg_dump`) before each go-live in the server's `sauvegardes/` (the last 7), plus the server backups offered by the provider (to activate); Neon: as in the pack's values.
- Secrets: the server's `.env` file, entered by the user ("Variables" section below); `.env.example` stays the model.
- « Hébergement et mise en ligne » section: the provider and the plan, the domain name, who updates the server's system (automatic security updates), Caddy or the provider's proxy.
- « Retour arrière » section: the one of this sheet, copied as is, in French.

## Requirements

- A rented **server** (VPS) on Ubuntu 26.04 LTS or 24.04 LTS: at least 2 GB of memory (needed to build the image), 20 GB of disk. A few euros per month at a European provider; check price and data center country there. The user is responsible for the server: updates, security, backups.
- A **domain name** whose address points to the server (DNS record `A`, and `AAAA` if the server has an IPv6 address).
- The project's GitHub repository, readable by the server.

## Prepare the server (once)

1. At the provider: create the server with Ubuntu, adding the computer's **SSH key** (without a key: `ssh-keygen -t ed25519`, then the public key `~/.ssh/id_ed25519.pub`). Verify: `ssh <compte>@<adresse>` opens a session without a password.
2. Automatic security updates and firewall: `sudo apt update && sudo apt upgrade -y`, `sudo apt install -y unattended-upgrades`, then `sudo ufw allow OpenSSH`, `sudo ufw allow 80,443/tcp`, `sudo ufw allow 443/udp`, `sudo ufw enable`. Verify: `sudo ufw status` lists these ports.
3. Docker (official repository, https://docs.docker.com/engine/install/ubuntu/): follow "Install using the apt repository", then `sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin`. Add the account to the docker group: `sudo usermod -aG docker $USER`, then close and reopen the SSH session (this group gives administration rights on the server: put only the site account in it). Verify: `docker version` displays a "Server" part and `docker compose version` responds.
4. The code: `git clone <adresse du dépôt> site` in the home folder, then `cd site`. Private repository: a read-only deploy key (GitHub → the repository → Settings → Deploy keys → Add deploy key, the public key created on the server with `ssh-keygen -t ed25519`). Verify: `git pull` answers "Already up to date".

## Variables: the server's .env file

The user creates `~/site/.env` on the server (`nano .env`), from `.env.example`; the values never go through the conversation. Server-specific lines:

- Always: `PULSE_ENV=production`, `SITE_URL=https://<domaine>` (also used to build the image), then the recipes' variables.
- Database on the server: `COMPOSE_PROFILES=base` and `POSTGRES_PASSWORD=<valeur>` (random, generated on the server: `openssl rand -hex 32`); `DATABASE_URL` and `DATABASE_URL_DIRECT` stay absent: `compose.production.yml` derives them (database `db`, account `app`).
- Neon database: `DATABASE_URL` ("pooled" address of the main branch), `DATABASE_URL_DIRECT` (direct address), `NEON_API_KEY` and `NEON_PROJECT_ID` (copy through a Neon branch before each migration, as on Vercel); without `COMPOSE_PROFILES=base`.
- MariaDB database (`**Base** : mariadb`): the lines of `pulse-aidd pile reference base-mariadb.md` ("docker hosting") in place of the PostgreSQL and Neon lines.
- HTTPS by Caddy (nothing else in front of the site): add `caddy` to the profile (`COMPOSE_PROFILES=base,caddy`, or `caddy` alone with Neon) and `DOMAINE=<domaine sans https://>`.
- Provider's proxy in front of the site: `APP_ECOUTE=0.0.0.0` and `APP_PORT=<port réglé chez lui>`. Docker opens this port even if the `ufw` firewall closes it (https://docs.docker.com/engine/network/packet-filtering-firewalls/): without a rule, anyone reaches the site without going through the proxy, forges `X-Forwarded-For` and bypasses the per-IP limit. Restrict the port to the proxy: `sudo iptables -I DOCKER-USER -p tcp -m conntrack --ctorigdstport <APP_PORT> ! -s <adresse du proxy> -j DROP`, then keep this rule across restarts (`sudo apt install -y iptables-persistent`, then `sudo netfilter-persistent save`). Verify from another computer: `curl -m 5 http://<adresse du serveur>:<APP_PORT>` does not get through. Then add `PARE_FEU_DOCKER=oui` to `.env`: without this line, `./scripts/deployer.sh` refuses `APP_ECOUTE=0.0.0.0`.
- Write a value that contains `$` between single quotes (`'…'`): Docker Compose reads `$` as a variable.
- Then `chmod 600 .env`. Verify: `docker compose -f compose.production.yml config --quiet` says nothing (file readable, variables complete).

## First go-live

1. `./scripts/deployer.sh`: the first build takes several minutes (tests included). It ends with « ✅ Site en ligne ». Verify from the computer: `pulse-aidd sonder https://<domaine> --texte "<nom du projet>"`, then `pulse-aidd sonder https://<domaine>/api/sante`.
2. Provider's proxy instead of Caddy: at the provider, set the redirection of the domain to the server's `APP_PORT` port, and the HTTPS certificate; then redo the check of step 1.
3. On failure: `./scripts/deployer.sh journal` (the site), or `docker compose -f compose.production.yml logs migrations` (the migrations); the message gives the cause. The previous site stays live.

## Next go-lives

Send the code to `main` (`/pulse:deploy`), which puts nothing live, then run on the server: `cd ~/site && ./scripts/deployer.sh`. A changed `.env` variable applies after `./scripts/deployer.sh` (the site restarts with it).

## Retour arrière

- **Le site** : `./scripts/deployer.sh retour` remet l'image d'avant en ligne (une seule version en arrière). La mise en ligne suivante reprend la dernière version de `main`.
- **Les données**, base sur le serveur, seulement si une migration ou une écriture les a abîmées, avec l'accord de la personne (tout ce qui a été écrit depuis la copie est perdu) : `ls sauvegardes/` (la copie d'avant la mise en ligne en cause : `avant-mise-en-ligne-AAAAMMJJ-HHMMSS.dump`, heure UTC), puis `docker compose -f compose.production.yml exec -T db pg_restore --clean --if-exists -U app -d app < sauvegardes/<fichier>.dump`. Base Neon : comme les valeurs du pack (Restore from history).
- **Dans quel ordre** : le site d'abord, puis les données si besoin. Une migration qui ajoute seulement des tables ou des colonnes laisse l'ancienne version fonctionner.
- **Copies hors du serveur** : les copies de `sauvegardes/` disparaissent avec le serveur ; activer les sauvegardes du serveur chez le fournisseur, ou rapatrier une copie de temps en temps (`scp <compte>@<adresse>:site/sauvegardes/<fichier>.dump .`).
- **Répété le** : jamais (date du dernier essai guidé par `/pulse:deploy production`, AAAA-MM-JJ)

Sources: https://nextjs.org/docs/app/api-reference/config/next-config-js/output (2026-11-18) ; https://github.com/vercel/next.js/tree/canary/examples/with-docker ; https://docs.docker.com/compose/how-tos/profiles/ ; https://docs.docker.com/reference/compose-file/services/#depends_on ; https://docs.docker.com/engine/install/ubuntu/ ; https://caddyserver.com/docs/quick-starts/reverse-proxy ; official images checked on Docker Hub on 2026-11-23 (`node:26-slim`, Node.js 26 LTS ; `postgres:19-alpine` ; `caddy:2.11`).
