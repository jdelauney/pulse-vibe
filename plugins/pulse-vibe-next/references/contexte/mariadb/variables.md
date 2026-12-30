# Pulse Next.js pack – MariaDB database, environment variables

- **The database**: `DATABASE_URL` alone (`mysql://<compte>:<mot de passe>@<hôte>:<port>/<base>`), for the application and the migrations; no `DATABASE_URL_DIRECT`, no Neon variable. Write a special character of the password as `%XX` in the address (a password from `openssl rand -hex 32` has none).
- **Vercel**: `DATABASE_URL` in Production (type Secret), from `.env.envoi`. In Preview, only if a second database exists for previews: that second database's address.
- **Docker**: `MARIADB_PASSWORD` in the server's `.env`, generated on the server; `DATABASE_URL` is derived from it.
- **Renew the password**: change it in the database (`alter user 'app'@'localhost' identified by '<nouveau>'`, typed by the user in `sudo mariadb`; online service: its interface), then in `DATABASE_URL`, then restart the site (`pulse-aidd secrets redeployer`). Docker: `docker compose -f compose.production.yml exec db mariadb -u app -p app` (asks for the old password), then `alter user current_user() identified by '<nouveau>';`, then `MARIADB_PASSWORD` in `.env` and `./scripts/deployer.sh`.
