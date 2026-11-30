# Pack Pulse Next.js – base MariaDB, variables d'environnement

- **La base** : `DATABASE_URL` seule (`mysql://<compte>:<mot de passe>@<hôte>:<port>/<base>`), pour l'application et les migrations ; ni `DATABASE_URL_DIRECT`, ni variable Neon. Un caractère spécial du mot de passe s'écrit en `%XX` dans l'adresse (un mot de passe tiré par `openssl rand -hex 32` n'en a pas).
- **Vercel** : `DATABASE_URL` en Production (type Secret), depuis `.env.envoi` ; en Preview seulement s'il existe une seconde base pour les prévisualisations.
- **Docker** : `MARIADB_PASSWORD` dans le `.env` du serveur, tiré sur le serveur ; `DATABASE_URL` s'en déduit.
- **Renouveler le mot de passe** : le changer dans la base (`alter user 'app'@'localhost' identified by '<nouveau>'`, tapé par la personne dans `sudo mariadb` ; service en ligne : son interface), puis dans `DATABASE_URL`, puis redémarrer le site (`pulse-aidd secrets redeployer`). Docker : `docker compose -f compose.production.yml exec db mariadb -u app -p app` (l'ancien mot de passe est demandé), puis `alter user current_user() identified by '<nouveau>';`, puis `MARIADB_PASSWORD` dans `.env` et `./scripts/deployer.sh`.
