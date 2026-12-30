# Screen patterns

**Behaviors, whatever the technology**; the stack pack gives the matching component. Durations, contrast and accessibility: `regles-ui.md`; states, forms and keyboard: `qualite/experience.md`.

## 1. Messages and feedback

- **Notification**: bottom right on desktop, bottom center on phone; 4 to 6 seconds; 3 at most at once; « Annuler » when the action can be undone. An error stays until the user closes it.
- **Waiting**: a spinner comes with a text (« Envoi en cours… »); in the `outil` register, a loading list or page shows a skeleton (gray blocks shaped like the expected content). In `vitrine`, content arrives ready.
- **Destructive action** (delete, empty): a confirmation naming what disappears (« Supprimer la facture F-2026-014 ? »), with the action button in the error color.
- **Success**: visible feedback at the place of the action (the button changes, the row appears); a notification for what happens elsewhere.

## 2. Choosing from a list

| Number of choices | Control |
|---|---|
| 2 to 6 | Radio buttons, all visible (checkboxes when several can be chosen) |
| 7 to 15 | Drop-down list |
| More than 15 | Select field with search |

Every choice uses a real form control, usable by keyboard and read by screen readers.

## 3. Panels and windows

- **Side panel**: to view or edit an item without leaving the list. On the right on desktop, from the bottom on phone.
- **Modal window**: for a short decision that needs full attention (confirm, choose). Keyboard and focus: `qualite/experience.md` § 6.
- **Everyday form** (create, edit): in place, or on a dedicated page.

## 4. Data tables

- **Header stays visible** on scroll; the **sort** shows in the sorted column's header (arrow, and direction written for screen readers).
- **Numbers aligned right**, same number of decimals in a column, digits of equal width (`font-variant-numeric: tabular-nums`); texts aligned left.
- **Row actions**: on desktop, they appear on row hover and as soon as keyboard focus enters the row (reachable with Tab); on phone, always visible.
- **Pagination** that situates: « 1 à 20 sur 134 ».
- **Loading**: a skeleton of 5 to 8 rows. **Empty state**: a sentence and the create button.
- **On phone**: priority columns only, or one card per row, stacked.

## 5. Indicators

A key figure has a label, a value and a trend, written in words or with a sign too (« +12 % depuis mars »); a small chart is optional. 5 at most on a screen, only if they serve a decision of that screen.

## 6. Navigation

- **Up to 5 sections**: a top bar. **Beyond**: a collapsible sidebar of about 240 px.
- **Active section** marked by a shape (background, line, weight) in addition to color, and flagged as the current page (`regles-ui.md` § 7).
- **On phone**: a bottom tab bar (5 entries at most) or a menu.
- **Breadcrumb** (« Accueil › Clients › Dupont ») from 3 levels of depth.

## 7. `vitrine` page

Persuasion order, each step optional and with a composition (`composition.md`) different from the previous one:

1. **Opening**: the promise in one line, in the audience's words, and one main button.
2. **One proof**: customer logos or a verifiable number.
3. **Problem, then solution.**
4. **Ranked features**: one large, two or three medium, then a short list, as « Bento à tailles variées » or « Index à filets ».
5. **How it works in a few steps** (usually 3): a real sequence, numbered.
6. **Real testimonials**, with their author's consent: name, role, photo if possible.
7. **Pricing**: 3 offers at most, the recommended one highlighted.
8. **Frequent questions**: 5 to 8 real customer questions.
9. **Final call**: the same main button as in the opening.

## 8. Charts

| Question | Chart |
|---|---|
| How does it evolve? | Line |
| Which is larger? | Bars (horizontal when labels are long) |
| What share of the whole? (5 shares at most) | Donut (a hollow circle) or stacked bar |
| How is it distributed? | Histogram (adjoining bars, one per range of values) |

- **Sobriety**: a legend only from two series up; bar axis starting at zero; a light, horizontal grid; exact values on hover or beside the bars.
- **Accessibility**: a title saying what the chart shows; a text or table alternative; each series recognizable by a label or pattern, in addition to its color.

## 9. Icons, logo and share images

- **A single icon set**: same grid (usually 24 × 24), same stroke width, color inherited from the text; sizes 16, 20 and 24 px.
- **Logo**: a main version, a single-color version and a tab icon (favicon); try it on light and dark backgrounds; keep a gradient for a shape, the logo text solid.
- **Share image** (preview of a shared link): 1200 × 630 px, name and promise readable at small size.
