---
description: Réaliser une tâche d'un plan et l'expliquer, en coulisse ou devant vous, au besoin dans un dossier à part ; pour enchaîner tout le plan, /pulse:spirc
argument-hint: "<US-XXX> <T3>"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd tache *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd avant-commit --sans-textes) Bash(pulse-aidd impact *) Bash(pulse-aidd carte *) Bash(pulse-aidd contexte implement) Bash(pulse-aidd contexte implement --partie *) Bash(pulse-aidd etape implement) Bash(pulse-aidd etape pr --sans-communes) Bash(git add *) Bash(pulse-aidd agent *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile entite *) Bash(pulse-aidd sessions *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd seo *) Bash(pulse-aidd verifier) Bash(pulse-aidd preuve *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd pile contexte *) Edit(docs/lexique.md) Write(docs/lexique.md) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git rev-parse *) Bash(git worktree list*) Bash(git worktree add *) Bash(pulse-aidd copier-env *) Bash(git branch --show-current) Bash(git branch --list *) Bash(git switch -c *) Bash(git switch feat/*) Bash(git remote -v) Bash(git remote get-url *) Bash(gh auth status*) Bash(gh pr view*) Bash(gh pr create --draft *) Bash(glab auth status*) Bash(glab mr view*) Bash(glab mr create --draft *) EnterWorktree ExitWorktree Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Edit(docs/prd.md) Bash(git fetch origin) Bash(pulse-aidd revue *) Bash(pulse-aidd travail-fini) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd realisation *) Bash(pulse-aidd tests-figes *) Edit(./README.md)
---

# /pulse:implement – Implement a task

## Goal

Implement **one task** of a plan (`aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md`), behind the scenes or in front of the user, then explain what was done and how to test it. Review and commit come next, with `/pulse:review` and `/pulse:commit`.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte implement` and read its whole output, saved file included) throughout the command.

## Context

Arguments received: `$ARGUMENTS` (the options, the US, then the task)

Identifier of this session: `${CLAUDE_SESSION_ID}` (pass it to `pulse-aidd sessions`).

### Shortcuts (optional)

They answer the questions of § 0 in advance; placed before the US, combinable (`-sw` = `-s -w`). Unknown letter: report it and ask what the user wanted. `-s` with `-d`: ask which one to keep.
- `-s` **behind the scenes**: the `pulse:implementer` subagent codes in its own context.
- `-d` **in front of the user**: implement in this conversation, before the user's eyes.
- `-w` **separate folder (worktree)**: work in a separate folder, on its own branch.
- `-t` **tests first**: `pulse:test-writer` writes the task's tests, which are seen failing; the code must make them pass, checked by `pulse:test-runner`.

### Prerequisites

- **The plan**: that of the designated US ("Task rules"). Not found: list the plans (the one with a `[~]` task first) and ask which one. No plan: suggest `/pulse:plan`.
- **The task**: if it is not in the plan, name the plan that contains it and ask. **Without a task**: say in one sentence that the whole plan is chained with `/pulse:spirc <US-XXX>`, typed by the user, then ask (AskUserQuestion): « Je tape /pulse:spirc US-XXX pour enchaîner tout le plan (Recommandé) » / « Réaliser seulement <Tn> – <titre> ici » (the plan's first `[~]` task, otherwise `[ ]`).
- The spec and the US in the same folder and `docs/technical.md` are required; otherwise, suggest the missing command (without `docs/technical.md`: `/pulse:tech`, and wait for the stack choice before installing or coding).
- Uncommitted changes that concern **another task** (`git status`): suggest typing `/pulse:review` then `/pulse:commit` for that one first. One commit = one task.
- Task already `[~]`: read from top to bottom, the first line that applies decides.

  | Situation | Resume |
  |---|---|
  | `aidd_docs/tasks/in-progress.md` concerns this command and this task | resume at its step (common rule 16) |
  | `pulse-aidd realisation` shows `commande: implement`, `us: <US-XXX>`, `tache: <Tn>`, `etape: realisation` or `test`, without `perime: oui`, and test files are already staged (`git diff --cached --name-only`) | these are the frozen tests of tests first: resume at "Green: implement" of `pulse-aidd reference tests-dabord.md`; § 3 goes on until the ✅ Vert verdict |
  | the same marker, without staged tests | code started: resume at § 2, in front of the user if `devant: true` |
  | otherwise | run `pulse-aidd revue <Tn>`: `examen`, `test`, `correction` or `aide` → suggest typing `/pulse:review <Tn>`; `commit` → `/pulse:commit`; `decision` (task paused on a question) → `/pulse:spirc <US-XXX>`, which asks the question then resumes the task; `aucune` → say so and ask which task is meant |
- Task « Mettre en ligne… »: it is done with `/pulse:deploy`. All tasks `[x]`: congratulate the user and suggest `/pulse:deploy`.

## Process

### 0. Choose how to work

**Discovery mode** ("Implementation rules"): no question, tests first. Otherwise, **a single round** (AskUserQuestion, 4 questions at most) with, as applicable:
- **Mode** (without `-s` or `-d`): « Comment réaliser la tâche ? » → « Je code en coulisse (Recommandé) » (« un assistant spécialisé code à part : la conversation reste légère ») / « Je code devant vous » (« vous voyez chaque étape »). No answer possible: behind the scenes. `pulse:implementer` subagent unavailable: in front of the user, and say so.
- **Tests** (without `-t`): "2. Choose at the start" of "Automated tests".
- **Separate folder** (without `-w`): "1. Is a worktree needed?", if the question arises.
- **Sending**: as soon as a remote repository exists, run `pulse-aidd reference envoi.md` (at every launch, including a resume); apply "1. Choose how to send a plan's work" if the plan's « Envoi » line is « à choisir »; in PR mode, prepare the US branch or return to it.

**With a separate folder**: `pulse-aidd reference worktree-dossier.md`, "2. Create the worktree or return to it", **before** marking the task `[~]`.

Announce the choice in one line (« Je code en coulisse · tests d'abord · dans le dossier à part `us-003-<nom>` »). Then "4. Suggest a US to run in parallel" of the worktree reference.

### 1. Announce

`pulse-aidd tache commencer <US-XXX> <Tn>`, after the marker below (plan `[~]`, step `test`, task map), then announce in 4 lines at most: « **T3 – Titre**. Je vais : … (2 à 4 puces). Fichiers concernés : … »

**Implementation marker**: `pulse-aidd realisation debut <US-XXX> --commande implement --rythme <rapide|complet>` (`rapide` if the profile is « rapide », otherwise `complet`), plus `--devant` in front of the user; at each step, `pulse-aidd realisation etape <Tn> <test|realisation>`; before the end block, `pulse-aidd realisation fin`.

**Work in progress** (common rule 16): at each stop for the user (blocker, choice), write `aidd_docs/tasks/in-progress.md` with « Pour reprendre : `/pulse:implement <US-XXX> <Tn>` »; delete it (`pulse-aidd travail-fini`) as soon as they answer.

### 2. Implement

Follow "Group each transition".

**Tests first** (by default; exceptions: fast pace, « Sans tests automatiques » chosen, or a task without automated test in the plan): run `pulse-aidd realisation etape <Tn> test` and `pulse-aidd reference tests-dabord.md`, then apply "Red: write the tests" before any code. Then implement as below, with its step 4.

**Behind the scenes**: delegate to **`pulse:implementer`** per `deleguer.md` (message, then return).

**In front of the user** (marker started with `--devant`; tests first is recommended there too, so also when the question gets no answer): load in one message `realisation etape`, `agent implementer`, families, recipes. Read the output of `pulse-aidd realisation etape <Tn> realisation`, stack pack sheet included, in full before writing the first file. Apply here, from `pulse-aidd agent implementer`, its "Absolute rules", its "Method" (quality rules per family included) and that sheet (its "Stack pack"), announcing each step: what you read, what you write and why. A fix made by this conversation outside this step starts with `pulse-aidd pile contexte implement`, read in full, if it is not in the conversation. Stop as soon as a choice for the user appears (« Bloqué – décision nécessaire »), as when the agent returns.

### 3. Verify

**Tests first**, in front of the user and behind the scenes alike: delegate to **`pulse:test-runner`**, "Green: implement" (step 5), then "Sort the failures", until its ✅ Vert verdict or the stop after two cycles.

Reread each acceptance criterion of the task and check that the code fulfills it (behind the scenes: in the implementer's changes, beyond its report; an unmet criterion is sent back to it as an error, within the same two attempts).
- **Behind the scenes**: rely on « Vérifications lancées » and « Tests » in the implementer's report and on the end-of-turn check; do not rerun these checks. Error reported: rerun the implementer with the list (`deleguer.md`, a fix), two attempts at most.
- **In front of the user**: run the automatic checks of « Commandes du projet » (lint, format, types, and the task's tests when the test-runner did not run them; « aucune »: say so) and fix, two attempts at most.

A remaining error is cited in the implementation report, and the end block suggests typing `/pulse:auto-fix`. A criterion that can only be checked by clicking goes into the manual test.

### 4. Explain

1. **What changed**: one file per line, with its role.
2. **« 💡 La notion du jour »**: **one** programming concept present in the code written, preferably absent from the lexicon (then add it there), a 3 to 8 line excerpt explained simply.
3. **« 🧪 À vous de tester »**: write the task's test sheet, `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<Tâche>-<titre-de-la-tache>.md` (template `pulse-aidd modele smoke-test.md`; rules `pulse-aidd reference tests/test-manuel.md` § 1), launch the application in the background, then give the link to the sheet, its duration and its first step. With a stack pack, run `pulse-aidd impact --changements --phrase --us <US-XXX>` and copy its `a-reessayer` sentence when it names a page; in the other cases (« aucune autre page », result « inconnu » or « aucun »), say nothing about it.
4. **The implementation report** (common rules § 4), built from the « Vérifications lancées » and « Tests » sections of the implementer's report (behind the scenes) or from the checks of § 3 (in front of the user). It says that the independent proof will come from `/pulse:review`.

The task **stays `[~]`**: it will be finished after review and commit.

Finish with the end-of-command block. Next step: `/pulse:review`, where two independent assistants review the task and try it running, then `/pulse:commit`. In a separate folder, stay there; once the plan is finished, `/pulse:commit` offers to bring the work together.

## Examples

- `/pulse:implement US-003 T3`: task T3 is implemented, then explained: what changed, the concept of the day and the steps for the user to test it.
- `/pulse:implement -d US-003 T3`: the same work, done in front of the user step by step, to learn by watching.
- `/pulse:implement US-003` without a task: Pulse suggests typing `/pulse:spirc US-003` to chain the whole plan, or implementing only the next task here.

## Command references

!`pulse-aidd contexte implement --partie 1`

!`pulse-aidd contexte implement --partie 2`
