# Pulse Next.js pack – for /pulse:rediger

Integrate a text from `docs/textes/<page>.md` into a page of the site:

- **Where the text goes**: in the section that displays this block of the page (`src/features/<domaine>/components/sections/`), or directly in `app/…/page.tsx` for a simple page without a feature (home, about). A section title becomes an `<h2>` (a single `<h1>` per page); each paragraph, a `<p>`.
- **Validated text**: copy it as is, glossary words included.
- **The expected action's button**: shadcn's `Button` component (`@src/components/ui/button`) for an action in the page; to go to another page, a link that looks like the button: `<Link href="…" className={buttonVariants()}>` (`buttonVariants` from the same file, `Link` from `next/link`).
- **The page's title and description** (browser tab, Google results): `metadonneesDePage({ titre, description, chemin })` of `src/lib/seo/seo.ts` (`pulse-aidd pile reference fiche.md`, rule 41), consistent with the text; `/pulse:seo textes` works on them in detail.
- **The text lives in the page or its sections**: the components of `src/components/ui/` stay generic, without site-specific text.
- **After integration**: `npm run check`, `npm run typecheck`, then `npm run build` (with the `.env` variables, or `SKIP_ENV_VALIDATION=1 npm run build` for a verification build); open the page locally (`npm run dev`).
