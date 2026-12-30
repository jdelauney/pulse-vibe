# Pulse Next.js pack – technical sections of the application's README

This stack's values for `README.md`, in the template of `pulse-aidd reference readme-projet.md`. `/pulse:tech` writes them once the skeleton is in place; implementing a recipe that needs a tool on the computer adds that recipe's line. Adapt these values to what the project really contains (versions of `package.json`, variables of `.env.example`).

## Badges

Major versions read from `package.json`:

```markdown
![Next.js <version>](https://img.shields.io/badge/Next.js-<version>-000000?logo=nextdotjs) ![React <version>](https://img.shields.io/badge/React-<version>-149eca?logo=react&logoColor=white) ![TypeScript <version>](https://img.shields.io/badge/TypeScript-<version>-3178c6?logo=typescript&logoColor=white)
```

## Base block

````markdown
## Technologies

- **Next.js <version>** et **React <version>** : les pages et le code serveur.
- **TypeScript** : le langage.
- **PostgreSQL (Neon)** et **Drizzle ORM** : les données.
- **Tailwind CSS** et **shadcn/ui** : l'interface.
- **Vitest** et **Playwright** : les tests.

## Installation

### Prérequis

- [Node.js](https://nodejs.org) 22.19 ou plus
- Un compte [Neon](https://console.neon.tech) (gratuit), avec un projet et une branche `dev` pour le développement

### Étapes

1. Récupérer le code et installer ses dépendances :

   ```bash
   git clone <adresse du dépôt>
   cd <dossier>
   npm install
   ```

2. Copier `.env.example` en `.env`, puis remplir ses variables :

   | Variable | Rôle | Où la trouver |
   |---|---|---|
   | `DATABASE_URL` | Adresse de la base utilisée par l'application | Neon, branche `dev`, bouton **Connect**, adresse « pooled » |
   | `DATABASE_URL_DIRECT` | Adresse directe, pour préparer les tables | Même écran, adresse sans `-pooler` |

3. Préparer les tables de la base :

   ```bash
   npm run db:migrate
   ```

## Utilisation

```bash
npm run dev
```

Puis ouvrir http://localhost:3000.

| Commande | Effet |
|---|---|
| `npm run dev` | Lance l'application en développement |
| `npm run build` | Construit la version de production |
| `npm run check` | Contrôle le style du code |
| `npm run typecheck` | Contrôle les types |
| `npm test` | Lance les tests |
| `npm run test:e2e` | Lance les tests dans un navigateur (une seule fois avant : `npx playwright install chromium`) |
````

Write step 3 only once the first migration exists (folder `drizzle/` present).

With PostgreSQL in Docker for development: the Neon prerequisite becomes « [Docker Desktop](https://www.docker.com/products/docker-desktop/), ouvert pendant le travail »; « PostgreSQL (Neon) » becomes « PostgreSQL (Docker en développement, Neon en ligne) »; steps 2 and 3 become:

````markdown
2. Copier `.env.example` en `.env` : ses adresses locales sont prêtes.
3. Lancer la base de développement, puis préparer ses tables :

   ```bash
   npm run db:up
   npm run db:migrate
   ```

   Pour arrêter la base : `npm run db:down`.
````

With MariaDB (`**Base** : mariadb`): the same steps 2 and 3 (`npm run db:up` also starts the test database) and the same Docker prerequisite; « PostgreSQL (Neon) » becomes « MariaDB ».

## Lines added by recipes

Add the line under « Utilisation », after the command table, and the variable it cites in the variable table.

Recipe `envoi-email`:

```markdown
- **E-mails en développement** : installer [Mailpit](https://mailpit.axllent.org/docs/install/), lancer `mailpit` dans un second terminal ; les e-mails envoyés s'affichent sur http://localhost:8025.
```

Recipe `paiement`:

```markdown
- **Paiements en développement** : installer [Stripe CLI](https://docs.stripe.com/stripe-cli) et lancer dans un second terminal `stripe listen --forward-to localhost:3000/api/stripe/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded`, puis copier le secret `whsec_…` affiché dans `STRIPE_WEBHOOK_SECRET` de `.env` et relancer `npm run dev`. Carte de test : 4242 4242 4242 4242.
```
