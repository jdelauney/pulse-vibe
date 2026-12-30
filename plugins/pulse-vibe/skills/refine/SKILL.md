---
description: Ajuster le plan à partir des questions ou remarques de la personne - répondre à chaque point, modifier les tâches concernées en respectant les règles du plan, montrer ce qui change, puis faire valider
argument-hint: "[<US-XXX>] \"vos questions ou remarques sur le plan\""
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte refine) Bash(pulse-aidd contexte refine --partie *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd etape pr --sans-communes) Read Glob Grep Bash(git status *) Bash(git log *) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Edit(docs/prd.md) Edit(docs/user-stories.md) Write(docs/lexique.md) Edit(docs/lexique.md)
---

# /pulse:refine – Adjust the plan

## Goal

When the user has questions or wants changes on a plan (`aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md`), **answer each point**, update the plan (and only what is needed elsewhere), **show what changes**, and get validation before writing. Say: « Le plan est à vous : on peut le changer, à condition de savoir ce que ça change. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte refine` and read its whole output, saved file included) throughout the command.

## Context

Arguments received: `$ARGUMENTS` (the US whose plan is adjusted, optional, then the remarks)

### Prerequisites

- **The plan**: that of the US given as first argument (task rules). No US given: ask which plan to adjust, first the one with a `[~]` task. No plan: propose `/pulse:plan`.
- Empty remarks: ask (AskUserQuestion) « Qu'aimeriez-vous changer dans le plan ? » with typical answers: « Une tâche est floue » / « Je veux changer l'ordre » / « Je veux ajouter quelque chose » / « Une tâche est de trop ».

## Process

### 1. Classify each remark

Read the plan, its spec and its US (same folder), and the useful passages of `docs/user-stories.md` and `docs/prd.md`. For each remark, determine its type:

| Type | Example | Where the change happens |
|---|---|---|
| **Question** | « Pourquoi le filtre n'est pas dans la première version ? » | answer; the plan stays as is |
| **Order or splitting** | « Je veux voir la liste avant le formulaire » | the plan |
| **Scope change** | « Ajoutons l'export PDF à la première version » | `docs/prd.md` (MoSCoW) first, with agreement; then propose `/pulse:spec "…"` (new US and its spec) and `/pulse:plan`; or the priority of an existing US in the US index |
| **Technical concern** | « Je ne veux pas créer de compte chez ce fournisseur » | the plan's « Conception technique », or `docs/technical.md` → propose `/pulse:tech` if the retained stack changes |
| **Missing requirement** | « Il faut pouvoir annuler une suppression » | the plan's spec is locked: the requirement becomes a new US, with its spec and plan → propose `/pulse:spec "…"`; a requirement belonging to another US goes into that US's spec if still a draft, otherwise into a new US |

Look up **facts** in the documents and code; ask the user only for **decisions**. Ambiguous remark: ask one round of questions (common rule 5).

### 2. Answer and propose

For each remark: the direct answer, the reason (splitting rule, MoSCoW priority, dependency, security) and, if useful, an alternative. To explain a code or structure choice, rely on the plan's « Conception technique », `docs/technical.md` and the existing code.

Apply the "Splitting rules" (loaded under "Command references") to every new or changed task. A changed « Conception technique » stays faithful to the spec; an extra visible behavior goes into « Ajouts proposés par Pulse ». A task belonging to another US goes into that US's plan.

The « Envoi » line (parallel version, main branch or local) is changed here at the user's request: when switching to PR mode, prepare the branch as described in "1. Choose how to send a plan's work" of the reference "Sending the work" (`pulse-aidd reference envoi.md`).

If the tasks' files or dependencies change, recheck the « En parallèle avec » line (rule 9 of the "Splitting rules") of this plan and of the plans it cites.

**Keep as is**:
- a `[x]` task (completed and committed): a change becomes a **new task**;
- a `[~]` task: change it only with the user's explicit agreement, pointing out the code already written;
- existing task numbers: a new task takes the number after the highest `Tn` of all plans (task rules), even if inserted earlier in the order;
- the « Journal », only extended with one line (date, task « — », « plan modifié : <résumé> ») once the changes are validated.

A plan exceeding 4 tasks (excluding setup and go-live): point it out and propose splitting the US in two (`/pulse:us`).

### 3. Show before writing

```
## Ajustement du plan

| Remarque | Réponse | Changement |
|---|---|---|
| … | … | Tn découpée en deux tâches / aucun |

### Ce qui change dans PLAN-SPEC-US-XXX-<nom>.md
- ✏️ T3 – <ancien titre> → <nouveau titre> (<pourquoi>)
- ➕ Tn+1 – <titre> · US-XXX, placée après <tâche>
- ➖ T6 – <titre> → déplacée dans le plan de US-YYY

### Ailleurs
- docs/prd.md : <ligne ajoutée ou déplacée> (ou « rien »)
- US-XXX-<nom>.md : <critère ajouté> (ou « rien »)
- docs/user-stories.md : <priorité changée> (ou « rien »)
- Nouvelle US à écrire ensuite : `/pulse:spec "…"` (ou « aucune »)

Questions restantes : <aucune ou liste>
```

Ask (AskUserQuestion): « Appliquer ces changements (Recommandé) » / « Modifier la proposition » / « Garder le plan actuel ».

### 4. Write

- Apply **exactly** what was validated: the plan, then the other documents concerned, in each file's format.
- Run `pulse-aidd verifier-plan US-XXX`: show in one line any « à corriger » finding caused by the changes, with its correction, validated as in step 3.
- A lasting decision emerged (e.g. « pas de compte utilisateur dans la première version »): propose noting it in the memory (`aidd_docs/memory/project.md`, section « Décisions importantes », in the decision format: `/pulse:memory retenir`).
- The implementation guide (`docs/guide/`) updates automatically; run `pulse-aidd guide` to display the next step.

Finish with the end-of-command block. Next step: `/pulse:spec "…"` if a new US was proposed; otherwise the command given by `pulse-aidd guide` (usually `/pulse:spirc <US-XXX>`, or `/pulse:implement <US-XXX> <tâche>` to do it step by step), or `/pulse:tech` if a technical choice is called into question.

## Examples

- `/pulse:refine US-003 "Je veux voir la liste avant le formulaire"`: the answer, the new task order shown before any change; after the user agrees, the plan is updated.
- `/pulse:refine US-003 "Pourquoi le filtre n'est pas dans la première version ?"`: an answer with its reason; the plan stays as is.
- `/pulse:refine` without remarks: the question « Qu'aimeriez-vous changer dans le plan ? », with a few typical answers.

## Command references

!`pulse-aidd contexte refine`

The plan itself shows the task format; run `pulse-aidd modele plan.md` only when a section is missing.
