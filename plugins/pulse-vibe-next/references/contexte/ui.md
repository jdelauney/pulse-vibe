# Pulse Next.js pack – for /pulse:ui

- **identite**: once `docs/design.md` is written and the skeleton in place, apply "The theme" (`pulse-aidd pile reference theme.md`; file `app/globals.css`, fonts in `app/polices.css`), then fill in « Dans le code » of `docs/design.md` with the file and the role → variable mapping. The variables file (`couleurs-variables` check) is `app/globals.css`.
- **maquettes**: tell each `pulse:designer` agent to use shadcn's common components (button, field, card, list, message) in their default look, styled by shadcn's CSS variables. The HTML mockups declare the **same variables**: under the block of `pulse-aidd brandkit css`, the roles (`--background`, `--foreground`, `--primary`, `--primary-foreground`, `--muted`, `--muted-foreground`, `--border`, `--ring`, `--input`, `--destructive`, `--radius`) cite those of the brandkit ("The theme") and are used in their CSS. The accent of `docs/design.md` (the action color) corresponds to `--primary`; shadcn's `--accent` is the hover surface. The retained mockup thus translates directly into components. Icons: Lucide (shadcn's), as SVG.
- **Motion** (polish, and implementation of a mockup that moves): `pulse-aidd pile reference mouvement.md`.
- **polish**: add a missing component with `npx shadcn@latest add <composant>`, then reread "The theme" (`pulse-aidd pile reference theme.md`), rules 5 and 8: the addition brings back shadcn's original colors and sizes; restore the 44 px targets and replace a hard-coded color with its role (`bg-primary`, `text-muted-foreground`…).
- **audit**: report every raw Tailwind color (`bg-blue-500`, `text-gray-600`) or hexadecimal value in a component, outside `src/components/ui/`, and every departure from shadcn composition (`pulse-aidd pile reference react.md`, § 6). In code mode, reread "The theme" (`pulse-aidd pile reference theme.md`), rule 2, for the focus halo.
- **Screen patterns → components** (shadcn on Base UI, checked on 2026-10-08; installation: `npx shadcn@latest add <composant>`):

| Pattern (`motifs.md`) | Component |
|---|---|
| Notification | `sonner` (already in the skeleton): `toast.success(message)`; undo: `toast(message, { action: { label: "Annuler", onClick: annuler } })`; error: `toast.error(message, { duration: Infinity, closeButton: true })` |
| Option buttons | `radio-group` in a form; `toggle-group` for a filter; `checkbox` for several choices |
| Drop-down list | `select`, or `native-select` |
| Selection with search | `combobox` |
| Side panel | `sheet`, `side={estTelephone ? "bottom" : "right"}` with `const estTelephone = useIsMobile()` (`@src/hooks/use-mobile`, installed with `sidebar`) |
| Modal window | `dialog`; destructive action: `alert-dialog`, action button in `variant="destructive"` |
| Data table | `table`, with the `liste` recipe (`pulse-aidd pile recette liste`); header visible while scrolling: in `table.tsx`, give the container (`data-slot="table-container"`) a maximum height and `overflow-y-auto`, and `TableHeader` `sticky top-0 bg-background` |
| Loading skeleton | `skeleton` |
| Empty state | `empty` |
| Chart | `chart`, theme colors `--chart-1` to `--chart-5`; `accessibilityLayer` on the chart (keyboard navigation) |
| Navigation | `sidebar` (side bar), `tabs`, `breadcrumb`, `dropdown-menu` |
