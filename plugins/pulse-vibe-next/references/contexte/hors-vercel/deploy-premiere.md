# Pulse Next.js pack – first go-live on a server

- Follow the sheet of the hosting declared in `docs/technical.md`: `pulse-aidd pile reference hebergement-docker.md` or `hebergement-serveur.md`, sections "Requirements", "Prepare the server", "Variables", then "First go-live". Guide one step at a time: give the exact command to copy, the user runs it on the server (SSH session), then verify before the next step.
- Before: the code is sent to `main` (GitHub); the server fetches it with `git clone`, then `git pull` at each go-live.
- **Variables**: the user writes the server's `.env` file themselves; no value goes through the conversation. `pulse-aidd secrets envoyer` does not write on the server: it says what to copy and where. Generate random values on the server itself (`openssl rand -hex 32`).
- **HTTPS**: if the provider has its own proxy in front of the site, set it in the provider's interface; otherwise, Caddy. The sheet covers both cases.
- **Database**: on the server, a copy (`pg_dump`) before each go-live, in `sauvegardes/`; Neon: a backup branch before each migration (`NEON_API_KEY` and `NEON_PROJECT_ID` in the server's `.env`), as on Vercel.
- Check that the site responds: `pulse-aidd sonder https://<domaine> --texte "<nom du projet>"`, then `pulse-aidd sonder https://<domaine>/api/sante` (200 when the database responds).
