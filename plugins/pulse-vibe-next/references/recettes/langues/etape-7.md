### 7. Move the pages

1. Create the folder `app/[locale]/` (step 5 already put `page.tsx` there).
2. Move `error.tsx`, `not-found.tsx`, `(public)/` and `(connecte)/` into it:

<!-- deplacer: app/error.tsx vers: app/[locale]/error.tsx -->

<!-- deplacer: app/not-found.tsx vers: app/[locale]/not-found.tsx -->

<!-- deplacer: app/(public) vers: app/[locale]/(public) -->

<!-- deplacer: app/(connecte) vers: app/[locale]/(connecte) -->

3. Carry the project-specific content of `app/page.tsx` over to `app/[locale]/page.tsx` (step 5), then delete `app/page.tsx`.

<!-- supprimer: app/page.tsx -->

4. Leave in `app/`: `api/`, `global-error.tsx`, `globals.css`, `favicon.ico`, and the SEO files (`robots.ts`, `sitemap.ts`, `opengraph-image.tsx`, `icon.tsx`, `apple-icon.tsx`).
5. Delete `app/layout.tsx`, which step 8 replaces; first note what the project or another recipe added to it, to carry it over to the new layout.

<!-- supprimer: app/layout.tsx -->

6. In the moved pages and layouts, add `[locale]` to the keys of `PageProps` and `LayoutProps`: `PageProps<"/nouveau-mot-de-passe">` becomes `PageProps<"/[locale]/nouveau-mot-de-passe">`, `LayoutProps<"/">` becomes `LayoutProps<"/[locale]">`. `npm run typecheck` reports each key to fix. For the layout of the logged-in pages:

<!-- remplacer-ligne: app/[locale]/(connecte)/layout.tsx début: export default function LayoutConnecte( -->
```tsx
export default function LayoutConnecte({ children }: LayoutProps<"/[locale]">) {
```
