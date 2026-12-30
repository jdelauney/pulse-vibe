---
description: Rédiger la spécification d'une user story (une US = une spec, rangée à côté de son US) - l'intention seule, la solution étant laissée au plan - périmètre, hors objectifs, écrans, informations, règles, scénarios, « terminé quand » ; les points encore ouverts notés comme questions ; figée une fois validée
argument-hint: "<US-XXX [US-YYY…] | \"description de la demande\">"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte spec) Bash(pulse-aidd contexte spec --partie *) Bash(pulse-aidd dossier *) Bash(pulse-aidd reference *) Bash(pulse-aidd verifier-spec *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Read Glob Grep Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Edit(docs/user-stories.md) Edit(docs/prd.md) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(pulse-aidd travail-fini)
---

# /pulse:spec – The specification

## Goal

Produce `aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md`, next to the US file (`US-XXX-<nom>.md`): **what** the tool must allow for **one** user story, from the end user's point of view. **One US = one spec.** The plan then decides **how**. Explain: « La spec fixe ce que vous voulez obtenir ; le plan choisira comment le construire. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte spec` and read its whole output, saved file included) throughout the command.

### The four rules of the spec

1. **Intent only.** Describe screens, information, rules and visible results, in business words, valid whatever the technical solution. Files, components, routes, tables, libraries, code patterns and methods go in the plan (`/pulse:plan`).
2. **Nothing invented.** Every fact comes from the US, PRD, brief, glossary, an existing spec or the user's answer. Write a gap where it occurs as `TBD: <question précise>` (« TBD: un rendez-vous annulé reste-t-il visible dans l'historique ? ») and repeat it in « Questions en suspens ». Request without a clear actor, action or result: stop and ask for a more precise one, with a sample wording.
3. **Readable at a glance.** Clear headings, criteria as bullets, explicit « Hors objectifs ».
4. **Locked once validated.** The user's validation locks the spec (`Statut : verrouillée le AAAA-MM-JJ`). Read a locked spec without rewriting it (the guardrail asks for the user's approval before any edit); a change of need goes through a **new US** and its spec (step 0). Exception: `/pulse:test ecrire` clarifies a scenario in it, with that approval.

## Context

Subject of the spec: `$ARGUMENTS`

Files of this command: [references/presentation.md](references/presentation.md), [assets/spec.md](assets/spec.md).

### Prerequisites

- `docs/user-stories.md` (the US index) and `docs/prd.md` are required. Otherwise suggest `/pulse:us`.

## Process

### 0. Identify the US

Read the argument ("Task rules"):
- **a US identifier** (`US-003`): find the US in `docs/user-stories.md` and its file. Not found: list close US and ask. If the PRD omits, defers or contradicts an existing US, still write the draft. Make the conflict the first `TBD:` in « Questions en suspens », with a recommended choice. The user decides in step 3; until then, leave `docs/prd.md` unchanged.
- **several identifiers** (list or range): one spec **per US**, one after the other in the index's build order, with the full process (draft, questions, validation) for each.
- **a description** (« ajouter un filtre par date »): find the US covering it.
  - A US covers it, spec missing or in draft: specify that US (cite it).
  - A US covers it, spec **locked**: the change becomes a new US (next case) that completes or replaces it.
  - **New behavior planned in the PRD**: create a new US (next number). Before writing it, run `pulse-aidd reference us/regles-us.md` and `pulse-aidd modele us.md` (format, INVEST, Definition of Ready). Ask for its epic (AskUserQuestion: the existing epics, the closest one first with « (Recommandé) », and « Un nouveau groupe »), show the US and wait for validation. Then write its file in `aidd_docs/tasks/<epic>/` and add it to its epic's table and to the build order in `docs/user-stories.md`.
  - **New behavior outside the PRD**: a scope decision; ask it (AskUserQuestion): « La noter « En attente » dans le PRD (Recommandé) » / « L'ajouter au périmètre maintenant ». In the first case, write it in `docs/prd.md` and stop.
- **empty argument**: ask (AskUserQuestion) which US to specify, listing those without a spec in build order (« La prochaine US à réaliser (Recommandé) »), and « Décrire une demande ».

If the US has no file yet (optional US, listed only in the index): write it with the same rules and template, show it, get it validated, then fill the index's « Fichier » column.

If `SPEC-US-XXX-<nom>.md` already exists:
- **draft**: complete it, starting with its `TBD:`;
- **locked**: leave it intact, and offer (AskUserQuestion) « Créer une nouvelle US qui la fait évoluer (Recommandé) » / « Garder la spec telle quelle ». The new spec cites the old one in « Remplace ou complète »; if it replaces it, the old one gets this single change once the new one is locked: its status (`remplacée par US-YYY le AAAA-MM-JJ`).

If the US is size **L**, first offer to split it (`/pulse:us`).

### 1. Write the draft

Gather everything first:

- **Message 1**: `pulse-aidd dossier US-XXX` (US, project documents, other specs) and `pulse-aidd reference spec/zones-d-ombre.md`. Read any document the dossier lists as too long.
- **Message 2**: the other specs, `docs/design.md` if present, `pulse-aidd modele in-progress.md`.
- **Message 3**: the complete draft, then step 3 checks. Group corrections.

Follow the spec template, with `Statut : brouillon`. Reuse the screens, data and rules of the other specs by referring to them:

1. « Intention »: what the end user will be able to do, in one sentence; the US covered (and the original request if it comes from one); the specs it builds on; the locked spec it evolves, if any.
2. « Périmètre »: what is included, then the « Hors objectifs » (taken from « Hors périmètre » of the US, the epic's other US and the PRD's « En attente » items).
3. « Ce que l'utilisateur voit et fait »: for each screen, who accesses it, what they see and what they do there; the « Situations à prévoir » (waiting, nothing to show, failure, on a phone) described as the end user lives them; the main path (the template's `flowchart`, 3 to 7 steps; remove it for a single screen). Name a screen by what it shows (« la liste de mes factures »), without address or component.
4. « Informations manipulées »: for each data type, its fields in business words (required or not, rule, realistic and fictional example), and **who can view, add, edit, delete**, in plain French (« un client consulte seulement les demandes dont il est l'auteur »).
5. « Règles métier »: taken from the US, each as one true sentence. When the US calculates, counts or reserves (amounts, stock, seats, dates), mark with 🔒 **the rule that must never be false**, written so that a numeric example can contradict it (« le total est toujours égal à la somme des lignes, même après une annulation »); if none stands out, `TBD: quelle règle ne doit jamais être fausse ?`.
6. « Scénarios »: per "Gherkin scenarios" (end of file), one `Règle` per business rule of the US. Each example carries the tag of the criterion it illustrates (`@US-XXX-1`) and its planned proof level (`@unitaire`, `@integration`, `@bout-en-bout`, or `@manuel`, per "Test strategy" § 2).
7. « Données personnelles et accès »: see step 2.
8. « Ajouts proposés par Pulse »: see step 3.
9. « Terminé quand »: 2 to 4 **results** the end user can observe, rather than work steps, drawn from the acceptance criteria.
10. « Questions en suspens »: first go through the grey-area grid (`zones-d-ombre.md`, message 1). Then repeat each `TBD:` of the spec, starting with **requirements that contradict each other** (a chosen look against readability or accessibility, a wish against a security or privacy rule, two incompatible business rules), each with the proposed choice and its reason.

**Intent review** before showing the draft: find every file, component, route, table, library or technical service name and every build verb (« créer une fonction », « stocker dans »). Rephrase it as a user result, or note it for the plan.

### 1 bis. Choose the screen presentation

Apply "Screen presentation" (loaded under "Command references") to each screen that shows data or a form.

### 2. The « Données personnelles et accès » section (mandatory)

Prefill the 3 answers from the US and the specs that share its data. Ask the user to **validate** the two that are theirs to decide:
- « Ces données personnelles sont-elles toutes nécessaires ? »
- « Qui a le droit de voir quoi ? »

Derive the third (what a user sees after filling a form incorrectly) from the US error criteria; a missing answer becomes a `TBD:`. Leave secrets, technical checks and the security checklist to the plan.

### 3. Decide, then lock

1. **Pulse's additions**: list everything the spec adds beyond the US and the PRD (a screen, a message, a confirmation, an access rule) in the « Ajouts proposés par Pulse » section, one row per addition, with « Pourquoi ça compte » in everyday language. Have each row decided (AskUserQuestion, multiple choice « Lesquels gardez-vous ? »). A refused addition leaves the spec; if it is still a good idea, it goes to `docs/prd.md` (« En attente »).
2. **The `TBD:`**: ask the open questions in rounds (common rule 5; recommended answer first when a document suggests it); each answer replaces its `TBD:`. A question the user wants to keep open stays `TBD:`, and the spec stays in draft.
3. Write `aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md`, then run `pulse-aidd verifier-spec US-XXX`: fix every « à corriger » finding (criterion without scenario, scenario without level, missing section) and rerun, two rounds at most. State what remains in one line, with its proposed fix; the spec stays in draft as long as one remains. On a `presentation-manquante` warning: ask the user that screen's presentation question (step 1 bis) before validation. Present a summary of 5 lines at most (US, screens, information, « Hors objectifs », « Terminé quand »), then the **scenario titles**, grouped by rule (« Voici ce que l'outil devra faire, exemple par exemple »).
4. **Validation.** Before this question, as before each `TBD:` round, write `aidd_docs/tasks/in-progress.md` (common rule 16); delete it with `pulse-aidd travail-fini` after the answer. Ask (AskUserQuestion): « Valider (la spec ne bougera plus) » / « Corriger un scénario ou un point ». Offer « Valider (la spec ne bougera plus) » only when no `TBD:`, no missing presentation and no « à corriger » finding from `pulse-aidd verifier-spec` remains; otherwise say which remain and offer « La garder en brouillon ». On validation, write `Statut : verrouillée le <date du jour>`. Several US requested: move to the next only after this validation.

Finish with the end-of-command block. Next step: `/pulse:ui maquettes US-XXX` for a locked spec whose « Maquettes » line is « à voir », otherwise `/pulse:plan US-XXX`; `/pulse:spec US-XXX` for a spec still in draft.

## Examples

- `/pulse:spec US-003`: a draft of the spec, the proposed additions to decide and the remaining questions; after the user's validation, the spec is locked.
- `/pulse:spec "ajouter un filtre par date"`: the command looks for the US already covering this request, or proposes a new one.
- `/pulse:spec` without argument: the list of US without a spec, the next one to build first.

## Command references

!`pulse-aidd contexte spec --partie 1`

!`pulse-aidd contexte spec --partie 2`

"Gherkin scenarios" alone: `pulse-aidd tests gherkin`.
