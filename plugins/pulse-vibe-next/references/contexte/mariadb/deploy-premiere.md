# Pulse Next.js pack – MariaDB database, first go-live

Prepare the database following `pulse-aidd pile reference base-mariadb.md`, section of the hosting noted in `docs/technical.md`. On Vercel, these instructions replace the Neon steps above (no integration, no key, no branch backup):

- **Vercel**: the user creates the database at the chosen service (Europe, encrypted connections), then puts its address in `.env.envoi` (`DATABASE_URL=mysql://…`, `?ssl={"rejectUnauthorized":true}` if the service encrypts): `pulse-aidd secrets envoyer DATABASE_URL --env production --depuis .env.envoi --vider`. Verify: `pulse-aidd secrets inventaire` shows `DATABASE_URL` in Production; after the go-live, the build log displays « Migrations appliquées »; the user checks in the service's interface that its automatic backup is active.
- **Server** (docker or serveur): the database lines of the server's `.env` and the database preparation come from the same sheet; the copy before each go-live uses `mariadb-dump`.
- Check that the site responds: `pulse-aidd sonder <adresse>/api/sante` (200 when the database responds).
