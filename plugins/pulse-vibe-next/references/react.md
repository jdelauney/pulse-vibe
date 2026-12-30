# React in the Next.js stack

React 19.3 with React Compiler, Next.js 16 (App Router, Cache Components). Each component's role (container, section, composite, element) is in "Code architecture" § 4; the behavior the user sees in `pulse-aidd qualite experience`; the appearance (theme, color roles, shadcn components) in `theme.md` and `/pulse:ui`. When in doubt about an API, read `node_modules/next/dist/docs/` and React's official documentation.

Each rule starts from a reflex of generated code (**reflex**), then says what to do (**here**) and why.

## 1. Server by default, client as low as possible

Reflex: `"use client"` at the top of the page as soon as a button reacts. Here, the page, the containers that read and the sections without interaction stay server components; `"use client"` goes on the smallest component that has a state, an effect or an event handler, because everything under `"use client"` goes into the browser code, and data reads can no longer happen there.

```tsx
// ✗ toute la page devient client pour un seul bouton
"use client";
export default function PageFactures() { /* liste, filtres, bouton « Archiver » */ }

// ✓ la page et la liste restent serveur ; seul le bouton est client
export default function PageFactures() {
  return <Suspense fallback={<ListeFacturesSquelette />}><ListeFacturesContainer /></Suspense>;
}
// src/features/factures/components/containers/archiver-facture.container.tsx : l'action se branche dans un container
"use client";
export function ArchiverFactureContainer({ id }: { id: string }) { /* useAction(archiverFacture), puis <BoutonArchiver surClic={…} /> de elements/ */ }
```

A server component can be passed as `children` to a client component: it stays server.

## 2. State: as close as possible, derived rather than copied

Reflex: a `useState` for each displayed value, and props copied into a state. Here, because two copies of the same data end up contradicting each other:

- **A computable value** (total, filtered list, label) is computed while rendering, without state: React Compiler avoids needless recomputation.
- **A prop stays a prop**: a state initialized from a prop no longer follows its changes.
- **State lives in the smallest component that needs it**; it moves up to the common parent only when two components share it.
- **State in the address with nuqs** (filters, sort, page, tab): it survives a reload and is shared by link; the client component that uses it is under `<Suspense>`. **Zustand** only for interface state shared between client components without a direct link. **TanStack Query** only for a very interactive screen (automatic refresh, infinite scroll), under `<Suspense>`.

```tsx
// ✗ copie à synchroniser
const [total, setTotal] = useState(0);
useEffect(() => setTotal(totalCentimes(articles)), [articles]);

// ✓ calculé à l'affichage
const total = totalCentimes(articles);
```

## 3. Effects: only to talk to the outside

Reflex: `useEffect` for everything. Here, an effect synchronizes the component with something **outside React** (subscription, timer, browser API, non-React library), because an effect that changes a state causes a second render, wrong values in between, and loops that are hard to follow.

| Reflex | Here |
|---|---|
| Effect that computes a value from state or props | Computation while rendering (§ 2) |
| Effect that reacts to a click or a submission ("when `envoye` becomes true, display…") | The code goes in the event handler |
| Effect that resets a state when a prop changes | `key={id}` on the component: React recreates it with a fresh state |
| Effect that reads data on mount | Server-side read (container + query, under `<Suspense>`) |
| Effect that tells the parent about a change | The parent passes a callback (`onChange`), called in the event |

```tsx
// ✗ remise à zéro par effet : un affichage avec l'ancien brouillon, puis un second
useEffect(() => setBrouillon(""), [factureId]);

// ✓ un composant neuf par facture
<FormulaireCommentaire key={factureId} factureId={factureId} />
```

## 4. Memoization: React Compiler handles it

Reflex: precautionary `useMemo`, `useCallback` and `React.memo`. Here, React Compiler is active: components stay simple, without these three tools, because added without measuring they complicate reading and gain nothing. An exception is written with its reason in a comment and the measurement that justifies it (`/pulse:perf`).

## 5. Component API: composition before booleans

Reflex: one more boolean prop per variant (`avecIcone`, `compact`, `sansBordure`), until they contradict each other. Here, because a component with ten booleans has hundreds of combinations never tried:

- **Content through `children`** (or one prop per slot: `actions`, `titre`) rather than one prop per piece of text or icon.
- **Variants through `cva`** (`variant: "defaut" | "danger"`), a single prop that chooses, rather than booleans.
- **Typed, minimal props**: the component receives what it displays (`facture`), not the page's whole object; name a callback `onX` (`onArchiver`).
- Define a component **at module level**: defined inside another component, it is recreated at each render and loses its state.

```tsx
// ✗
<CarteFacture facture={f} avecBoutonArchiver avecBadge compact />
// ✓
<CarteFacture facture={f} actions={<BoutonArchiver id={f.id} />} />
```

## 6. HTML first, ARIA next

Reflex: a `<div onClick>` as a button, with ARIA attributes to compensate. Here, the HTML element that already has the role (`<button>`, `<a>`, `<label>`, `<ul>`, `<nav>`, headings in order) comes first, because it brings keyboard, focus and screen reading without extra code. ARIA completes only what HTML does not say (`aria-label` of an icon button, `aria-invalid`, live region). shadcn components on Base UI already do it: keep them rather than rewriting them.

Compose shadcn components as their documentation describes (`npx shadcn@latest docs <composant>`), because a handmade assembly loses their accessibility links:

- **Field**: `Field` contains `FieldLabel`, the control, then `FieldDescription` or `FieldError`; in error, `data-invalid` on `Field` **and** `aria-invalid` on the control (recipe `connexion`).
- **Windows**: `Dialog`, `AlertDialog`, `Sheet` and `Drawer` always carry their title (`DialogTitle`…), hidden with `sr-only` when it must not be seen.
- **Status** (paid, overdue, draft): a `Badge` and its variant (`variant="destructive"`, `"secondary"`, `"outline"`); a role color only if no variant fits.
- **Dark mode**: through the variables of `.dark` (`theme.md`, rule 3); no `dark:` class outside `src/components/ui/`.

## 7. Checklist (implementation and review)

- [ ] `"use client"` only on the smallest interactive component; pages, reading containers and sections without interaction stay server.
- [ ] No computable value kept in a state; no prop copied into a state; state in the smallest component that needs it; filters, sort and page in the address (nuqs).
- [ ] Each `useEffect` synchronizes with something outside React; no reset or reaction to an event by effect (`key`, event handler).
- [ ] No `useMemo`, `useCallback` or `React.memo` without a written reason and a measurement.
- [ ] Variants through `cva`, content through `children` or named slots; typed, minimal props; components defined at module level.
- [ ] HTML elements that carry the role (button, link, label, list, headings); ARIA only as a complement.
- [ ] shadcn components composed as intended: complete `Field` with `data-invalid` and `aria-invalid` in error, a title on each window, status through `Badge`, no `dark:` class outside `src/components/ui/`.
