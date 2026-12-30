# Usability heuristics

A grid to judge a screen as a whole: 5 dimensions, then Jakob Nielsen's 10 heuristics. Dimension and heuristic names stay in French: the reports cite them.

## Overall evaluation

Score each dimension out of 10, justified by one sentence citing what is visible. The total is out of 50.

| Score | Reading |
|---|---|
| 0 to 2 | Absent: nothing was decided |
| 3 to 4 | Present in places, by chance |
| 5 to 6 | Visible, with gaps |
| 7 to 8 | Held everywhere, down to small decisions |
| 9 to 10 | Every detail serves the intention |

**The scale targets the premium level** of `composition.md` § 1: 9 or 10 only for a screen worthy of a selection of remarkable sites; 7 or 8 for a polished screen with a visible bold stance; a clean, ordinary, template-like screen stays at 5 or 6. A score of 7 or more cites the precise decision that justifies it.

**Caps**, applied after scoring:
- a visible 🔴 anti-pattern: Finition 4 at most;
- three or more signs of an AI-made screen (`anti-patterns.md`): Personnalité 4 at most;
- in `vitrine`, sections built on the same model, or an opening title without a clear size gap from the text: Hiérarchie 5 at most;
- in `vitrine`, no break in scale (poster, full bleed, « Chiffre en majesté »): Personnalité 5 at most.

### Intention

- Can one say in one sentence what the screen wants people to feel or do?
- Do the choices (colors, fonts, density) follow `docs/design.md` and its register?

### Hiérarchie

- Is the element the eye finds first the right one?
- Is the main action visible without searching? How many elements carry the same weight?
- Are size and weight gaps clear (`regles-ui.md` § 2)? Do sections change composition (`composition.md` § 3)?

### Finition

- Do spacing, radii and shadows follow their scales?
- Does each interactive element have all its states (`regles-ui.md` § 4) and its micro-interaction (§ 6)?
- Grid alignments, captions, rules, framing: is the detail decided?

### Usage

- Does the main path run without obstacle, by keyboard as by touch?
- Are the heuristics below respected?

### Personnalité

- Does a detail set it apart from a generic template (see "What each register rules out" in `registres.md`)?
- In `vitrine`: is a bold composition visible (asymmetry, full bleed, overlap, break in scale)?
- In the `outil` register, personality comes from precision (typography, density, texts): a sober, precise tool can score high.

## The 10 heuristics

An unmet heuristic becomes a finding in the `Usage` category, with its number (« H3 »).

### 1. « État du système visible »

- Every wait shows a sign ("Waiting" patterns of `motifs.md`).
- Every action gets feedback ("Success" pattern).
- A long task shows its progress.

### 2. « Les mots de la personne »

- Labels come from the project glossary, without technical jargon.
- Icons are understood without a caption, or have one.
- Known conventions are respected (the logo leads back home).

### 3. « Contrôle et liberté »

- An undoable action offers to undo it ("Notification" pattern).
- Every screen has an exit (back, breadcrumb, close).
- An irreversible action asks for confirmation ("Destructive action" pattern).

### 4. « Cohérence »

- The same word always means the same action.
- The same shape always behaves the same way.
- Web habits are respected (an underlined link leads elsewhere).

### 5. « Prévention des erreurs »

- Input is checked as soon as one leaves the field.
- The expected format is shown before typing (« jj/mm/aaaa »).
- An unavailable button looks unavailable and says why.

### 6. « Reconnaître plutôt que se souvenir »

- Possible choices stay visible.
- A multi-step form recalls what was entered.
- Recent items are suggested.

### 7. « Rapidité pour les habitués »

- Frequent actions are one click away, or have a keyboard shortcut.
- Default values are the most likely ones.
- An optional step can be skipped.

### 8. « Sobriété »

- Every element has a function, decorations included: in `vitrine`, persuade; in `outil`, guide.
- Density follows the register (`registres.md`).
- Secondary information recedes to the background.

### 9. « Sortir d'une erreur »

- The error follows the error message rules (`regles-ui.md` § 8), in simple words.
- It appears near its cause (forms: `qualite/composants.md`).

### 10. « Aide »

- Short help accompanies what is not obvious, right where people get stuck.
- An empty screen explains what to do (`regles-ui.md` § 4).
- An unclear action has a tooltip (on hover and focus).
