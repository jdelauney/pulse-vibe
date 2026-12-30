# Pulse Next.js pack – go-live on a server, without Docker

`serveur` hosting: Node.js runs directly on a rented server (VPS, or server managed by the provider), started by a systemd service. Guide one step at a time: the user acts, then verify before the next step. They type the server commands in an SSH session (`ssh <compte>@<adresse du serveur>`, from the computer's terminal; on Windows too).

## Values of docs/technical.md

In place of the Vercel lines and sections of the pack's values (`pulse-aidd pile reference technical.md`):

- Line `**Hébergement** : serveur`, under `**Pack de pile Pulse** : next`.
- « Pile retenue » table, « Hébergement » row: `Serveur {{fournisseur}} : Node.js (nvm, version de .nvmrc), service systemd du compte du site ; HTTPS par {{Caddy | le proxy du fournisseur}}`. « Données » row: `{{PostgreSQL installé sur le serveur | Neon (Postgres), région Francfort}}`.
- Command « Déployer »: `sur le serveur, dans le dossier du site : ./scripts/deployer.sh` (installation, tests, copy of the database if it is on the server, migrations, build, restart); rollback: `./scripts/deployer.sh retour`.
- « Données et contrôle d'accès », « Où sont les données »: the server and the country of its data center, or Neon. « Sauvegarde et restauration »: database on the server, a copy (`pg_dump`) before each go-live in the server's `sauvegardes/` (the last 7), plus the server backups offered by the provider (to activate); Neon: as in the pack's values.
- Secrets: the server's `.env` file, entered by the user ("Variables" section below); `.env.example` stays the model.
- « Hébergement et mise en ligne » section: the provider and the plan, the domain name, who updates the server's system, Caddy or the provider's proxy.
- « Retour arrière » section: the one of this sheet, copied as is, in French.

## Why build on the server

`./scripts/deployer.sh` builds the site at each go-live, on the system that runs it: some modules, like the image optimizer, are compiled for a specific system. The live version keeps responding during the build, then the site restarts on the new version in a few seconds.

## Requirements

- A Linux **server** with SSH and systemd: a VPS on Ubuntu 26.04 LTS or 24.04 LTS (a few euros per month at a European provider; check price and data center country there), or a server managed by the provider. At least 2 GB of memory (needed by the build), 20 GB of disk. On a VPS, the user is responsible for the server: updates, security, backups.
- A **domain name** whose address points to the server (DNS record `A`, and `AAAA` if the server has an IPv6 address).
- The project's GitHub repository, readable by the server.

## Prepare the server (once)

The site runs under an account without administration rights: the SSH account on a managed server, a dedicated account on a VPS.

1. **VPS**: at the provider, create the server with Ubuntu, adding the computer's **SSH key** (without a key: `ssh-keygen -t ed25519`, then the public key `~/.ssh/id_ed25519.pub`). Then, with the administrator account: `sudo apt update && sudo apt upgrade -y`, `sudo apt install -y unattended-upgrades git curl`, the firewall (`sudo ufw allow OpenSSH`, `sudo ufw allow 80,443/tcp`, `sudo ufw enable`), and the site account: `sudo adduser --disabled-password site`, its SSH key (`sudo mkdir -p /home/site/.ssh && sudo cp ~/.ssh/authorized_keys /home/site/.ssh/ && sudo chown -R site:site /home/site/.ssh`), and `sudo loginctl enable-linger site` (the site restarts with the server, without an open session). Verify: `ssh site@<adresse>` opens a session without a password.
   **Managed server** (the provider keeps the system up to date): the SSH account provided is the site account. Verify: `ssh <compte>@<adresse>` opens a session, and `systemctl --user status` responds.
2. **Node.js**, under the site account, with nvm (https://github.com/nvm-sh/nvm): `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash`, then close and reopen the session. Verify: `nvm --version` responds.
3. **The code**: `git clone <adresse du dépôt> site`, then `cd site`. Private repository: a read-only deploy key (GitHub → the repository → Settings → Deploy keys → Add deploy key, the public key created on the server with `ssh-keygen -t ed25519`). Verify: `git pull` answers "Already up to date".
4. **The database**, if it is on the server (otherwise Neon: nothing to install): with the administrator account, `sudo apt install -y postgresql`, then `sudo -u postgres createuser --pwprompt app` (random password: `openssl rand -hex 32`, entered twice, kept for `.env`) and `sudo -u postgres createdb --owner app app`. PostgreSQL then listens on the server only. Managed server: create the database in the provider's interface; note its address. Verify: `psql "postgresql://app:<mot de passe>@localhost:5432/app" -c "select 1"`, typed by the user.
5. **The service**: `./scripts/deployer.sh installer` installs the Node.js version of `.nvmrc` and the site's service (`~/.config/systemd/user/<nom>.service`, from `deploiement/site.service`). Verify: it ends with « ✅ Node.js … et le service … sont prêts ».

## Variables: the server's .env file

The user creates `~/site/.env` on the server (`nano .env`), from `.env.example`; the values never go through the conversation. Server-specific lines:

- Always: `PULSE_ENV=production`, `SITE_URL=https://<domaine>`, then the recipes' variables.
- Database on the server: `DATABASE_URL` and `DATABASE_URL_DIRECT`, the same address `postgresql://app:<mot de passe>@localhost:5432/app`. Neon database: the two addresses of the main branch, `NEON_API_KEY` and `NEON_PROJECT_ID` (copy through a Neon branch before each migration, as on Vercel).
- MariaDB database (`**Base** : mariadb`): database preparation, `DATABASE_URL` line and data rollback of `pulse-aidd pile reference base-mariadb.md` ("serveur hosting"), in place of the PostgreSQL and Neon lines.
- Provider's proxy in front of the site: `PORT=<le port qu'il attend>` and `HOSTNAME=0.0.0.0` (without a proxy, the site listens on port 3000 of the server only, behind Caddy).
- Then `chmod 600 .env`.

## HTTPS

- **Nothing in front of the site (VPS)**: Caddy, which obtains and renews the certificate by itself. With the administrator account, install Caddy (official repository, https://caddyserver.com/docs/install, "Debian, Ubuntu, Raspbian"), then copy `deploiement/Caddyfile` to `/etc/caddy/Caddyfile`, replace `www.mon-site.fr` in it with the domain, and `sudo systemctl reload caddy`. Verify: `curl -I https://<domaine>` responds, once the site is started.
- **The provider has its own proxy**: Caddy is unnecessary. In the provider's interface, direct the domain to the site's port (the port it gives: `PORT` and `HOSTNAME=0.0.0.0` in `.env`); set the HTTPS certificate in the same place. The visitor's real address arrives in the `X-Forwarded-For` header.

## First go-live

1. `./scripts/deployer.sh`: it ends with « ✅ Site en ligne ». Verify from the computer: `pulse-aidd sonder https://<domaine> --texte "<nom du projet>"`, then `pulse-aidd sonder https://<domaine>/api/sante`.
2. On failure: the message names the step; `./scripts/deployer.sh journal` shows the site's log. The previous site stays live.

## Next go-lives

Send the code to `main` (`/pulse:deploy`), which puts nothing live, then run on the server: `cd ~/site && ./scripts/deployer.sh`. A changed `.env` variable applies after the restart: `systemctl --user restart <nom>` (the package name, in `package.json`), or the next go-live.

## Retour arrière

- **Le site** : `./scripts/deployer.sh retour` remet en ligne la version d'avant (les 3 dernières restent dans `versions/`). La mise en ligne suivante reprend la dernière version de `main`.
- **Les données**, base sur le serveur, seulement si une migration ou une écriture les a abîmées, avec l'accord de la personne (tout ce qui a été écrit depuis la copie est perdu) : `ls sauvegardes/` (la copie d'avant la mise en ligne en cause : `avant-mise-en-ligne-AAAAMMJJ-HHMMSS.dump`, heure UTC), puis `pg_restore --clean --if-exists --dbname "postgresql://app:<mot de passe>@localhost:5432/app" sauvegardes/<fichier>.dump`, tapé par la personne. Base Neon : comme les valeurs du pack (Restore from history).
- **Dans quel ordre** : le site d'abord, puis les données si besoin. Une migration qui ajoute seulement des tables ou des colonnes laisse l'ancienne version fonctionner.
- **Copies hors du serveur** : les copies de `sauvegardes/` disparaissent avec le serveur ; activer les sauvegardes du serveur chez le fournisseur, ou rapatrier une copie de temps en temps (`scp <compte>@<adresse>:site/sauvegardes/<fichier>.dump .`).
- **Répété le** : jamais (date du dernier essai guidé par `/pulse:deploy production`, AAAA-MM-JJ)

Sources: https://nextjs.org/docs/app/api-reference/config/next-config-js/output (2026-11-18: standalone output, copy of `.env` in the output) ; https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html ; https://caddyserver.com/docs/install ; https://github.com/nvm-sh/nvm (v0.41.0, checked on 2026-11-23).
