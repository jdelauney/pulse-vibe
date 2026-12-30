# Pulse Next.js pack – environment variables on the server

`docker` and `serveur` hosting.

- **Where**: the `.env` file of the site folder, on the server (`chmod 600`, never in Git). Docker: read when the containers start (`env_file` of `compose.production.yml`). Serveur: read by the site's service (`EnvironmentFile`) and at build time.
- **Entered by the user**: they open the file on the server (`nano .env`, in their SSH session) and paste the value; the value never goes through the conversation. `pulse-aidd secrets envoyer` and `generer --envoyer` do not write on the server: they say what to do (adapter code 3). Random value (`BETTER_AUTH_SECRET`, `FORMULAIRE_SECRET`, database password): the user runs `openssl rand -hex 32` on the server and pastes the result into `.env`. Value from a provider (Stripe key, SMTP password): they copy it from the provider's dashboard, or from `.env.envoi` on the computer, then empty the line in `.env.envoi`.
- **Which variables**: those of `.env.example`, plus the server-specific lines of the hosting sheet (`PULSE_ENV`, `SITE_URL`, database). Enter every required variable of `src/config/env.ts`: if one is missing, t3 env validation stops the start (docker) or the build (serveur).
- **A single production**: no preview on this host; trials with a test SMTP and test keys (Stripe `sk_test_…`) happen on the computer, with `.env`.
- **A changed variable applies after a restart**: docker, `./scripts/deployer.sh`; serveur, `systemctl --user restart <nom du paquet>`. `pulse-aidd secrets redeployer` recalls the command.
- **Inventory**: `pulse-aidd secrets inventaire` does not read the server (host columns show « ? »). Names present on the server, without the values: `cut -d= -f1 .env`, typed by the user.
- **Server accounts**: the computer's SSH key (to renew: add the new key to the server's `~/.ssh/authorized_keys`, try it, then remove the old one); the server's GitHub deploy key (read-only: GitHub → the repository → Settings → Deploy keys); the provider account, with two-step verification. Traces: `last` and `journalctl -u ssh` on a VPS (administrator account), the sign-in history at the provider.
