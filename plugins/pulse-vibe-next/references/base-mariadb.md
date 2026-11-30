# Pack Pulse Next.js – base MariaDB (ou MySQL)

Base `mariadb` : MariaDB à la place de PostgreSQL, partout : sur l'ordinateur, dans les tests et en ligne. MySQL 8 se branche de la même façon (même pilote, `mysql2`) ; les vérifications du pack tournent sur MariaDB. L'organisation du code ne change pas : seuls les fichiers de `src/db/` suivent le dialecte. Lu par `/pulse:tech` (valeurs de `docs/technical.md`) et par `/pulse:deploy` (pas à pas). Guider la personne une étape à la fois ; elle fait l'action, puis la vérification se fait avant l'étape suivante.

## Quand la proposer

- La base est imposée : un projet ou un service existant tourne déjà sur MariaDB ou MySQL, ou l'hébergeur choisi fournit seulement MariaDB ou MySQL.
- Sinon, Neon reste le choix recommandé (rien à installer sur l'ordinateur).

## Ce qu'il faut

- **Docker Desktop** sur l'ordinateur (`pulse-aidd pile reference docker.md`), ouvert pendant le travail : la base de développement et celle des tests y tournent (`npm run db:up`). Docker fermé, `npm test` s'arrête avec un message qui dit quoi faire.
- **En ligne**, selon l'hébergement : `docker`, MariaDB dans un conteneur à côté du site ; `serveur`, MariaDB installée sur le serveur, ou celle que le fournisseur du serveur propose ; `vercel`, un service MariaDB ou MySQL en ligne, choisi par la personne : centre de données en Europe, connexions chiffrées (TLS) acceptées depuis Internet, sauvegardes automatiques, nombre de connexions simultanées suffisant (chaque fonction de Vercel ouvre les siennes).
- **CI du projet** : un service MariaDB lancé à chaque contrôle (`/pulse:cicd`).

## Valeurs de docs/technical.md

À la place des lignes Neon des valeurs du pack (`pulse-aidd pile reference technical.md`) :

- Ligne `**Base** : mariadb`, sous `**Hébergement**`.
- Tableau « Pile retenue », ligne Données : `MariaDB {{version de l'image du squelette}} ; Drizzle ORM (dialecte mysql) ; développement et tests : MariaDB dans Docker sur le poste ; en ligne : {{MariaDB sur le serveur (conteneur db) | MariaDB du serveur | service <nom>, <pays>}}`. Ligne Tests automatiques : `Vitest (unitaires, et intégration sur la MariaDB Docker du poste : npm run db:up avant npm test ; en CI, un service MariaDB) ; Playwright (bout en bout)`.
- Commandes « Lancer en local » : d'abord `npm run db:up` (Docker Desktop ouvert) ; arrêt : `npm run db:down`. « Tester » : `npm run db:up`, puis `npm test`.
- Données et contrôle d'accès, « Où sont les données » : la base en ligne et le pays de son centre de données. « Sauvegarde et restauration » : selon l'hébergement, ci-dessous.
- Secrets, « Variables » : `DATABASE_URL` seule (`mysql://<compte>:<mot de passe>@<hôte>:<port>/<base>`), pour l'application et les migrations ; en local, celle de `.env.example` (identifiants de développement, sans secret). Aucune variable Neon.
- Mise en place : sans compte Neon ; Docker Desktop (étape 1) ; squelette avec `--base mariadb` ; `npm install`, copie de `.env.example` en `.env`, `npm run db:up`, puis `npm test`.
- Section « Retour arrière », « Les données » : celle de l'hébergement, ci-dessous.

## Hébergement docker

- `.env` du serveur : `COMPOSE_PROFILES=base` et `MARIADB_PASSWORD=<valeur>` (tirée au hasard sur le serveur : `openssl rand -hex 32`) ; `DATABASE_URL` reste absente : `compose.production.yml` la déduit (base `db`, compte `app`).
- Avant chaque mise en ligne, le service `sauvegarde` copie la base (`mariadb-dump`) dans `sauvegardes/avant-mise-en-ligne-AAAAMMJJ-HHMMSS.sql.gz` (les 7 dernières).
- Les données, seulement si une migration ou une écriture les a abîmées, avec l'accord de la personne (tout ce qui a été écrit depuis la copie est perdu) : `ls sauvegardes/`, puis `gunzip -c sauvegardes/<fichier>.sql.gz | docker compose -f compose.production.yml exec -T db sh -c 'mariadb -u app -p"$MARIADB_PASSWORD" app'`, tapé par la personne.

## Hébergement serveur

- La base sur le serveur, avec le compte administrateur : `sudo apt install -y mariadb-server` (MariaDB écoute alors sur le serveur seul ; `mariadb-dump` est compris). La personne tire un mot de passe (`openssl rand -hex 32`), puis tape elle-même `sudo mariadb`, et dans la console : `create database app; create user 'app'@'localhost' identified by '<mot de passe>'; grant all on app.* to 'app'@'localhost'; exit`. Vérifier : `mariadb -h 127.0.0.1 -u app -p app -e "select 1"` (mot de passe demandé). Base du fournisseur : créée dans son interface (noter l'adresse), puis `sudo apt install -y mariadb-client` pour les copies.
- `.env` du serveur : `DATABASE_URL=mysql://app:<mot de passe>@127.0.0.1:3306/app` (ou l'adresse du fournisseur).
- Avant chaque migration, `scripts/deployer.sh` copie la base (`mariadb-dump`, identifiants passés par un fichier lisible par le compte du site seul) dans `sauvegardes/avant-mise-en-ligne-AAAAMMJJ-HHMMSS.sql.gz` (les 7 dernières). Une copie qui échoue arrête la mise en ligne.
- Les données, mêmes conditions que ci-dessus : `ls sauvegardes/`, puis `gunzip -c sauvegardes/<fichier>.sql.gz | mariadb -h 127.0.0.1 -u app -p app`, tapé par la personne.

## Hébergement vercel

- Le service de la base : la personne crée la base chez le service choisi, en Europe, et note son adresse `mysql://…`. Connexion chiffrée demandée par le service : ajouter à l'adresse `?ssl={"rejectUnauthorized":true}`.
- Variables : `DATABASE_URL` en Production (`pulse-aidd secrets envoyer DATABASE_URL`, ou saisie dans Vercel). Une prévisualisation ne migre jamais la base ; pour qu'elle lise des données, une seconde base du même service, dont l'adresse va dans `DATABASE_URL` en Preview.
- Les migrations s'appliquent à la construction de la production (`scripts/migrer.mjs --vercel`) ; la copie d'avant migration est la sauvegarde automatique du service : la vérifier active, et noter combien de jours elle remonte.
- Les données : la restauration du service, depuis son interface, à l'heure d'avant la migration (journal de construction Vercel, heure UTC), avec l'accord de la personne.

Sources : https://orm.drizzle.team/docs/get-started-mysql ; https://orm.drizzle.team/docs/column-types/mysql ; https://sidorares.github.io/node-mysql2/docs ; https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump ; https://hub.docker.com/_/mariadb (image `mariadb:12.3`, relevée le 2026-11-24).
