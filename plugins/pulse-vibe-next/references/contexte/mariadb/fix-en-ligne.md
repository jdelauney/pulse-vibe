# Pulse Next.js pack – MariaDB database, fix a problem on the live site

- **A 503 from `/api/sante`** points to the database: docker, `docker compose -f compose.production.yml ps` (`db` container) then `docker compose -f compose.production.yml logs db`; serveur, `systemctl status mariadb`; Vercel, the database service's status page and dashboard.
- **Frequent causes**: `Access denied` (password of `DATABASE_URL` changed, or a special character of the password to write as `%XX` in the address); `Too many connections` (the service plan's limit: each Vercel function opens its own connections); encrypted connection refused (`ssl` missing from the address, or requested when the service does not encrypt); full disk on the server (copies in `sauvegardes/`).
- **On the computer**: a test that stops on « La base MariaDB des tests ne répond pas » needs Docker Desktop open, then `npm run db:up`.
