# Pulse Next.js pack – for /pulse:tech

Once the stack is chosen:

1. **Database**: ask one question: « Neon pour tout » (recommended, nothing to install) or « PostgreSQL dans Docker en local, Neon en ligne » (the development database on the computer; Docker Desktop to install). If a MariaDB or MySQL database is imposed: say what it requires, then take « MariaDB partout » ("Requirements" of `pulse-aidd pile reference base-mariadb.md`).
2. **Hosting**: ask one question: « Vercel » (recommended, nothing to maintain), « un serveur avec Docker » or « un serveur sans Docker » (rented for a few euros a month; the user keeps it up to date and runs each go-live there; for a server managed by its provider, choose « sans Docker »). With the question, say what a server requires ("Requirements" of `pulse-aidd pile reference hebergement-docker.md` or `hebergement-serveur.md`). If a server is chosen, ask one more question: online database at Neon or PostgreSQL on that server (MariaDB: on that server, or the provider's).
3. Write `docs/technical.md` with the values below (lines `**Hébergement**` and `**Base**` included; server, MariaDB: with their sheet's replacements), adapted to the project (data and access control from the PRD) and to the chosen database.
4. **Setup**: follow the « Mise en place » section of the values. Docker: guide Docker Desktop step by step (`pulse-aidd pile reference docker.md`). Install the skeleton with `pulse-aidd pile squelette --nom "<nom>" --description "<phrase>"` (Docker locally: `--base postgres`; MariaDB: `--base mariadb`; server: `--hebergement docker|serveur`): it keeps `CLAUDE.md`, `README.md` and the Pulse documents, and completes `.gitignore` and `.env.example`. Then `npm install` and `npx playwright install chromium`. For `README.md`, fill in badges, technologies, installation and usage from `pulse-aidd pile reference readme.md` (steps depending on the database).
5. Check that everything passes: `npm run check`, `npm run typecheck`, `npm test`, then `npm run dev` (the home page shows the project's name).
6. Theme (if `docs/design.md` exists): `pulse-aidd pile reference theme.md`.
7. **Online from day one** (if the user accepts): the start page needs no environment variable; link the GitHub repository to Vercel (server: follow its sheet, "First go-live"), then run `pulse-aidd sonder <adresse> --texte "<nom du projet>"`.

## Offered checks (Next.js)

Once the setup is done, offer them per `pulse-aidd reference controles-proposes.md`.

- **`secrets-publics`**: a public variable never carries a secret.
  - Condition: the `app/` or `src/` folder exists.
  - Sentence: « Voulez-vous que Pulse refuse qu'un mot de passe ou une clé secrète soit mis dans une variable visible par tous les visiteurs ? »
  - Line:

```
- Aucun secret dans une variable publique. — Contrôle : interdit `/NEXT_PUBLIC_\w*(SECRET|PRIVATE)/` dans `app/`, `src/`
```

The other patterns studied (`<img>` tags, `console.log`, `dangerouslySetInnerHTML`) can match legitimate code: they stay instructions.
