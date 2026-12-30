# Fidelity to the retained mockup

For a task that implements a mocked-up screen (folder `docs/design/maquettes/US-XXX-<nom>/retenue/`). The real screen reproduces the look the user picked. Only two things change: how it is written (components of the chosen stack) and the data, real instead of examples.

## 1. Implement the screen (implementer)

1. Before the screen's first file, read `desktop.html` and `mobile.html` of `retenue/` **in full**: the HTML and all the CSS (`<style>` tags, `style` attributes, linked sheets), and `note.md` (states shown, origin).
2. Reproduce its **structure**: the same zones, in the same order, with the same layout (columns, grid, alignments, what stays fixed or scrolls), and the same transition from the desktop layout to the phone layout.
3. Reproduce its **values**: text sizes and weights, line heights, spacing, widths, radii, borders, shadows, colors. Write the `docs/design.md` variable when it exists, otherwise the mockup's exact value.
4. Reproduce its **texts** (titles, labels, buttons, messages) and the **states** shown (empty, loading, error) that belong to the task.
5. The common parts (header, navigation, footer) follow `docs/design/coquille.html` when it exists: write them once, in the stack's shared layout.
   A `data-provisoire` image stays a placeholder until `docs/design/images/` contains it: name it in the report, « Images à fournir ».
6. Write everything with the components and classes of the chosen stack. Use an existing component when its rendering matches the mockup; otherwise, adapt it within the task's scope, or report it.
7. If a deviation is unavoidable (stack limit, accessibility, missing data): take the solution closest to the mockup.
8. In the report, « Maquette » section: the files read, the zones implemented, the deviations (or « aucun »).

## 2. Compare the screen with the mockup (verifier)

1. With a browser tool: open the mockup (HTML file) and the real screen, each in a tab, at the same width: 1280 px (`desktop.html`), then 390 px (`mobile.html`). Save the four captures in `aidd_docs/captures/US-XXX/`: `T<n>-maquette-<ordinateur|telephone>.png` and `T<n>-ecran-<ordinateur|telephone>.png`.
2. Compare **zone by zone**, starting from the mockup: for each zone (header, navigation, title, each block, each button, footer), its presence, position, size, colors, typography, texts. Write the table `| Zone | Maquette | Écran | Écart |` in « Obtenu », or right after the criteria table.
3. Conclude: ✅ only if no zone shows a deviation, apart from real data (names, numbers, number of rows). A zone that is missing, moved, stacked instead of side by side, or of another size is ❌, even if colors and texts match.
4. Without a browser tool, or if the tool does not save captures: ❓, deferred to the manual test with the path of the mockup to open next to the screen.

## 3. Run the check (caller)

- **Delegate**: give the implementer the path of `retenue/`, the mockup zones the task implements, and the instruction "reproduce the retained mockup: `pulse-aidd reference fidelite-maquette.md#1`". "Matches the mockup" alone is not enough.
- **Check each mocked-up task before its commit**, even at fast pace: `pulse:verifier`, with the criterion « L'écran reproduit la maquette retenue » (§ 2). At fast pace, it is its only criterion.
- **Look at the captures yourself** before adopting the verdict: open the four images (Read tool) and compare them in pairs. A visible deviation absent from the verifier's table turns the criterion to ❌. Without saved captures, do the comparison yourself with the browser tool (`pulse-aidd reference fidelite-maquette.md#2`); without that tool, the criterion becomes ❓.
- **Deviation**: relaunch the implementer with the list of deviations, zone by zone, then compare again; two cycles at most. Note the result in the plan journal (« maquette reproduite, captures regardées » or the remaining deviations).
