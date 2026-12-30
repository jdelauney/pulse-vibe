---
description: Produire le guide de réalisation pas à pas (docs/guide/) à partir du plan - pour chaque tâche, dans l'ordre, les commandes à copier-coller, ce qu'il faut vérifier et les actions manuelles
argument-hint: "[expliquer] (facultatif : présenter le guide pas à pas)"
disable-model-invocation: true
model: haiku
effort: low
allowed-tools: Bash(pulse-aidd contexte guide) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd guide) Bash(pulse-aidd etat *) Bash(pulse-aidd pile reference *) Read Glob Grep Bash(git status *) Edit(aidd_docs/tasks/**)
---

# /pulse:guide – The implementation guide

## Goal

Give the user a **roadmap** to follow alone:

- `docs/guide/index.md`: where the project stands, the next command to run, the steps before the plan, the plans by epic and MVP progress, what to do when stuck;
- `docs/guide/<epic>/US-XXX-<nom>.md` (one page per plan): for each task, the commands to copy and paste (🔵 required, ⚪ optional), the manual actions and prerequisites (⚠️), what to verify.

Say: « Ce guide est votre carnet de route : chaque ligne est une commande à copier dans Claude Code. Il se met à jour tout seul chaque fois que le plan change. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte guide` and read its whole output, saved file included) throughout the command.

### Principles

- **The plans in `aidd_docs/tasks/<epic>/` are the only source**: a script regenerates the whole guide from them, also through a hook as soon as a plan changes.
- **Writing**: only the script writes `docs/guide/`; change a plan only to restore its format, with the user's agreement. The other documents and the code stay read-only.

## Context

Argument: `$ARGUMENTS`

### Prerequisites

- At least one plan in `aidd_docs/tasks/` is required. Otherwise, propose `/pulse:plan`, or `/pulse:init` to find the right step.

## Process

1. Run `pulse-aidd guide`.
   - **Plan absent or not recognized**: the output explains it. Verify in the reported plan that the tasks follow the template format (`- [ ] **Tn – Titre** · US-XXX` under `## Tâches`, and the line « **Priorité** : … » in the overview); otherwise, propose restoring the format, task content intact; after agreement, do it, then rerun `pulse-aidd guide`.
2. Read `docs/guide/index.md` and the current plan's page.
3. **Check consistency** with the project, read-only:
   - a `[~]` task with no trace of work (line `en-cours-sans-trace` of `pulse-aidd etat --tableau`) or a `[ ]` task already implemented in the code: report it, and propose `/pulse:refine` to correct the plan;
   - a manual action probably missing from the plan (e.g. applying a schema in the data provider's console, entering an environment variable at the host, per `docs/technical.md`): report it the same way.
4. **Present**:
   - the **next command to copy**: run `pulse-aidd etat` and give its `prochaine` (the same as `/pulse:status`); if it differs from the guide's « Où en êtes-vous ? » (site online, versions not sent yet), say that the up-to-date step is `prochaine`;
   - progress in one line;
   - the manual actions ⚠️ to plan for.
5. With the `expliquer` argument: go through the current plan's page with the user, one task at a time: what each command does, and why this order (implement → review and test → commit).

Finish with the end-of-command block. Next step: the `prochaine` of `pulse-aidd etat` (step 4).

## Examples

- `/pulse:guide`: the guide is updated from the plan, then the user sees where the project stands and the next command to copy.
- `/pulse:guide expliquer`: the current plan's page, covered with the user one task at a time, with each command's role.

## Command references

!`pulse-aidd contexte guide`
