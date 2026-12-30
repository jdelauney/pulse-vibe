---
description: Concevoir comment réaliser la spec d'une user story (pile, données, écrans, sécurité, fichiers), puis la découper en petites tâches ordonnées, chacune testable à l'écran (une spec = un plan, rangé à côté de sa spec), écrit une fois validé avec vous
argument-hint: "<US-XXX [US-YYY…] | chemin de la spec>"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte plan) Bash(pulse-aidd contexte plan --partie *) Bash(pulse-aidd dossier *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd impact *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Read Glob Grep Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md) Edit(docs/prd.md) Bash(pulse-aidd travail-fini)
---

# /pulse:plan – The implementation plan

## Goal

Produce `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md`, next to the spec `SPEC-US-XXX-<nom>.md`: the **technical design** (how to build what the spec asks), then the ordered tasks that build this spec (**one spec = one plan**), which also serve as the **task tracking board** (`[ ]` to do, `[~]` in progress, `[x]` done). Explain in one sentence: « On avance par petites tâches que vous pouvez tester une par une : l'IA se trompe moins, et vous gardez le contrôle. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte plan` and read its whole output, saved file included) throughout the command.

### Splitting rules

Apply the "Splitting rules" (loaded under "Command references") to every task.

## Context

US (or spec) to handle: `$ARGUMENTS`

### Prerequisites

- **The spec** of the US given as argument ("Task rules"). Several US: one plan per US, one after the other in user-journey order. Empty argument or not found: list the specs, first those still waiting for their plan (in user-journey order), and ask which one to handle. Spec missing or still in draft (`Statut : brouillon`, or remaining `TBD:`): suggest `/pulse:spec US-XXX` and stop. Read the **locked** spec without modifying it.
- `docs/user-stories.md` and the US file are required. Otherwise suggest `/pulse:us`.
- `docs/technical.md` is required. Otherwise suggest `/pulse:tech`.
- `PLAN-SPEC-US-XXX-<nom>.md` exists with « Statut : à valider »: resume at step 3 of the sequence (check, then presentation).
- It exists with completed tasks: keep it, and offer to add tasks or reorder the remaining ones.
- What the other plans (`aidd_docs/tasks/*/PLAN-SPEC-US-*.md`) already plan or have done stays in its plan: refer to it.

## Process

### Technical design

Gather everything before writing, one command per call:

- **Message 1**: `pulse-aidd dossier US-XXX`, `pulse-aidd qualite --structure` and `pulse-aidd reference tests/cas-limites.md`. Read separately any document the dossier lists as too long.
- **Message 2**: the source files this US touches, `pulse-aidd impact <fichiers à modifier>` (`table:<nom>` for a table) and `pulse-aidd modele in-progress.md`. Run `pulse-aidd reference ui/motifs.md` only when a screen without a retained mockup has a data table, indicators, a chart or a showcase page (`vitrine`).
- **Message 3**: write the complete plan, then run the check (step 3).

Meet every check in the first draft:

- Fill or remove every `{{…}}`. Keep the template’s exact labels.
- Cite each acceptance criterion under « Vérification » and each automated scenario tag (`US-XXX-n`) under « Tests ».
- Save and show new data in the same task (it survives a reload), never storage as a separate slice.
- Count `package.json` among the 3 files per task under « Fichiers ». Test files go under « Tests ».
- Put each component to create in its level folder (`containers/`, `sections/`, `composites/`, `elements/`).
- Mark « à modifier » only for files seen in the project or created by an earlier task. Point « Dépend de » to existing tasks.

Fill in « Conception technique » before splitting tasks. For a purely technical choice, apply common rule 4.

1. « Pile et services »: Refer to « Pile retenue » in `docs/technical.md`. Name each external service this US needs (at most 2 for the first release) and its purpose here. Get approval before adding tools outside « Pile retenue ». If the stack falls short, suggest `/pulse:tech`. Integrate payments in test mode. Let the user decide on live mode at deployment.
2. « Écrans »: for each screen of the spec, give its address, whether it is public or restricted, and its **presentation**, copied word for word from the spec's « Présentation » column, here and in that screen's tasks. For a public screen, fill the « Référencement » column (readable address, title, description, indexed or not) from `docs/seo.md` and the PRD's « Être trouvé ». If `docs/design/maquettes/US-XXX-<nom>/retenue/` exists, cite it on the « Maquette » line; otherwise, say at the end of the command that the screens can be mocked up with `/pulse:ui maquettes US-XXX`. Name each screen's patterns, here and in the task that builds it: notification, waiting, delete confirmation, choice control (2 to 6 choices: radio buttons; 7 to 15: drop-down list; more: field with search), side panel, modal window, everyday form, data table, indicators, navigation, chart.
3. « Données »: For each spec data type, give storage location and fields per « Données et contrôle d'accès » in `docs/technical.md`. State where access checks enforce the spec’s « Qui peut » (server or database, « sans objet » for data kept on one person’s device). If multiple types exist, show their relations in the template’s `erDiagram`.
4. « Où chaque règle est vérifiée »: Enforce every security and integrity rule in the database or on the server. Browser checks may only supplement them.
5. « Sécurité »: List the secrets used per « Secrets et variables d'environnement », server-side form checks yielding the specified result and applicable items (S1 to S13) of the "Security checklist". Enter every required protection missing from the spec under « Ajouts proposés par Pulse » with decision « exigé par la sécurité ». Explain it without negotiation.
6. « Fichiers »: refer to « Organisation des fichiers » in `docs/technical.md` and list the files specific to this US, each marked « à créer » or « à modifier ». Apply `pulse-aidd qualite --structure` (message 1): implementation follows these paths to the letter. **Components**: each with its level and path (LRS), even if the project's organization says nothing about it. **Logic**: the classes, their layer, and a design pattern only if the problem it solves is present.
7. « Cas limites et états à couvrir »: Check every family of "Edge cases" (`tests/cas-limites.md`, message 1) against the US. For each plausible case, record what the user experiences, the task of this plan that handles it and its evidence. Use the spec’s « Situations à prévoir » for each screen’s empty, error and waiting states. Record answers missing from the spec under « Ajouts proposés par Pulse ».
8. « Points d'attention »: Link each real risk (shared data, tricky rule, external service, manual step) and its mitigation to its tasks. Otherwise write « aucun identifié ».
9. « Arbitrages »: Identify potential breakage and safeguards from `pulse-aidd impact` (message 2). For « inconnu », search usages with Grep. Name the rejected alternative and explain why in one sentence.

Implement the spec scenarios and « Qui peut ». List every other visible behavior under « Ajouts proposés par Pulse ».

**Test level**: the scenario's tag in the spec (`@unitaire`, `@integration`, `@bout-en-bout`, `@manuel`). Run `pulse-aidd reference tests/strategie.md` (§ 2) only when a scenario has no level tag, or an edge case needs an automated test the spec does not provide.

### Sequence

1. Fill in the technical design, then build the tasks, with the plan template. Number them after the other plans' tasks ("Task rules").
2. Aim for 1–4 tasks per US, excluding setup and launch. If more, flag this and offer to split the US in two (`/pulse:us`, then a spec and plan for each).
3. **Check.** Write `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md` with « Statut : à valider » in the overview. Run `pulse-aidd verifier-plan US-XXX`. Fix every « à corriger » finding in one message, all edits together, then recheck. Limit corrections to two rounds. Show unresolved findings in the next step, one line and reason each.
4. **Show, then get validation.** Present the technical design in 5 lines at most (stack and services, storage and access control, secrets, security points, main files), then the task titles, with the « En parallèle avec » line and, if other plans are updated accordingly, which ones. Also present every row of « Ajouts proposés par Pulse »: any element absent from the spec and « Pile retenue » (library, screen, rule, setting), or required by the security checklist; it is validated with the plan. Before the question, write `aidd_docs/tasks/in-progress.md` (common rule 16), in the same message as `docs/lexique.md` when it changes; delete it with `pulse-aidd travail-fini` once the plan is validated. Ask (AskUserQuestion): « Valider le plan (Recommandé) » / « Je veux changer quelque chose ». If the user wants changes: apply them to the plan, rerun the check (step 3), show what changes, then ask again. Note a scope change (an extra feature) as « En attente » in `docs/prd.md`; `/pulse:refine` will handle it once the plan is written.
5. Plan validated. Set its « Statut » line to « validé le AAAA-MM-JJ » (« Ajouts proposés par Pulse » section only if there are any), add to its « Journal » the line with the date, task « — » and remark « plan validé », and update the « En parallèle avec » lines of the other plans concerned.
6. Run `pulse-aidd guide`, which produces the implementation guide `docs/guide/`. Present it in one sentence: « Votre carnet de route est dans `docs/guide/index.md` ; il se met à jour tout seul. »

Finish with the end-of-command block. Recommended next step: `/pulse:spirc US-XXX`, which chains implementation, review and commit task by task; or, to build only the first task, `/pulse:implement US-XXX <première tâche>`.

## Examples

- `/pulse:plan US-003`: the design and 3 tasks presented in a few lines; after the user's approval, the plan is written next to the spec.
- `/pulse:plan` without argument: the list of specs waiting for their plan, and the question « laquelle traiter ? ».
- `/pulse:plan US-005` while its spec is still in draft: the command suggests finishing it first with `/pulse:spec US-005`.

## Command references

!`pulse-aidd contexte plan --partie 1`

!`pulse-aidd contexte plan --partie 2`

!`pulse-aidd contexte plan --partie 3`
