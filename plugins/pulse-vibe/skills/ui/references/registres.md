# Interface registers

**One page = one register**, known before any visual decision: the screen is there to *use* (`outil`) or to *persuade* (`vitrine`).

## 1. The two registers

| Aspect | `outil` (use) | `vitrine` (persuade) |
|---|---|---|
| Goal | Help people do what they came for, fast and without error | Convince, create desire, prompt action |
| Example screens | Workspace, dashboard, form, settings | Public home page, offer presentation, portfolio |
| Success test | Would someone used to the best tools of the field trust it? Familiarity is a quality. | Can one say without hesitation « une IA a fait ça »? If so, it failed. |
| Color | Sober, rare accent | Bolder strategy possible |
| Typography | Readability first; a single family is often enough | Titles with character, a display title |
| Composition | Predictable: master-detail, lists, tables | One composition per section, with at least one break in scale (`composition.md`) |
| Density | High: much useful information visible at once | Airy: one idea per scrolled screen |
| Motion | Short; motion signals a state change | A polished opening sequence (staggered entrances, one-time scroll reveal) |
| Images | Rare and useful | At least one strong image, or its placeholder |

**What each register rules out**

- **`vitrine`**: data tables, dense navigation, loading skeletons.
- **`outil`**: full-screen hero, mood text, entrance animations, decorative backgrounds.

Durations and density per register: `regles-ui.md` (§ 3 and § 6).

## 2. Recognize the register

- **The request**: « je veux que mes équipes puissent… » points to `outil`; « je veux que les visiteurs aient envie de… » points to `vitrine`.
- **The PRD** (`docs/prd.md`): who uses the screen, and to do what? Repeated, daily use leans toward `outil`. A single visit, to decide, leans toward `vitrine`.
- **The screen's address**: an area behind a sign-in is almost always `outil`; a page open to everyone is often `vitrine`.

**If the project has both**, choose one register per part (for example, `vitrine` for the public page, `outil` for the signed-in area) and note it.

**State a hypothesis, then have it confirmed**, in everyday words rather than « quel registre voulez-vous ? ».

## 3. The usage scene

Before any visual choice, write **one sentence** describing the real situation:

> « <qui> utilise <l'écran> <où>, <quand>, <lumière>, <humeur>. »

This sentence then decides:

| What it decides | How |
|---|---|
| Light or dark | Bright light or outdoors: light theme, strong contrast. Dark room or long evening use: dark theme possible. |
| Density | Rushed or focused mood: dense and crisp. Relaxed or exploring mood: more air. |
| Touch target size | Use standing, one-handed, on the move: large targets (at least 44 × 44 px). |
| Contrast | Screen viewed in daylight or on a small device: reinforced contrast, above the 4.5:1 minimum. |

If information is missing to write the sentence, ask the user, one question at a time.
