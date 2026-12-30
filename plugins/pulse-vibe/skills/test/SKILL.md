---
description: Lancer les tests automatiques du projet et expliquer chaque échec (lancer), ou écrire les tests d'un code existant à partir des scénarios de la spec (ecrire), par des assistants spécialisés
argument-hint: "[lancer | ecrire <US-XXX | Tn | chemin>]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd contexte test) Bash(pulse-aidd etape fix --sans-communes) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd verifier) Bash(pulse-aidd preuve *) Bash(pulse-aidd pile contexte *) Read Glob Grep Bash(git status *) Bash(git diff *) Edit(aidd_docs/tasks/**) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd contexte fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd sonder *)
---

# /pulse:test – Automated tests

## Goal

- **`lancer`** (or no argument): run the whole suite, explain each failure simply and propose who fixes it.
- **`ecrire <cible>`** (`écrire` accepted): write the tests of existing code that has none, from the spec's scenarios and the acceptance criteria. Target: a US (`US-003`, all its `[x]` tasks), a task (`T3`), or a code file or folder.

Sentence to say: « Les tests sont de petits programmes qui vérifient automatiquement que l'outil fait ce que la spec demande. Un assistant les lance ou les écrit ; un autre, qui n'a pas écrit le code, juge les résultats. »

To write tests **before** the code of a new task: `/pulse:implement -t` or `/pulse:spirc -t`.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte test` and read its whole output, saved file included) throughout the command.

## Context

Arguments received: `$ARGUMENTS`

### Prerequisites

- `docs/technical.md`; otherwise propose `/pulse:tech` and stop.
- « Tester » in « Commandes du projet » exists. When it is « aucune »: apply `pulse-aidd reference tests-outil.md` (propose installing a test tool); without agreement, stop.
- Note the files already modified (`git status --short`): at the end, show only what this command changed.

## Process

### Run

1. Delegate to **`pulse:test-runner`**, phase « suite complète »: the « tester » command (and coverage if it exists), the current plans (`aidd_docs/tasks/*/PLAN-SPEC-US-*.md`) to link a failure to a task.
2. Present:

   ```
   🧪 Tests : <n réussis> réussis · <n en échec> en échec · <n instables> instables
   ```

   then each failure in one simple line: what does not work, the cause (code, test, environment, flaky), the task concerned if found.
3. Failures: ask (AskUserQuestion) « Corriger maintenant (Recommandé) » / « Seulement noter les échecs ».
   - Failure **caused by the code**: one by one, with the **fix** step (`pulse-aidd etape fix --sans-communes`), the test and its failure message.
   - Failure **caused by the test** or **flaky** test: `pulse:test-writer`, mode « corriger », with the test-runner's list; then run the test-runner again on these tests. Two cycles at most.
   - Failure **caused by the environment**: guide the user step by step.
4. Handle test quality findings per "Review rules: findings".

### Write

At the start, in the message of `git status --short`, run `pulse-aidd reference test/ecrire.md` and follow it (`pulse-aidd tests gherkin` only for a spec without scenarios).

### End

```
🧪 Tests : <n écrits> écrits · <n réussis> réussis · <n en échec> en échec (dont <n> défauts du code)
Fichiers : <liste>   (git diff --stat)
```

Finish with the end-of-command block. Next step: `/pulse:fix "<échec>"` if a code defect remains; otherwise `/pulse:commit` (message `test(<Tâche>): …` or `test: …`).

## Examples

- `/pulse:test`: all tests run; the user sees how many pass, and each failure explained in one line with the offer to fix it.
- `/pulse:test ecrire US-003`: tests written from the spec's scenarios, run right away; a code defect found is explained simply.

## Command references

!`pulse-aidd contexte test`
