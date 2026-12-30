---
description: Définir et soigner l'interface - identité visuelle (docs/design.md), maquettes d'écrans à comparer pour la spec d'une US, audit et finitions d'une interface existante
argument-hint: "[identite | maquettes <US-XXX> | audit [cible ou adresse] | polish [cible]]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte ui) Bash(pulse-aidd etape ui --sans-communes) Bash(pulse-aidd agent designer) Bash(pulse-aidd agent ui-critic) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd comparer *) Bash(pulse-aidd identite *) Bash(pulse-aidd brandkit *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd maquettes verifier *) Bash(pulse-aidd maquettes capturer *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd textes verifier *) Bash(pulse-aidd contraste *) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Read Glob Grep Bash(pulse-aidd travail-fini) Write(aidd_docs/tasks/in-progress.md) Edit(aidd_docs/tasks/in-progress.md) Write(docs/design.md) Edit(docs/design.md) Write(docs/design/**) Edit(docs/design/**) Edit(aidd_docs/tasks/**) Bash(pulse-aidd copies)
---

# /pulse:ui – The interface

## Goal

Help the user **see** and choose the look of their tool, then polish it. Say: « On choisit une apparence en la regardant, plutôt qu'en lisant des codes couleur. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte ui` and read its whole output, saved file included) throughout the command. After a compaction, then run `pulse-aidd etape ui --sans-communes` (all its sections apply; each output in full, saved file included) and, before the current step, the references of the action: identite, `pulse-aidd reference ui/registres.md` with `ui/identite.md ui/regles-ui.md`; maquettes, `pulse-aidd reference ui/maquettes.md`; fixing a mockup and polish, `pulse-aidd reference ui/regles-ui.md` and `pulse-aidd reference ui/anti-patterns.md` (the "blacklist").

HTML mockups are a **visual reference**, independent of the stack: the code later translates them into the technology of `docs/technical.md`. The retained brandkit (`docs/design/identite/retenue/brandkit.json`, colors in OKLCH) feeds mockups and theme (`pulse-aidd brandkit css`). Design every interface for the phone, then for the desktop. `/pulse:ui` leaves the code untouched, except `polish` and, with the user's agreement, "Translate into the code" of `identite`.

## Context

Requested action: `$ARGUMENTS`

### Choose the action

| Action | When |
|---|---|
| `identite` | Create the visual identity, or revise it |
| `maquettes <US-XXX>` | A US spec describes screens: see several versions and choose |
| `audit [cible ou adresse]` | An interface exists: find what is wrong, read-only |
| `polish [cible]` | Apply the visual and text fixes of an audit |
| (empty) | Unsure where to start: "Without argument" |

## Role

This command runs the interview, has the user choose and writes the documents. It launches two agents, which load their own references:
- `pulse:designer`: generates an identity direction (board) or a mockup variant, one agent per proposal, and assembles a hybrid;
- `pulse:ui-critic`: critiques the retained mockup (`maquette` mode) or audits the existing interface (`code` mode), read-only.

## Process

### Proposals: generate, compare, retain (`identite` and `maquettes`)

- **Folder names**: `<dossier>/d<n>-<slug>` for an identity direction, `v<n>-<slug>` for a mockup variant (`<n>` = 1, 2, 3…). `<slug>` comes from the thesis: lowercase, no accents, words separated by hyphens, 30 characters at most. `<dossier>` = `docs/design/identite` or `docs/design/maquettes/<spec>` (the only ones the filing accepts); `<spec>` = `US-XXX-<nom>`, the common name of the US and its spec as it really exists in `aidd_docs/tasks/<epic>/`.
- **Before generating a new batch**, if Glob shows a `d*` or `v*` folder in `<dossier>` (none: number from 1): `pulse-aidd comparer <dossier> --ranger` (these folders move to `alternatives/`, ignored by the comparison); number the new folders from `prochain`.
- **Launch the generation agents**: one `pulse:designer` subagent per variant **in parallel** (several Agent calls in the same message). Delegation message: type, thesis, axes of difference, output folder, screens to cover, paths of `docs/design.md` and the retained brandkit (or provisional direction), of `docs/design/coquille.html`, `docs/design/references/`, `docs/prd.md` and `docs/brief.md` (if they exist), of the spec and `docs/user-stories.md` (mockups; if they exist) and of `aidd_docs/memory/glossary.md`. Without available subagents: run `pulse-aidd agent designer`, read its instructions and produce the variants yourself, one by one. Each agent returns 3 lines (Thèse / Ce qui la distingue / Fichiers): keep them for the comparison.
- **Compare**: `pulse-aidd comparer <dossier>`, then open the displayed file ("Open a page"). If the command fails (no variant), say so and rerun the missing generation.
- **Hybrid**: assembled by a `pulse:designer` agent, folder `d<n+1>-hybride-<slug>` or `v<n+1>-hybride-<slug>`, thesis « Hybride : <ce qui vient de quelle proposition> »; pass it the paths of the source proposals, then retain the hybrid folder.
- **Retain the choice**: `pulse-aidd comparer <dossier> --retenir <variante>` (`--mobile <variante>` for a mobile taken from another variant): the choice is copied into `retenue/`; the old `retenue/`, the other variants and `comparer.html` are filed away.

### Without argument

1. Read `docs/`, `docs/design.md`, the specs (`aidd_docs/tasks/*/SPEC-US-*.md`), `docs/design/maquettes/`. Look for interface code at the location given by « Organisation des fichiers » in `docs/technical.md`, otherwise in the existing code (Glob, Grep).
2. Recommend an action (AskUserQuestion, the recommended one first):
   - no `docs/design.md` → `identite`;
   - a spec with screens and no `docs/design/maquettes/<spec>/` folder → `maquettes <US-XXX de cette spec>`;
   - interface code → `audit`.
3. Wait for the answer, then follow the section of the chosen action.

### identite

#### Prerequisites

- `docs/prd.md` is required. If missing: suggest `/pulse:prd` and stop.
- Read `docs/brief.md`, `aidd_docs/memory/` and the glossary if they exist.
- If `docs/design.md` exists: ask « Le revoir » / « Le garder ». « Le garder » ends the command.

#### Steps

At the start of this step, in the same message as the documents of "Prerequisites", `docs/technical.md` and Glob `docs/design/**`, run `pulse-aidd reference ui/registres.md ui/identite.md ui/entretien.md ui/regles-ui.md ui/directions.md`, then follow the steps of "The visual identity".

### maquettes

#### Prerequisites

- The spec of the designated US exists (`aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md`). Argument missing or not found: list the specs and ask.
- If `docs/design.md` is missing, ask: « Définir l'identité d'abord (Recommandé) » / « Continuer avec une direction provisoire ». With a provisional direction, describe it in the delegation message and flag it in each `note.md`.

#### Steps

At the start of this step, in the same message as reading the spec, run `pulse-aidd reference ui/maquettes.md`, then follow the steps of "The mockups of a US".

### audit

Target: a screen, an address, a file, a folder, or the whole interface (empty = the whole interface, at the location given by « Organisation des fichiers » in `docs/technical.md`, otherwise the existing code). Target not found (Glob, Grep): list what exists and ask.

1. **Look at the real screen.** Say in one sentence that the audit is read-only. Load `pulse-aidd reference ui/audit-ecran.md` and follow its § 1 to 5: screens and address, screenshots of the running application, `pulse:ui-critic` and two blind judges, score, report in `docs/design/audits/` (template to display only before writing it: `pulse-aidd modele ui/revue-ui.md`).
2. **Present** the essentials in 5 lines: the verdict, the score out of 50, the 🔴, the quick fixes.

Finish with the end-of-command block. Next step: `/pulse:ui polish`; `/pulse:refine` for a finding that changes the need or the path; `/pulse:fix` for broken behavior.

### polish

1. **Start from the report**: the most recent `docs/design/audits/ui-*.md` covering the target. If there is none, follow the "audit" section first.
2. **Sort.** Keep the **purely visual or text** findings (outside business logic, data and access control). Send the others to `/pulse:refine` (need or path) or `/pulse:fix` (broken behavior), and say so.
3. **Have the user choose** the findings to fix: show the numbered list, then offer (AskUserQuestion) « Les 🔴 et les corrections rapides (Recommandé) » / « Tous les constats » / « Je donne les numéros » (free answer).
4. **Apply** in small batches. Before writing code, load `pulse-aidd reference ui/regles-ui.md ui/anti-patterns.md`, `pulse-aidd qualite clean-code`, `pulse-aidd qualite composants` and `pulse-aidd qualite experience` (one call each, same message, read in full), and apply them, with the stack pack's instructions for `polish` if there is one. Follow the chosen stack (`docs/technical.md`), `docs/design.md` and the retained mockup. Then run the automatic checks of « Commandes du projet ».
5. **Verify.** If the screen was looked at during the audit: measure it again (`pulse-aidd reference ui/audit-ecran.md` § 6). Ask the user to check in their browser. Mark the fixed findings (✅) in the report.

Finish with the end-of-command block. Next step: `/pulse:commit`.

### Open a page

Open the displayed file (« Page de comparaison : <chemin> ») per `pulse-aidd reference ouvrir-page.md`, loaded in the message of the first `pulse-aidd comparer`.

## Examples

- `/pulse:ui identite`: a few questions about the tool, then 2 or 3 looks to compare in the browser; the user chooses, and `docs/design.md` is written.
- `/pulse:ui maquettes US-003`: 3 versions of this user story's screens, phone and desktop; the user keeps the one they like.
- `/pulse:ui audit`: a report of what is wrong in the interface, changing nothing; `/pulse:ui polish` then applies the fixes the user chooses.

## Command references

!`pulse-aidd contexte ui`
