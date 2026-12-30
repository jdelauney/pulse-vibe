# Motion: from the brandkit to the code

**Translate the identity's motion system once, then use it in each component.** The rules (durations, curves, micro-interactions, choreography, reduced motion) are in the core's `regles-ui.md` § 6; the values in the « Mouvement » line of `docs/design.md` § 8; each screen's choreography in `docs/design.md` § 10 and the `note.md` of the chosen mockup. CSS is enough for micro-interactions; the `motion` library is for entrances, reveals and exits.

## 1. The values

- **CSS**: the « Mouvement » line of `pulse-aidd brandkit css` (`--duree-rapide`, `--duree-moyenne`, `--duree-lente`, `--courbe-entree`, `--courbe-sortie`, `--decalage`) goes in `:root` of `app/globals.css`, with the shades. In `@theme inline`: `--ease-entree: var(--courbe-entree); --ease-sortie: var(--courbe-sortie);`, which give the classes `ease-entree` and `ease-sortie`. Write durations as `duration-(--duree-rapide)`.
- **JavaScript**: `src/config/mouvement.ts` repeats the same values for `motion`, in seconds:

```ts
// Valeurs de docs/design.md § 8 (ligne « Mouvement ») : un changement d'identité se reporte ici et dans globals.css.
type Courbe = [number, number, number, number];
export const MOUVEMENT: { rapide: number; moyenne: number; lente: number; decalage: number; entree: Courbe; sortie: Courbe } = {
  rapide: 0.15, moyenne: 0.3, lente: 0.7, decalage: 0.06,
  entree: [0.25, 1, 0.5, 1], sortie: [0.5, 0, 0.75, 0],
};
```

## 2. Micro-interactions in CSS

Each interactive element responds to hover, focus and press (`regles-ui.md` § 6), with Tailwind classes; movements go under `motion-safe:`, color changes stay for everyone.

- **Button**: in the base class of the `cva` of `src/components/ui/button.tsx`, `transition-[color,background-color,box-shadow,transform] duration-(--duree-rapide) ease-entree motion-safe:active:scale-[0.98]`.
- **Clickable block or row**: `transition-transform duration-(--duree-moyenne) ease-entree motion-safe:hover:translate-x-1`, or a revealed line (`scale-x-0` to `group-hover:scale-x-100`, `origin-left`).
- **Link that underlines itself**: a shared class in `app/globals.css`, used everywhere:

```css
@utility lien-trace {
  background: linear-gradient(currentColor, currentColor) no-repeat 0 100% / 0 1px;
  transition: background-size var(--duree-moyenne) var(--courbe-entree);
  &:hover, &:focus-visible { background-size: 100% 1px; }
}
```

- Each transition names its properties (`transition-[…]`, `transition-transform`, `transition-opacity`): `transition-all` also animates the layout.

## 3. Entrances, reveals and exits with `motion`

Chosen library: **`motion`** (formerly Framer Motion), MIT license, React 18 and 19; version 14.14.0 verified on 2026-11-23 on the npm registry and on https://motion.dev/docs/react. Install it when the chosen mockup plans an opening sequence, scroll reveals or animated exits: `npm install motion` (latest published version).

- **Reduced-motion preference**: put a single `MotionConfig reducedMotion="user"` around the content, in `app/layout.tsx`; `motion` then cuts movements and keeps fades (`regles-ui.md` § 6). This provider is a client component, `src/components/shared/elements/mouvement-config.tsx` (`"use client"`, it receives `children`).
- **Client components as low as possible** (`react.md` § 1): the page and sections stay server and are passed as `children` to the motion components, the only ones with `"use client"`:

```tsx
// src/components/shared/elements/revelation.tsx
"use client";
import { motion, stagger } from "motion/react";
import { MOUVEMENT } from "@src/config/mouvement";

const groupe = { cache: {}, visible: { transition: { delayChildren: stagger(MOUVEMENT.decalage) } } };
const element = {
  cache: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: MOUVEMENT.lente, ease: MOUVEMENT.entree } },
};

// Révèle ses enfants une seule fois, en décalé, quand le groupe entre à l'écran.
export function Revelation({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial="cache" whileInView="visible" viewport={{ once: true }} variants={groupe}>
      {children}
    </motion.div>
  );
}

export function ElementRevele({ children }: { children: React.ReactNode }) {
  return <motion.div variants={element}>{children}</motion.div>;
}
```

- **Opening** (display title, main image): `initial={{ y: 24 }}` and `animate={{ y: 0 }}`, without `opacity: 0`, so that the element that sets the display speed measure (LCP) is visible from the first render; the supporting text and the action follow in `Revelation`.
- **Scroll-linked effect** (one or two per page): `useScroll` and `useTransform` from `motion/react`, on `transform` only, 10% of the image height at most; make a fixed column of scroll storytelling in CSS (`sticky top-…`).
- **Exits** (menu, panel, notification): `AnimatePresence` from `motion/react` around the disappearing element, `exit` with `MOUVEMENT.sortie` and `MOUVEMENT.moyenne`. shadcn components already animate their windows and menus: keep them as they are.
- Animate `transform` and `opacity`; animate a changing layout (width, height, position) with `motion`'s `layout` property, which goes through `transform`.

## 4. Checklist

- [ ] Motion values in `:root` of `app/globals.css` and `src/config/mouvement.ts`, identical to `docs/design.md` § 8; no duration or curve hard-coded in a component.
- [ ] Hover, visible focus and press on each interactive element; movements under `motion-safe:`; animated properties named.
- [ ] `MotionConfig reducedMotion="user"` in `app/layout.tsx` as soon as `motion` is installed.
- [ ] `"use client"` only on motion components; server pages and sections passed as `children`.
- [ ] Opening title and main image visible from the first render (no starting opacity at 0).
- [ ] Choreography matching `docs/design.md` § 10: reading order, stagger, single reveal.
