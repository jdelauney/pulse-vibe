# Pulse Next.js pack – for /pulse:perf code

The stack's measurement tools, for the procedure of `perf/code.md`. Write the measurement scripts in a temporary folder outside the project; measure on the PGlite test database, never on the Neon database.

| Metric | Measure with | Note |
|---|---|---|
| Time of a rule or use-case (`src/core/`) | Vitest's `bench()` (`npx vitest bench <fichier>` on a `*.bench.ts` file of the temporary folder) | Vitest gives median and spread |
| Duration of a query and its plan | PGlite integration test (`creerBaseDeTest()` of `tests/helpers/base-de-test.ts`), Drizzle query converted with `.toSQL()`, then `EXPLAIN ANALYZE` on PGlite | declare an index in `src/db/<domaine>/<sujet>.table.ts`, then `npm run db:generate` (migration reviewed, applied by the user) |
| Number of queries per screen (N+1) | count the queries of a query or container in the integration test | a batched read (`inArray`) or a join in the repository |
| Server-side time of an action or page | `npm run build` then `npx next start -p <port libre>`, time the response | never `npm run dev`: unoptimized code; a sleeping Neon database slows the first response |
| Rendering and reaction of a client component | React's `<Profiler id onRender>` around the component, in a Playwright trial | React Compiler active: first look for a copied state or an unneeded effect (`react.md` § 2 and 3) before any memoization |
| Weight of the code sent to the browser | `npx next analyze --output` (comparison: `--snapshot`) | `"use client"` lower in the tree, or `next/dynamic` for a large component (`contexte/perf.md`) |
