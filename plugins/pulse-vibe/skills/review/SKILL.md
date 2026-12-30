---
description: Relecture et vérification indépendantes d'une tâche (critères d'acceptation, qualité du code, essai de l'application en marche), test manuel, puis corrections
argument-hint: "[T3 | <US-XXX> | tout]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte review) Bash(pulse-aidd contexte review --partie *) Bash(pulse-aidd agent reviewer) Bash(pulse-aidd agent verifier) Bash(pulse-aidd agent security-auditor) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd seo *) Bash(pulse-aidd verifier) Bash(pulse-aidd defauts*) Bash(pulse-aidd preuve *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd pile contexte *) Bash(git status *) Bash(git diff *) Bash(git log *) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Bash(pulse-aidd revue *) Bash(pulse-aidd copies)
---

# /pulse:review – Review, test, fix

## Goal

Have the task examined by two assistants that did not write it (`pulse:reviewer` reviews the code, `pulse:verifier` tries the running application), have the user test it, then fix.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte review` and read its whole output, saved file included) throughout the command.

## Context

Requested task (optional): `$ARGUMENTS`

### Prerequisites

- At least one plan in `aidd_docs/tasks/` and `docs/user-stories.md`.
- With `tout`: the finished US (all their tasks `[x]`), even on a clean repository; if there are none, say so and suggest typing `/pulse:spirc <US-XXX>`.
- For a task or a US: something to review, changes (`git status`, `git diff`) or a `[~]` task. Otherwise, say so and suggest typing `/pulse:spirc <US-XXX>`.

## Process

### 1. Identify the task

- `T3`: this task, searched in all the plans of `aidd_docs/tasks/` (numbers are unique).
- **a US** (`US-003`, its plan): all its `[~]` tasks, each with its examination and its report; the up-to-date proof is shared, the examinations start in parallel, then one manual test per task.
- `tout`: the whole project against all finished US.
- empty: the `[~]` task; if there are zero or several, ask.

For a task that already has a report, run `pulse-aidd revue <Tn>`: `test` → go straight to § 5; `commit` → the task is ready: say so and suggest typing `/pulse:commit`; `correction` → resume at § 6 with the report's findings; `aide` → the report's « Blocage » line: suggest typing `/pulse:get-help`; `decision` (task paused on a question) → suggest typing `/pulse:spirc <US-XXX>`, which asks the question then resumes the task; `examen` → the whole process; `aucune` (the task is in no plan) → say so and ask which task it is.

### 2. Run the examination

Apply § 2 of `examen.md`, for each task. A US, before parallel examinations: read `pulse-aidd preuve etat --exiger us <US-XXX>` and, if the proof is not up to date, run a single proof, that of the US tests (the rerun it indicates; `--construire` if one of the tasks touches a page, a route or the configuration; Bash tool: `timeout` 600000); the verifiers reread it. With `tout`: only `pulse:reviewer` (message: examination without verifier); the running application is checked task by task.

### 3. Save the report

Apply § 3 of the same reference (`pulse-aidd modele revue.md` when writing the report). With `tout`: `docs/revue-projet-<AAAA-MM-JJ>.md`.

### 4. Present

Present in a few lines: the **implementation report** (common rules § 4, built from the verifier's table), the verdict, the number of findings by severity, and the 3 most important ones **in plain language** (what it changes for the people using the application).

With `tout`: the same without the implementation report, from the global report; say that the running application is tried task by task (`/pulse:review <Tn>`). No manual test (§ 5): go to § 6.

### 5. The user's manual test

Apply "3 bis. Write the user's test sheet" of the same reference (`SMOKE-TEST-…`), then ask (AskUserQuestion): « Le test est-il concluant ? » → « Oui, tout fonctionne » / « Non, il y a un problème ». If not, ask which one.

Note the date, result and remark in the report's « Test par la personne » section, rewritten after each new test; the result uses the template's choices: « ✅ concluant » or « ❌ non concluant : <ce qui ne va pas> ».

### 6. Fix

Handle the findings according to the "Review rules".

With a stack pack, before the first fix made by this conversation itself (an agent that fixes loads the pack itself), run `pulse-aidd pile contexte implement`, read in full, and follow these instructions for each fix.

For each fix: make it, then explain it in one line. Then run the control review (§ 4 of `examen.md`). **Two cycles** of fixes at most: if a blocking point persists, explain it simply, note it in the report's « Blocage » line (« persiste après 2 cycles : /pulse:get-help ») and suggest typing `/pulse:get-help`.

### 7. Conclude

When the user accepts a ⚠️, note it in « Suite donnée aux constats » and write the **Verdict** line at the top of the report « ⚠️ … accepté par la personne » (or ✅). The task is ready to commit when the verdict is ✅ (or ⚠️ accepted by the user) **and** the manual test is conclusive.

End with the end-of-command block. Next step: `/pulse:commit`. With `tout`: next step `/pulse:commit` if there were fixes, otherwise what comes next in the US index (`/pulse:status`).

## Examples

- `/pulse:review T3`: two assistants review and try task 3; the user gets the verdict, the important points in plain language, then the steps of their test.
- `/pulse:review US-003`: each task in progress of the US is examined, then the user tests them one by one.
- `/pulse:review` without argument: the task in progress is resumed; if there are several, the question « laquelle relire ? ».

## Command references

!`pulse-aidd contexte review --partie 1`

!`pulse-aidd contexte review --partie 2`

To compare a Basse finding with a pack rule: `pulse-aidd pile reference fiche.md`.
