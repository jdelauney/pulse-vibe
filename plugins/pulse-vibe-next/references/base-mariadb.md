# Pulse Next.js pack – MariaDB (or MySQL) database

`mariadb` database: MariaDB in place of PostgreSQL on the computer, in tests and online. MySQL 8 plugs in the same way (same driver, `mysql2`); the pack's checks run on MariaDB. In the code, only the files of `src/db/` follow the dialect. Guide one step at a time: the user acts, then verify before the next step.

## When to offer it

- The database is imposed: an existing project or service already runs on MariaDB or MySQL, or the chosen host provides only MariaDB or MySQL.
- In every other case, recommend Neon (nothing to install on the computer).

## Requirements

- **Docker Desktop** on the computer (`pulse-aidd pile reference docker.md`), open during work: the development and test databases run in it (`npm run db:up`). If Docker is closed, `npm test` stops with a message that says what to do.
- **Online**, by hosting: `docker`, MariaDB in a container next to the site; `serveur`, MariaDB installed on the server, or the one the server's provider offers; `vercel`, an online MariaDB or MySQL service, chosen by the user: data center in Europe, encrypted connections (TLS) accepted from the Internet, automatic backups, enough simultaneous connections (each Vercel function opens its own).
- **Project CI**: a MariaDB service started at each check (`/pulse:cicd`).

## Values of docs/technical.md

In place of the Neon lines of the pack's values (`pulse-aidd pile reference technical.md`):

- Line `**Base** : mariadb`, under `**Hébergement**`.
- « Pile retenue » table, « Données » row: `MariaDB {{version de l'image du squelette}} ; Drizzle ORM (dialecte mysql) ; développement et tests : MariaDB dans Docker sur le poste ; en ligne : {{MariaDB sur le serveur (conteneur db) | MariaDB du serveur | service <nom>, <pays>}}`. « Tests automatiques » row: `Vitest (unitaires, et intégration sur la MariaDB Docker du poste : npm run db:up avant npm test ; en CI, un service MariaDB) ; Playwright (bout en bout)`.
- Commands « Lancer en local »: first `npm run db:up` (Docker Desktop open); stop: `npm run db:down`. « Tester »: `npm run db:up`, then `npm test`.
- « Données et contrôle d'accès », « Où sont les données »: the online database and the country of its data center. « Sauvegarde et restauration »: by hosting, below.
- Secrets, « Variables »: `DATABASE_URL` alone (`mysql://<compte>:<mot de passe>@<hôte>:<port>/<base>`), for the application and the migrations; locally, the one of `.env.example` (development credentials, no secret). No Neon variable.
- « Mise en place »: no Neon account; Docker Desktop (step 1); skeleton with `--base mariadb`; `npm install`, copy of `.env.example` to `.env`, `npm run db:up`, then `npm test`.
- « Retour arrière » section, « Les données »: the French text given for the hosting, below.

## docker hosting

- Server's `.env`: `COMPOSE_PROFILES=base` and `MARIADB_PASSWORD=<valeur>` (random, generated on the server: `openssl rand -hex 32`); `DATABASE_URL` stays absent: `compose.production.yml` derives it (database `db`, account `app`).
- Before each go-live, the `sauvegarde` service copies the database (`mariadb-dump`) into `sauvegardes/avant-mise-en-ligne-AAAAMMJJ-HHMMSS.sql.gz` (the last 7).
- « Les données, seulement si une migration ou une écriture les a abîmées, avec l'accord de la personne (tout ce qui a été écrit depuis la copie est perdu) : `ls sauvegardes/`, puis `gunzip -c sauvegardes/<fichier>.sql.gz | docker compose -f compose.production.yml exec -T db sh -c 'mariadb -u app -p"$MARIADB_PASSWORD" app'`, tapé par la personne. »

## serveur hosting

- The database on the server, with the administrator account: `sudo apt install -y mariadb-server` (MariaDB then listens on the server only; `mariadb-dump` is included). The user generates a password (`openssl rand -hex 32`), then types `sudo mariadb` themselves, and in the console: `create database app; create user 'app'@'localhost' identified by '<mot de passe>'; grant all on app.* to 'app'@'localhost'; exit`. Verify: `mariadb -h 127.0.0.1 -u app -p app -e "select 1"` (asks for the password). Provider's database: created in its interface (note the address), then `sudo apt install -y mariadb-client` for the copies.
- Server's `.env`: `DATABASE_URL=mysql://app:<mot de passe>@127.0.0.1:3306/app` (or the provider's address).
- Before each migration, `scripts/deployer.sh` copies the database (`mariadb-dump`, credentials passed through a file readable by the site account only) into `sauvegardes/avant-mise-en-ligne-AAAAMMJJ-HHMMSS.sql.gz` (the last 7). A failing copy stops the go-live.
- « Les données », same conditions as in "docker hosting": « `ls sauvegardes/`, puis `gunzip -c sauvegardes/<fichier>.sql.gz | mariadb -h 127.0.0.1 -u app -p app`, tapé par la personne. »

## vercel hosting

- The database service: the user creates the database at the chosen service, in Europe, and notes its address `mysql://…`. If the service requires an encrypted connection: append `?ssl={"rejectUnauthorized":true}` to the address.
- Variables: `DATABASE_URL` in Production (`pulse-aidd secrets envoyer DATABASE_URL`, or entered in Vercel). A preview never migrates the database. For it to read data: create a second database at the same service and put its address in `DATABASE_URL` in Preview.
- The migrations apply during the production build (`scripts/migrer.mjs --vercel`); the copy before migration is the service's automatic backup: check that it is active and note how many days back it goes.
- « Les données : la restauration du service, depuis son interface, à l'heure d'avant la migration (journal de construction Vercel, heure UTC), avec l'accord de la personne. »

Sources: https://orm.drizzle.team/docs/get-started-mysql ; https://orm.drizzle.team/docs/column-types/mysql ; https://sidorares.github.io/node-mysql2/docs ; https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump ; https://hub.docker.com/_/mariadb (image `mariadb:12.3`, checked on 2026-11-24).
