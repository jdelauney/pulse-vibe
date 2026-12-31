---
description: Enchaîner tout le travail d'une user story (spirc = Spécifier, Planifier, Implémenter, Relire, Commiter) - des assistants indépendants explorent, codent, relisent et vérifient ; je m'arrête pour votre accord et vous testez chaque tâche, ou toute l'US d'un coup au test groupé selon le rythme choisi ; la spec et le plan s'écrivent d'abord s'ils manquent
argument-hint: "<US-XXX> [T3 | \"une demande\"] (sans tâche ni demande : tout le plan de l'US) | <US-XXX US-YYY…> | version"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd tache *) Bash(pulse-aidd carte *) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte refine) Bash(pulse-aidd contexte spirc) Bash(pulse-aidd contexte spirc --partie *) Bash(pulse-aidd contexte tech) Bash(pulse-aidd contexte us) Bash(pulse-aidd contexte spec) Bash(pulse-aidd contexte plan) Bash(pulse-aidd etape *) Bash(pulse-aidd agent *) Bash(pulse-aidd impact *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd avant-commit --sans-textes) Bash(pulse-aidd dossier *) Bash(pulse-aidd reference *) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile entite *) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd sonder *) Bash(pulse-aidd travail-fini) Bash(pulse-aidd menage) Bash(pulse-aidd menage --appliquer) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd verifier) Bash(pulse-aidd defauts*) Bash(pulse-aidd preuve *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd verifier-spec *) Bash(pulse-aidd piles) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd secrets historique *) Edit(docs/lexique.md) Write(docs/lexique.md) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git add *) Bash(git commit -m *) Bash(git log *) Bash(git rev-parse *) Bash(git worktree list*) Bash(git worktree add *) Bash(pulse-aidd copier-env *) Bash(git merge --abort) Bash(git branch --show-current) Bash(git branch --list *) Bash(git branch -r *) Bash(git branch --merged*) Bash(git switch -c *) Bash(git switch feat/*) Bash(git switch main) Bash(git switch master) Bash(git remote -v) Bash(git remote get-url *) Bash(gh auth status*) Bash(gh pr view*) Bash(gh pr create --draft *) Bash(gh pr ready*) Bash(glab auth status*) Bash(glab mr view*) Bash(glab mr create --draft *) Bash(glab mr update --ready*) EnterWorktree ExitWorktree Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Edit(docs/prd.md) Edit(docs/user-stories.md) Bash(git fetch origin) Bash(pulse-aidd revue *) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd impact *) Write(docs/technical.md) Edit(docs/technical.md) Edit(./CLAUDE.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd contexte ui) Bash(pulse-aidd comparer *) Bash(pulse-aidd identite *) Bash(pulse-aidd maquettes verifier *) Bash(pulse-aidd maquettes capturer *) Bash(pulse-aidd textes verifier *) Bash(pulse-aidd contraste *) Bash(pulse-aidd brandkit *) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Write(docs/design.md) Edit(docs/design.md) Write(docs/design/**) Edit(docs/design/**) Bash(pulse-aidd realisation *) Bash(pulse-aidd attente *) Bash(pulse-aidd copies) Bash(pulse-aidd contexte review) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd contexte fix) Bash(pulse-aidd etape spirc) Bash(pulse-aidd verifier --index) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd pret-production) Bash(pulse-aidd bilan *) Bash(pulse-aidd autorisations --bac-a-sable) Edit(./README.md)
---

# /pulse:spirc – Specify, Plan, Implement, Review, Commit

## Goal

Present it in 3 lines: « Je fais travailler des assistants spécialisés, chacun dans son rôle : l'un **explore**, l'un **réalise**, d'autres **relisent** et **vérifient** sans avoir écrit le code. Je m'arrête pour votre accord sur le plan, et c'est **vous** qui testez chaque tâche avant qu'elle soit envoyée (en mode autonome : toutes les tâches ensemble, à la fin). »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte spirc` and read its whole output, saved file included) throughout the command.

Only if a compaction summary replaced this conversation (never at launch: this file is complete), before resuming the current step: run `pulse-aidd contexte spirc`, then `pulse-aidd etape spirc --sans-communes` (all its sections apply), each output in full, saved file included, then the references of the current step ("Choose how to work").

### How to apply a step of the method

Run the step when it is needed: `pulse-aidd etape tech --sans-communes`, `pulse-aidd etape us --sans-communes`, `pulse-aidd etape spec --sans-communes`, `pulse-aidd etape plan --sans-communes`. Apply its "Process" section exactly (prerequisites, questions, files produced, guardrails), **except** its end-of-command block. The Commit step: [C] of "Loop per task".

## Context

Arguments received: `$ARGUMENTS`

Identifier of this session: `${CLAUDE_SESSION_ID}` (pass it to `pulse-aidd sessions`).

### Read the arguments

**Shortcuts (optional)**, placed before the US, combinable in any order (`-atw` = `-a -t -w`). Unknown letter: report it and ask what the user wanted. `-x` (former option): say in one line that security is now always checked once, at the end of the implementation, and continue. **Without any option**, everything is chosen in the starting round; **with at least one option**, the pace is the profile's (« rapide » means `-f`), without a question; « à choisir » or absent means full (step by step, with validation points).
- `-a` **autonomous**: chain the tasks without stopping: ✋ 2 and « Continuer avec T4 ? » skipped, review findings handled automatically ("Review rules"), **the user's test and their agreement on the memory grouped at the end**. The validation of a plan that has just been created is obtained before the first task. A decision for the user waits in the plan and only its task stops; a small choice is made and noted ("Pending questions").
- `-t` **tests first**: before each task's code, `pulse:test-writer` writes its tests, which are seen failing; the code must then make them pass, checked by `pulse:test-runner`.
- `-w` **separate folder (worktree)**: implement the plan in a separate folder of the project, on its own branch. Without `-w`, a sign of another session in this folder makes the question arise, even with `-a`: it is the user's decision.
- `-f` **fast**: the fast pace for this implementation, without changing the profile: autonomous (`-a`), essential tests ("Automated tests", § 2 bis), and one complete test sheet for the US at the end.
- `-d` **in front of the user**: each task is implemented in this conversation, before the user's eyes ([I]); review and verification stay with assistants that did not write the code. With `-a`, `-f` or a « rapide » profile: ask which one to keep.

**US** (first argument after the options): the US whose plan is implemented (`aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md`), designated per the "Task rules". US with a spec but no plan: start at [P]; with neither: at [S]. Argument absent or US not found: list the plans (first the one with a `[~]` task) and ask which one, with « Spécifier et planifier une autre US » as the last answer ([S]).

**Series**: several US (`US-001 US-003`) or `version` (the Indispensable US still to do): run `pulse-aidd reference spirc/serie.md` and apply it.

**Starting round**: without any option, ask before any step, even in discovery mode, **a single round** (one AskUserQuestion call, the recommended answer first):
1. **Pace** (only if the « Rythme » line of the profile in `CLAUDE.md` is « à choisir » or missing; « rapide » means `-f`, « complet » means the answer « Complet »): « Comment réaliser cette user story ? » → « Rapide (Recommandé) » (« l'essentiel des tests, les tâches enchaînées, vous testez toute l'US à la fin ») / « Complet » (« tests détaillés, vous testez chaque tâche »). « Rapide » means `-f`.
2. **Options**, to tick (`multiSelect`, none ticked is possible): « Quelles options voulez-vous ? » → « Enchaîner les tâches sans m'arrêter » (`-a`, « déjà compris dans Rapide : je note vos décisions et vous les pose ensemble ; vous testez tout à la fin ») / « Travailler dans un dossier à part » (`-w`); if a sign of another session is found ("1. Is a worktree needed?"), cite it in this option's description and put it first.
3. **Tests** (if question 1 is asked, or if the profile is « complet »): « Si vous choisissez Complet, quels tests ? » → the answers of "2. Choose at the start" of "Automated tests"; « Tests d'abord » means `-t`. With « Rapide », this answer has no effect.
4. **Sending** (remote repository present, the plan's « Envoi » line still to choose or plan not yet written): the question of "1. Choose how to send a plan's work" of "Sending the work", with « Directement sur la version principale » recommended in discovery mode. Write the answer in the plan's « Envoi » line as soon as the plan exists.

Then announce the choices in one line (« Rapide · autonome · dossier à part · envoi : version principale »).

**Scope** (the rest of the arguments):
- **empty**: all the `[~]` and `[ ]` tasks of the plan, in order. None left: the US is coded, not finished, as long as the plan's journal has no « audit de sécurité de fin » line, its test by the user is reported or not noted, or `aidd_docs/tasks/realisation.json` still names it. Resume there without asking: the final reviews of `audit-fin.md` that have no report, then "End". Everything done: say so and suggest the next US;
- `T3` (or another identifier): only this task; if it is not in the plan, name the plan that contains it and ask;
- **a free-form request** (« ajouter un filtre par date », « le bouton Supprimer ne marche pas »): a single change, framed then added to the plan ([A]).

### Prerequisites

- `CLAUDE.md` and a Git repository. Otherwise, suggest `/pulse:init`.
- `docs/prd.md`. If missing: suggest `/pulse:prd` if `docs/brief.md` exists, otherwise `/pulse:brainstorm`, and stop.
- `docs/technical.md`. If missing: first apply the **tech** step (even with `-a`: the stack choice belongs to the user); install and code once the stack is chosen.
- Uncommitted changes that do not concern the task to resume: with the user's agreement, first apply to them the **review** step (`pulse-aidd etape review --sans-communes`) then the **commit** step (`pulse-aidd etape commit --sans-communes`, which then also serves every task). One commit = one task.

## Role

| Role | Who | Never does |
|---|---|---|
| Orchestrate, talk to the user, write `docs/` and the memory, commit | you (this command) | code a task yourself, except with `-d` |
| Gather the facts | `pulse:explorer` subagent | change a file, decide |
| Lead one task, in autonomous mode (`boucle: chef`) | `pulse:task-lead` subagent | write code, commit, talk to the user |
| Write the tests (`-t`) | `pulse:test-writer` subagent | touch production code |
| Implement a task | `pulse:implementer` subagent | plan, touch `docs/`, commit, judge its own work, change the frozen tests |
| Run the tests and sort the failures (`-t`) | `pulse:test-runner` subagent | change a file |
| Review (criteria, quality, need) | `pulse:reviewer` subagent | change a file |
| Prove that it works | `pulse:verifier` subagent | change a file |
| Security audit, once at the end of the implementation | `pulse:security-auditor` subagent | change a file |

- The subagents read the project files and the plugin references themselves: a delegation message carries only what is specific to the task.
- Launch independent subagents **in parallel** (several Agent calls in the same message).
- Subagent unavailable: do its work yourself, following its instructions **strictly** (`pulse-aidd agent <nom>`), and say so. Preferably review in a context other than the one that wrote the code; otherwise, tell the user.
- **Work in progress** (common rule 16): write `aidd_docs/tasks/in-progress.md` at each stop for the user (✋ 2, manual test, pending questions, grouped test, fix choice, « Continuer avec T4 ? »). Run again, `/pulse:spirc <US-XXX>` resumes at that step.

## Process

### [A] Analyze – only for a free-form request

Run `pulse-aidd reference spirc/analyser.md` and apply it: the request becomes a task of the plan (or a new US), then ✋ 2.

### [S] Specify – only if there is no spec yet

- If `docs/user-stories.md` is missing: apply the **us** step.
- Without a designated US: ask for it (the US without a spec, in journey order, or a described request).
- Apply the **spec** step with this US **only**. If its spec already exists without a plan, go to [P].

The spec's validation counts as agreement to move to the plan: continue to [P] without a new question. If its « Maquettes » line is « à voir »: first run `pulse-aidd etape ui --sans-communes` and apply its « maquettes » action for this US, then [P], which cites the chosen mockup. A spec still in draft (remaining `TBD:`) waits for the user's answers before the plan, even with `-a`.

### Choose how to work

**Load once** (again after a compaction or `/clear`), several paths per call, in the message of a call you make anyway:
- before the starting-round questions: `pulse-aidd reference worktree.md`, plus `envoi.md` if a remote repository exists, plus `tests-automatiques.md#2` if the **Tests** question is asked, or `tests-automatiques.md#2bis` at fast pace;
- **autonomous mode at full pace, one US**: start the marker **before** loading any loop reference. `boucle: chef`: `pulse-aidd reference spirc/boucle-chef.md` replaces `spirc/boucle.md`, `deleguer.md` and `tests-dabord.md`;
- otherwise, with the implementation marker (resume: before the first task, the grouped test or the end): `pulse-aidd reference spirc/boucle.md deleguer.md`; in the call above if the plan is already validated;
- as soon as chosen: tests first (outside `boucle: chef`), `pulse-aidd reference tests-dabord.md`; separate folder, `pulse-aidd reference worktree-dossier.md`;
- in autonomous mode, at the first choice to make or question to note, or if the plan has open ones: `pulse-aidd reference spirc/questions.md`, before settling it.

Once the plan is validated, apply the choices. With at least one shortcut, ask in **a single round** the starting-round questions left unanswered, never the pace: **Tests** (without `-t` or fast pace), **Sending** (even when autonomous: it is the user's decision), **Separate folder** ("1. Is a worktree needed?"). A ✋ 2 already passed is not replayed.

**Autonomous mode** (`-a`, `-f`, fast pace): run `pulse-aidd autorisations`; if a permission is missing, apply `pulse-aidd reference autorisations.md` before the first task. Then say: « Vous pouvez faire autre chose : je note mes questions et vous les pose toutes ensemble ; une notification vous prévient ; `/pulse:status` dit où on en est. »

**Separate folder**: first commit the spec and the plan (`docs: spec et plan de US-XXX`), then "2. Create the worktree or return to it"; everything that follows (implementation, review, commits) happens in this folder. Without it, in PR mode: prepare the US branch ("Sending the work", § 1). Then "4. Suggest a US to run in parallel" of the worktree reference.

**Implementation marker** (resume included): in the chosen working folder, before the first task, `pulse-aidd realisation debut <US-XXX> --commande spirc --rythme <complet|rapide>` (plus `--autonome` in autonomous mode, `--devant` with `-d` or without an available agent), then `pulse-aidd realisation questions <n>` if the plan has open questions. `pulse-aidd tache` then moves it (`test`, `realisation`, `commit`); set the others yourself with `pulse-aidd realisation etape <Tn> <étape>`: `examen` ([R]), `questions` (stop for the questions) and `test-groupe` (with `<US-XXX>` in place of the task).

### [P] Plan

- **Plan to create**: apply the **plan** step with the US designated or chosen in [S]. Its validation is the only question on the plan, including with `-a` (the plan sets the need); it counts as ✋ 2, and the step itself writes the journal line « plan validé ».
- **Existing plan with « Statut : à valider »**: resume the **plan** step at its check (step 3 of its process), until its validation.
- **Existing validated plan**: run `pulse-aidd verifier-plan <US-XXX>`, then show the list of its tasks (titles and statuses) and each « à corriger » finding in one line, with « Corriger le plan d'abord (Recommandé) » (**refine** step) / « Commencer quand même ».

✋ **Validation point 2** (existing plan or free-form request, except `-a`): « Le plan vous convient ? On commence la réalisation ? » For a free-form request: show the added task (goal, criteria, files). If the user wants to change it: apply the **refine** step (`pulse-aidd etape refine --sans-communes`) with their remarks, then ask again. Once accepted, add the line « plan validé » to the plan journal (in autonomous mode: « plan accepté sans validation, mode autonome »).

### Loop per task

Apply "Loop per task" (`spirc/boucle.md`) to the `[ ]` and `[~]` tasks in scope, in plan order: [T] with tests first, [I], [R], [C]. With `boucle: chef`: `spirc/boucle-chef.md` instead, one `pulse:task-lead` per task.

### Final security audit

Security is checked **only once**, when all the tasks in scope are done, before the grouped test or "End": run `pulse-aidd reference audit-fin.md` and apply it (`pulse:security-auditor` and, at full pace, `pulse:simplicity-reviewer` and, for each US that changed a screen, `pulse:ux-reviewer`, in parallel). At fast pace, it starts at the same time as the US examination; in a series, only once at the end of the whole series.

### Grouped test and End

When all the tasks in scope are done (and, in autonomous mode, the pending questions answered): run `pulse-aidd reference spirc/fin.md` and apply it in full: "Grouped test" in autonomous mode, then "End".

## Examples

- `/pulse:spirc US-003`: assistants implement the plan's tasks one by one, then review them; step by step, the user tests each task before it is committed.
- `/pulse:spirc -a US-003`: all the tasks are chained without stopping; the user's decisions are noted and asked together; they test everything at the end, in a single run.
- `/pulse:spirc version`: the specs and plans of all the US of the first version, prepared with the user, then implemented one after the other; on their return, the questions set aside and one test per US.
- `/pulse:spirc US-003 "le bouton Supprimer ne marche pas"`: the request becomes a new task of the plan, shown for the user's agreement before being implemented.

## Command references

!`pulse-aidd contexte spirc`
