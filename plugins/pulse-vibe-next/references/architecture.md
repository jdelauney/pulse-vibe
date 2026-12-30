# Code architecture (Next.js pack)

Simplified hexagonal: business logic at the center, database and services around it, Next.js at the edge. Business logic, storage and services are **classes** (SOLID, named patterns): entities, use cases, repositories and adapters; ports are `interface`s. Actions, queries, Route Handlers, components, hooks and stores follow the Next.js and React conventions (functions). Each file has a single place; Biome and the test `tests/structure.test.ts` check it.

## 1. File tree

```
app/                              routes : pages fines qui rendent des containers
├── (public)/  (connecte)/  (admin)/
├── api/<service>/route.ts        Route Handlers : délèguent à features/<domaine>/webhooks/
├── layout.tsx  page.tsx  globals.css  error.tsx  global-error.tsx  not-found.tsx
├── robots.ts  sitemap.ts  opengraph-image.tsx  icon.tsx  apple-icon.tsx  favicon.ico
proxy.ts                          renvoi rapide vers /connexion (à côté d'app/)
src/
├── core/                         métier pur
│   ├── shared/result.ts          Result, ok(), echec()
│   └── <domaine>/                <sujet>.entity.ts (classe), .rules.ts, .errors.ts, <sujet>-repository.port.ts (interface), use-cases/ (classes)
├── db/
│   ├── db-client.ts              getDb(), type Db
│   └── <domaine>/                <sujet>.table.ts, <sujet>.repository.ts (classe qui implémente le port)
├── features/<domaine>/
│   ├── actions/                  <action>.action.ts (écritures)
│   ├── queries/                  <lecture>.query.ts (lectures)
│   ├── schemas/                  <sujet>.schema.ts (Zod partagés formulaire ↔ action)
│   ├── components/               containers/, sections/, composites/, elements/
│   ├── hooks/                    hooks des containers
│   └── constants/  types/  webhooks/
├── adapters/<service>/           <service>.adapter.ts (classe qui implémente le port) : e-mail, fichiers, paiement ; auth : configuration de Better Auth
├── components/ui/                primitives shadcn
├── components/shared/            elements/, composites/, sections/ communs à plusieurs features
├── providers/  hooks/  stores/  types/  constants/
├── lib/                          utils.ts, logger.ts, safe-action.ts, auth-client.ts, seo/, errors/, helpers/<catégorie>/
└── config/                       env.ts, site.ts, projet.ts
tests/helpers/                    base de test, aides
e2e/                              parcours Playwright
drizzle/                          migrations
```

- Create a folder when writing its first useful file.
- **20 files at most per folder** (except `src/components/ui/`). Beyond that, split by topic: `sections/liste/`, `sections/formulaire/`, `use-cases/paiement/`.
- Aliases: `@app/…` for `app/`, `@src/…` for `src/`. Within one folder, relative import (`./facture.rules`).
- `src/lib/auth-client.ts` (Better Auth client, runs in the browser) stays in `lib/`; `src/adapters/auth/` holds the server configuration of Better Auth (`server-only`).
- Tables sit one level below `src/db/`: `src/db/<domaine>/<sujet>.table.ts` (pattern read by `drizzle.config.ts`).
- `npm run db:generate` needs at least one table: the first US that stores data creates it.
- Create only when a task uses them: `app/@modal/`, `app/[...catchAll]/`, `src/db/seed/`, `tests/fixtures/`.

## 2. Mirrored domains and imports between features

- A domain has the same name, taken from the glossary, in `src/core/`, `src/db/` and `src/features/` (e.g. `factures`). For a new domain, create only the mirror folders that receive a file.
- Role of each tree: `core` = the rules; `db` = storage; `features` = display and triggering (actions, reads, screens).
- **No re-export file** (`index.ts` that re-exports, `export *`): import directly the file that defines the element. Biome checks it (`noBarrelFile`, `noReExportAll`).
- A feature imports from another feature only its `actions/`, `queries/` and `components/`. A need shared by two features goes to `src/core/shared/`, `src/components/shared/` or `src/lib/`.

## 3. Dependency direction

`app → features → core`; `db` and `adapters` implement the ports of `core`.

| Folder | Imports | Leaves out |
|---|---|---|
| `src/core/` | `src/core/` only | Next, React, Drizzle, `server-only`, `db/`, `adapters/`, `features/`, `lib/`, `config/`, `app/` |
| `src/db/` | `src/core/` (ports, types), `drizzle-orm`, `src/config/`, `src/lib/` | Next, `features/`, `adapters/`, `app/` |
| `src/adapters/` | `src/core/` (ports, types), `src/config/`, `src/lib/`, the service's SDK | `features/`, `db/`, `app/` |
| `src/lib/` | `src/config/`, `src/lib/`, `src/adapters/` (e.g. `safe-action.ts` reads the session through `src/adapters/auth/`), libraries | `features/`, `app/`, the business logic of `core/` (its types stay allowed) |
| `src/features/` | `core/`, `db/`, `adapters/`, `components/`, `lib/`, `config/`, `hooks/`, `stores/` | `app/` |
| `app/` | everything: it is the assembly | — |

- Exception: `src/adapters/auth/` also imports `src/db/` (Better Auth tables), declared in `biome.json`. `auth.adapter.ts` also assembles its compromised-password detector from `src/adapters/hibp/` (recipe `connexion`) and its e-mail sender through `getEnvoyeurEmail()` of `src/adapters/email/` (recipes `envoi-email` and `email`).
- An adapter that serves as a server-side guard (e.g. `src/adapters/turnstile/`, recipe `formulaire-public`) may read the request headers (`next/headers`) and return the action error (`returnServerError`).
- `src/lib/securite/`: stateless security tools (stack sheet § 4).
- The request limit is assembled in `src/lib/limite.ts` (recipe `limite`): this file chooses the limiter (`src/db/limite/`, `src/adapters/limite/` or memory), reads the request headers and returns the action error. It is the only file of `src/lib/` that imports `src/db/`.

`import "server-only"` at the top of each file of `src/db/`, `src/adapters/`, `queries/`, and of `src/config/env.ts`, `src/lib/logger.ts`. Client components read their public variables through `src/config/env-public.ts` (without `server-only`). Files of `actions/` start with `"use server"`.

## 4. Components: containers and display components

**What a component imports** decides its level.

| Level | Role | Imports | Leaves out |
|---|---|---|---|
| `containers/` (`<nom>.container.tsx`) | reads the data (query, session, store), connects the actions, passes props | `queries/`, `actions/`, `hooks/`, `stores/`, `sections/` and below, other containers of the feature | `db/`, `adapters/`, `drizzle-orm` |
| `sections/` | a screen block (list, form, header) built from props | `composites/`, `elements/`, `components/ui`, `components/shared`, `lib/`, `core/` (types, pure constants) | `actions/`, `queries/`, `hooks/`, `stores/`, `containers/`, `db/`, `adapters/` |
| `composites/` | a few combined elements (card, table row) | `elements/`, `components/ui`, `components/shared/elements`, `lib/`, `core/` (types, pure constants) | same + `sections/` |
| `elements/` | a single thing (status badge, formatted amount) | `components/ui`, `lib/`, `core/` (types, pure constants) | any other feature component |

- A page of `app/` renders containers (or sections without data), each under `<Suspense>` if it reads data. Exception: a public `slug` page calls `notFound()` at the top level, without `<Suspense>` around it (stack sheet, rule 42).
- Display components receive all their data through typed props; visual state (`useState` for open/closed) stays allowed.
- Only containers call the `hooks/` of their feature.
- **Form**: the section holds the fields (TanStack Form + `Field`) and the Zod validation in the browser; it receives `envoyer(valeurs)` and `erreurServeur` as props. `envoyer` always has the same shape, `(valeurs) => Promise<boolean>`: `true` when the action succeeded (the section may then clear the form), `false` otherwise. The container (client) calls `useAction(action)` and passes these two props to the section.

## 5. Write

```
container (client) → actions/<action>.action.ts → [core/<d>/use-cases/<action>.use-case.ts] → port ← db/<d>/<sujet>.repository.ts
```

1. The action validates the input (`actionConnectee.inputSchema(schema)`) and takes the identity from `ctx.utilisateur.id`.
2. **Use case only with at least one business rule or at least two ports**; otherwise the action calls the repository directly.
3. Constructor assembly: the action creates the objects and passes the repository to the use case (`new PayerFacture(new DrizzleFactureRepository(getDb())).executer(entree)`); it is the only place that chooses an implementation.
4. The use case returns a `Result`; the action translates a failure into a message (`returnServerError(MESSAGES[resultat.raison])`).
5. The action refreshes the screen (`refresh()`, `updateTag(tag)`) then returns only what the screen displays.
6. The repository puts the ownership condition (`utilisateurId`) in the query (stack sheet, § 3).

## 6. Read

```
page (app/) → <Suspense> → container (serveur) → queries/<lecture>.query.ts → db/<d>/<sujet>.repository.ts
```

- The query is `server-only`; it holds what is specific to Next: `"use cache"`, `cacheLife`, `cacheTag`, `notFound()`.
- A read goes directly to the repository, without a use case.
- The screen receives **plain data**: a read method for display returns plain objects (the entity's `<Sujet>Vue` type), or the query converts the entity with `versVue()`. A class instance stays on the server (a client component accepts only plain objects).
- A cached query (`"use cache"`) returns `null` when the data is missing; the container (and `generateMetadata`) calls `notFound()`, outside the cache.
- Cache tags of a domain: `features/<d>/constants/cache-tags.ts`.
- The session: `utilisateurConnecte()` in `features/compte/queries/utilisateur-connecte.query.ts`.

## 7. Webhooks

`app/api/<service>/route.ts` → `features/<d>/webhooks/<x>.webhook.ts` (checks the signature with the service's adapter) → use case. Return a technical error with `reponseErreur(erreur, contexte)` of `src/lib/errors/reponse-erreur.ts`. An address called by the browser (e.g. a measurement beacon) follows the same path, with an origin check (`Origin`) instead of the signature: it filters requests from other sites, without authenticating the sender.

## 8. Errors

| Kind | Born in | Travels as | Displayed by |
|---|---|---|---|
| Expected (business) | `core/<d>/<sujet>.errors.ts` (union of codes) | `Result` (`echec("code")`) | action: `features/<d>/constants/erreur-messages.ts` → `returnServerError`; query: `notFound()` |
| Technical (service down) | an adapter throws `ErreurService` (`src/lib/errors/erreur-service.ts`), message without secret, with `cause` | exception | `safe-action` (log + generic message); `reponseErreur()` in a Route Handler |
| Unexpected | anywhere | exception | `error.tsx`, `global-error.tsx`, server log |

`erreur-messages.ts` is a `Record<CodeErreur, string>`: a code without a message fails `npm run typecheck`.

## 9. Suffixes and naming

Kebab-case, `[nom].[suffixe].[extension]`, one file per action and per query.

| Suffix | Folder |
|---|---|
| `.entity`, `.rules`, `.errors`, `.port`, `.use-case` | `src/core/` |
| `.table`, `.repository` | `src/db/` |
| `.store` (global browser state) | `src/stores/` |
| `.adapter` | `src/adapters/` |
| `.action`, `.query`, `.schema`, `.webhook`, `.container` | `src/features/` |
| `.test` (in `__tests__/`), `.spec` (in `e2e/`) | tests |

## 10. Tests

| What | How | Where |
|---|---|---|
| `core` | unit, ports replaced by in-memory doubles | `src/core/<d>/__tests__/` |
| repositories | integration on the test database (`creerBaseDeTest()`), including the `utilisateurId` condition | `src/db/<d>/__tests__/` |
| `lib/`, `config/` | unit | `__tests__/` of the folder |
| actions, queries, containers | end-to-end journeys | `e2e/` |
| display components | no dedicated test by default; their typed props and the `e2e/` journeys cover them | — |

A test helper specific to a feature goes in the `__tests__/` of its tests (e.g. `sut-fichiers.ts`); a helper shared by several features goes in `tests/helpers/`.

## 11. Code models

Before writing an entity, a use case, a repository, an action or a container, read the complete example of each layer (domain `factures`): `pulse-aidd pile reference modeles-code.md`.
