# Pulse Next.js pack – to go live on a server

`docker` or `serveur` hosting (« **Hébergement** » line of `docs/technical.md`), **GitHub** (repository), database on the server or **Neon**:

- Sending to `main` alone puts nothing live. After it, the user types `./scripts/deployer.sh` in the site folder, in their SSH session on the server. It fetches `main`, runs the tests, copies the database if it is on the server, applies the migrations, builds, then replaces the site. A failing step stops the rest: the live version stays the previous one.
- **Migrations**: run by `./scripts/deployer.sh` (`scripts/migrer.mjs`), just before the new version replaces the old one: the previous version's code still serves during the go-live. Removing or renaming a column or table, or changing its type, takes two go-lives (first the code that no longer uses it or accepts both forms, then the migration).
- No preview: try a working version locally (`npm run build`, then `npm run start`).
- Step by step, server commands and rollback: the hosting sheet, `pulse-aidd pile reference hebergement-docker.md` or `hebergement-serveur.md`.
- Proof: `pulse-aidd sonder <adresse> --texte "<nom du projet>"`, then `pulse-aidd seo <adresse> --essentiel`.
- IndexNow, only if `public/<clé>.txt` exists: send after the proofs, following "IndexNow" in the pack's Search Console instructions (`pulse-aidd pile reference contexte/search-console.md`).
