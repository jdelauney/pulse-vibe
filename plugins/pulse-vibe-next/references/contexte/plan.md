# Pulse Next.js pack – for /pulse:plan

Technical design (section « Conception technique » of the plan):

- « Écrans »: each screen's route (`/factures`, `/factures/[id]`), public or in `app/(connecte)/`. Public screen: metadata with `metadonneesDePage()` (`src/lib/seo/seo.ts`), entry in `app/sitemap.ts`; a public detail page follows step 5 of the `seo` recipe.
- « Données »: for each table, its columns (amounts in cents, dates with time zone), its owner (`utilisateurId`) and the ownership condition checked in every write action.
- « Fichiers »: from "Code architecture" (`/pulse:plan`: displayed with these instructions; `/pulse:refine`: read `pulse-aidd pile reference architecture.md` before writing a new task's « Fichiers » line): `src/core/<domaine>/` (entities and rules, ports, use-cases: classes and interfaces), `src/db/<domaine>/` (table, repository), `src/features/<domaine>/` (`actions/`, `queries/`, `schemas/`, `components/`), the page in `app/`.
- **Recipes**: cite each recipe used (« Recette : connexion ») in the design and in the tasks concerned.
- **Entities**: a data type that is listed, created, edited and deleted makes a single task « Entité : <sujet> », built by the generator and kept in its own split: `pulse-aidd pile reference entite.md` § 5.

Task order within a recipe, each task delivering something tested:

1. **Table and migration**: `src/db/<domaine>/<sujet>.table.ts`, `npm run db:generate`, migration reviewed; the user applies `npm run db:migrate` to their database (« Action manuelle » line).
2. **Business rule**: the entity `src/core/<domaine>/<sujet>.entity.ts` (class, one method per rule; `<sujet>.rules.ts` for a rule covering several entities) and `.errors.ts`, unit tests of the `@unitaire` scenarios in `__tests__/`.
3. **Read**: repository (`src/db/<domaine>/<sujet>.repository.ts`, PGlite integration test), query (`queries/<lecture>.query.ts`), container and sections; then the page and its states (empty, loading, error).
4. **Write**: Zod schema (`schemas/<sujet>.schema.ts`), use-case if there is a business rule, action (`actions/<action>.action.ts`, `actionConnectee`), repository integration test; then the form (section + container).
5. **Path**: end-to-end test of the main scenario (`e2e/`).

A recipe brings its ready tasks (section "Ready plan tasks"): reuse them, numbered in the project's sequence, with the line « Recette : <nom> » in each task concerned. The `connexion` recipe comes before any US with personal data.

Before opening a site with sign-in to the public: the `limite` recipe. A form open to everyone (contact, quote, review): the `formulaire-public` recipe.
