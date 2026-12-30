# The theme: from the brandkit to shadcn

The theme lives in **`app/globals.css`**, as CSS variables that shadcn and Tailwind use everywhere (`bg-primary`, `text-muted-foreground`…). To translate the identity, replace the values of these variables: the components follow on their own.

## Mapping

The values come from the chosen brandkit: `pulse-aidd brandkit css` (file `docs/design/identite/retenue/brandkit.json`) gives the shades in OKLCH and the roles; `docs/design.md` (§ 6 to 8) summarizes it.

| Brandkit role | Variables of `:root` in `globals.css` |
|---|---|
| `--fond` | `--background` |
| `--surface` (cards, menus) | `--card`, `--popover` |
| `--texte` | `--foreground`, `--card-foreground`, `--popover-foreground` |
| `--texte-secondaire` | `--muted-foreground` |
| `--accent` (main action) | `--primary`; `--texte-sur-accent` → `--primary-foreground`; `--focus` → `--ring` (see rule 2) |
| `--accent-doux` (hovers, quiet areas) | `--secondary`, `--muted`, `--accent` (and their `-foreground`: `--texte`) |
| `--erreur` | `--destructive` |
| `--filet`; `--contour` | `--border`; `--input` |
| Charts (if any) | `--chart-1` to `--chart-5` |
| `--rayon-controle` | `--radius` (the other radii derive from it) |
| Text font | `pulse-aidd pile police "<famille>"` (role `texte`: `--font-sans`) |
| Heading font | `pulse-aidd pile police "<famille>" --role titres` (`--font-heading`) |
| Motion (`--duree-*`, `--courbe-*`, `--decalage`) | `:root` as is; `--ease-entree` and `--ease-sortie` in `@theme inline` (`mouvement.md`) |
| Display title (`--typo-affiche-*`, showcase site) | `:root` as is; the class `.affiche` of `pulse-aidd brandkit css` in `globals.css`, under `@layer components` |
| Code font (if any) | `pulse-aidd pile police "<famille>" --role code` (`--font-mono`) |

If the project has a sidebar: give `--sidebar-*` the background, text, accent and border values; `--sidebar-ring` always follows `--ring` (rule 2).

## Rules

1. **Values in OKLCH**, like shadcn: `oklch(0.55 0.18 250)` (lightness 0 to 1, chroma, hue in degrees). The brandkit already gives them this way; convert an older hexadecimal identity with `pulse-aidd brandkit oklch <couleur>`, and note it in « Dans le code » of `docs/design.md`. **Three layers** (the core's `regles-ui.md` § 1): the brandkit's shades go in `:root`, outside `@theme inline`, hence without a Tailwind class; the shadcn roles cite them (`--primary: var(--ocre-700);`). The components thus use only the roles.
2. **Contrasts measured** with `pulse-aidd contraste <couleur> <fond>` (transparency included: `oklch(0.205 0 0 / 50%)`): text on background, secondary text on background and on secondary surface (`--muted-foreground` on `--muted`: tabs, badges), `--primary-foreground` on `--primary`: at least 4.5:1. Chart colors (`--chart-1` to `--chart-5`) on `--background` and on `--card`: at least 3:1 (criterion 1.4.11), in `:root` and in `.dark`, which has its own values. `--input` and `--ring` on `--background`: at least 3:1 (field outlines and focus, criterion 1.4.11). For `--ring`, measure the focus halo, which the components draw at 50% opacity (`ring-ring/50`): its blend with the background must reach 3:1; on a light background, usually take the darkest shade of the accent. Correct the lightness of a value that is too weak, and tell the user about this correction.
3. **Dark mode** only if `docs/design.md` plans it. The skeleton ships a `.dark` block (contrasts checked) that nothing activates: without dark mode, delete this block when applying the theme. With dark mode: fill in `.dark` (each role keeps the hue of its light value, the lightness is inverted, and the saturation (chroma) follows the shade rule, the core's `regles-ui.md` § 1); `npm install next-themes`; in `app/layout.tsx`, `suppressHydrationWarning` on `<html>` and `<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>` (from `next-themes`) around the content of `<body>`; in `src/components/ui/sonner.tsx`, `const { theme = "system" } = useTheme()` (from `next-themes`) and `theme={theme as ToasterProps["theme"]}` in place of `theme="light"`; then a theme selector (https://ui.shadcn.com/docs/dark-mode/next).
4. **Fonts are served by the site**: `pulse-aidd pile police` fetches them from Bunny Fonts, copies their files into `public/fonts/`, declares them in `app/polices.css` and sets their role in `@theme inline` of `globals.css`; the replaced font loses its files. No request to another site at display time, and the security headers stay closed (`font-src 'self'`). The family name is the one on https://fonts.bunny.net; default weights: 400 to 700 for text, 600 and 700 for headings (`--graisses 400,600` for others).
5. **Components write no hard-coded color**: only the roles (`bg-primary`, `text-destructive`, `border-border`). A missing role color becomes one more variable in `:root` and `@theme inline`, named by its role.
6. **Links in text**: `underline underline-offset-3` and the accent color (`text-primary`).
7. **Check by eye**: `npm run dev`, then the home page and a screen with buttons, field, card, error message; on computer and on phone.
8. **44 px touch targets** on phone: the skeleton ships buttons and fields at `h-11` (44 px); the compact sizes (`xs`, `sm`, `icon-xs`, `icon-sm`) become compact only from `md:`. A component rewritten by `npx shadcn add` brings its own sizes back: `src/components/ui/__tests__/cibles-tactiles.test.ts` reports the difference.
