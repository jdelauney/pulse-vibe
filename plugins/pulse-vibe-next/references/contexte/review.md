# Pulse Next.js pack – to review

Stack-specific checks, on top of the Pulse quality checklists:

- **Generated files, outside the findings**: `drizzle/meta/**` and the migration SQL produced by `npm run db:generate` (review only their consistency with the tables, below), `src/components/ui/` (shadcn/ui components installed as is), `next-env.d.ts`, `package-lock.json`.

- **Every action** in `actions/` is built on `actionConnectee` (or `actionPublique` for a public page, with its reason) with `.metadata({ nom: "…" })` (the action's name, before `.action(…)`) and `.inputSchema(...)`, and its write query filters by `ctx.utilisateur.id` (ownership condition). An action that takes the user's identifier in its inputs: 🔴 Critique.
- **Every read** of personal data filters by the signed-in person (`utilisateurConnecte()`), without `"use cache"` (or per the documented per-person caching model).
- `import "server-only"` present in the files of `src/db/`, `src/adapters/`, `queries/`, and in `src/config/env.ts`, `src/lib/logger.ts`.
- No secret variable prefixed `NEXT_PUBLIC_`; secrets read through `env` (`@src/config/env`, server only), public variables through `envPublic` (`@src/config/env-public`) in client components. Direct `process.env` stays normal for `NODE_ENV`, `VERCEL`, `LOG_LEVEL`, `SITE_URL` and in `src/config/`.
- `dangerouslySetInnerHTML` only after `isomorphic-dompurify`.
- `proxy.ts` (root): `matcher` present, no access decision that is not repeated server-side; a single database read allowed: the existence of published content for a real 404 (light query, `seo` recipe, step 6).
- Dynamic reads under `Suspense`; no `export const dynamic`, `revalidate` or `runtime`; `error.tsx` with `retry`.
- Logs without password, token or personal data.
- React components: checklist of `react.md` (`pulse-aidd pile reference react.md`, § 7) for each component of the diff.
- Colors by theme role, no raw Tailwind color in components (outside `src/components/ui/`).
- `drizzle/` migrations consistent with the tables of `src/db/<domaine>/*.table.ts` (no `drizzle-kit push` on the shared database).
- Security: `pulse-aidd defauts` on the diff; tools of `src/lib/securite/` (`pulse-aidd pile contexte security`).
- Architecture: each file in its place ("Code architecture"); `npm run check` (imports between layers and component levels) and `npm test -- tests/structure.test.ts` (20 files per folder, tests in `__tests__/`) pass.
