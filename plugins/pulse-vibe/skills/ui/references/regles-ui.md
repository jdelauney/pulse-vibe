# Interface rules

**They apply to a mockup as to a real screen.** Severities: 🔴 blocking, 🟠 important, 🟢 finish. Registers: `outil` (to use), `vitrine` (to persuade).

## 1. Color

Choose the **strategy** (how much of the screen color occupies) before the colors.

| Strategy (name for the user) | Definition |
|---|---|
| « Sobre avec une touche » | Tinted neutrals + an accent on 10% of the surface at most |
| « Une couleur affirmée » | One saturated color on 30 to 60% of the surface |
| « Plusieurs couleurs » | Full palette, each color with a distinct role |
| « La couleur partout » | The surface itself is the color |

- **60-30-10**, in visual weight: background, secondary surfaces, accent.
- **Required roles**: « fond », « surface », « texte », « texte secondaire », « accent », « succès », « alerte », « erreur ».
- **Every color comes from the palette**, through a variable, mockups included; define each shade there in its own right, rather than through transparency.
- **Write every color in OKLCH** (`oklch(L C H)`, L from 0 to 1), shadows and code theme included. Hexadecimal is for information only; convert a received hexadecimal or `rgb()` with `pulse-aidd brandkit oklch <couleur>`.
- **Five shades per hue**, lightest to darkest: lightness changes, hue stays fixed, saturation stays close and drops at very light or very dark shades that would leave what the screen can display (a conversion tool flags it).
- **Values in three layers**: **shades** (`--<teinte>-100`, `-300`, `-500`, `-700`, `-900`, e.g. `--ocre-700`); **roles**, each pointing to a shade (`--texte: var(--ardoise-900)`), used by the components; **component** values, only when a component departs from the roles.
- **Tinted neutrals** (black, white, gray, backgrounds): saturation of 0.005 to 0.01 toward the brand hue, instead of pure values.
- **Role hues** (degrees), then tuned to the palette: success around 150, warning around 80, error around 25.
- **Dark mode**: same hue per role; lightness inverts, saturation follows the shades rule; a raised surface is slightly lighter than the background.
- **Links**: the accent color and an underline offset from the text; browser blue only for pages without an identity.
- **Contrast** (thresholds: § 7): measure each pair with `pulse-aidd contraste <couleur> <fond>` (hexadecimal, `rgb()` or `oklch()`, transparency included; opaque background). `--viser 4.5` proposes the lightness that reaches the threshold. First convert a CSS variable, a color name or an `hsl()`.
- **Double all information carried by color** with a word, an icon or a shape.

## 2. Typography

- **Scale** with a fixed ratio between neighboring levels: 1.2 to 1.25 for a dense tool, 1.333 for balance, 1.5 for a `vitrine`.
- **Size gaps**: page title at least 2 times the body text. In `vitrine`, a **display title** (brandkit level `affiche`, class `.affiche`), with `clamp()`: at least 4.5 times the body text on desktop (72 px and up), 2.5 times on phone.
- **Weight gap** of at least 300 between display title and text (800 against 400; or a thin 300 display at very large size).
- **Line height**: body 1.5 to 1.6, titles 1.1 to 1.25, display title 0.9 to 1.05; `text-wrap: balance` on titles.
- **Body text**: lines of 65 to 75 characters, size ≥ 16 px.
- **Letter spacing**: titles −0.01 to −0.02 em, display title −0.03 to −0.05 em.
- **Sizes in `rem`**: the text follows the size chosen in the user's system.
- **Two font families at most**, chosen from the identity's **3 personality words**, each with a system fallback font.
- **Polices « réflexes »** (reflex fonts): for titles, choose a font other than those AIs take « par défaut : Inter, Roboto, Arial, Open Sans, Poppins, Montserrat, Space Grotesk, DM Sans, Playfair Display, Fraunces. » Exception: an explicit reason written in `docs/design.md`.

## 3. Spacing and rhythm

- Every value comes from a spacing **scale** (multiples of 4 or 8 px).
- **Group**: more space between two groups than inside a group.
- **Align** the edges of neighboring blocks on the grid.
- **One or two corner radii at most** in the whole project.
- **Shadows**: small and soft for ordinary elements; stronger only for what floats (open menu, modal window, notification).
- **Density**: compact or normal in `outil`; comfortable in `vitrine` and in a consumer tool of the « Chaleureuse » family.
- **In `vitrine`**, spacing varies, with `clamp()`: 80 to 140 px for the page opening, 60 to 100 px between sections.
- **Content width** of 1280 px at most.

## 4. Required components and states

Deliver each component with all its states:

| Component | States |
|---|---|
| Any interactive element (button, link, field) | normal, hover, visible focus, active (pressed), disabled |
| Any area that loads or sends (form, action) | loading, error, success |
| Any list or content area | loading, empty, error |

An **empty state** always contains a sentence explaining what to do and the action button; an icon may be added. What each state says and does: `qualite/experience.md` § 1 to 3.

## 5. Layout

- **One main action per screen**, visually the strongest.
- **Composition** chosen section by section in `composition.md`.
- **Cards** (framed blocks) only for truly independent elements; inside a card, separate with space and rules.
- **Mobile designed for itself**: order and priorities thought for the small screen.
- **Touch targets** ≥ 44 × 44 px (above the 24 px minimum of WCAG 2.2).
- **Check each screen at 320, 390, 768, 1280 and 1920 px**.

## 6. Motion

Motion is defined once in the brandkit (`mouvement`); mockups and code use its variables (`pulse-aidd brandkit css`): `--duree-rapide`, `--duree-moyenne`, `--duree-lente`, `--courbe-entree`, `--courbe-sortie`, `--decalage`.

- Animate **position, scale and opacity**; color, only for hover and focus. Each transition names its properties (`transition: transform …, opacity …`).
- **Durations**:

| Interaction | Duration |
|---|---|
| Hover | 120 to 150 ms |
| Focus | 100 ms |
| Drop-down menu | 200 ms |
| Modal window, notification | 300 ms in, 200 ms out |
| Loading to content | 250 ms |
| Page change (`vitrine`) | 300 to 400 ms |
| Entrance on opening or scroll (`vitrine`) | 500 to 800 ms per element |

- **Curve**: *ease-out* on entry (e.g. `cubic-bezier(0.25, 1, 0.5, 1)`), *ease-in* on exit. Motion stops dead on its final position. Constant speed only for progress bars and spinners.
- **Micro-interactions**, in both registers: every interactive element responds to hover, focus and press. Button: background change and slight lift on hover, scale 0.97 to 0.98 on press (`:active`); link: underline drawing itself; clickable row or block: shift or revealed rule; field: outline and label marked on focus; action arrow: small move in the direction of the action.
- **In `outil`**, motion only signals a state change.
- **In `vitrine`**, staggered entrances (50 to 60 ms between two elements, 6 elements at most), in reading order: display title, supporting text, action, image; and a scroll reveal, once per element. At most two scroll-linked effects per page (fixed image of a « Défilement narratif », image shifted by 10% of its height at most). The opening title and main image enter by position only and stay visible from the first paint (display speed).
- **« Réduire les animations »** (`prefers-reduced-motion`): a short fade replaces movements; videos and animations wait for a user gesture.
- **Video**: visible controls, muted at start.

## 7. Accessibility

Target: **WCAG 2.2 AA**.

- **Contrast**: body text ≥ 4.5:1; large text (24 px, or 18.66 px bold) ≥ 3:1; outlines of fields, buttons, useful icons and focus ≥ 3:1.
- **Focus** always visible by keyboard (`:focus-visible`): outline of at least 2 px, offset from the element, visible on every background (Pulse requirement, beyond AA).
- Each **field** has a visible label; its help is linked to it (`aria-describedby`).
- Each **icon alone** has an accessible name; a decorative icon is hidden from screen readers (`aria-hidden`).
- **Tab order** follows reading; **arrow keys** move within a list of choices, tabs or a menu.
- **Current page** flagged in the navigation (`aria-current`); each navigation area has a name.
- **Page language** declared.

## 8. Interface texts

- **Action labels**: verb + object, naming what happens, rather than « Valider » or « Découvrir » alone.
- **Error messages**: what happened and how to get out of it.
- **Precise words** for what the tool does, without marketing jargon, in the vocabulary of `aidd_docs/memory/glossary.md`, the same everywhere.
- **The introduction does not repeat the title**: it brings the next piece of information.
- **Texts longer than one sentence** (taglines, introductions): check AI writing tics with `pulse-aidd textes verifier`.
