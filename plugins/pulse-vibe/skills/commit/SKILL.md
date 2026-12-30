---
description: Enregistrer une version dans Git - un sujet par commit, message clair, après contrôle des secrets ; option push pour l'envoyer
argument-hint: "[push] [\"message\"] (facultatifs)"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte commit --partie *) Bash(pulse-aidd etape pr --sans-communes) Bash(pulse-aidd avant-commit) Bash(pulse-aidd avant-commit --sans-textes) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(git status *) Bash(git diff *) Bash(git add *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(git commit -m *) Bash(git log *) Bash(git rev-parse *) Bash(git branch --show-current) Bash(git branch --list *) Bash(git branch -r *) Bash(git branch --merged*) Bash(git symbolic-ref *) Bash(git switch -c *) Bash(git switch feat/*) Bash(git switch main) Bash(git switch master) Bash(gh auth status*) Bash(gh pr view*) Bash(gh pr create --draft *) Bash(gh pr ready*) Bash(glab auth status*) Bash(glab mr view*) Bash(glab mr create --draft *) Bash(glab mr update --ready*) Bash(git worktree list*) Bash(git worktree add *) Bash(git merge --abort) EnterWorktree ExitWorktree Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Bash(git remote -v) Bash(git remote get-url *) Bash(git fetch origin) Bash(pulse-aidd revue *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier-plan *) Edit(./README.md)
---

# /pulse:commit – Save a version

## Goal

Save the current state of the project in the Git history. Explain: « Un commit est une photo datée de votre projet, avec une légende. On peut toujours revenir à une photo précédente, avec `/pulse:annuler`. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte commit` and read its whole output, saved file included) and the "Git conventions" (same place) throughout the command.

## Context

Arguments: `$ARGUMENTS` — if the **first word** is `push`, push the branch after the commit; the rest, if any, is the message proposed by the user. Anywhere else, the word `push` is part of the message: `/pulse:commit "ajoute le bouton push"` commits without pushing.

ID of this session: `${CLAUDE_SESSION_ID}` (pass it to `pulse-aidd sessions` when leaving a worktree).

### Prerequisites

- A Git repository; otherwise suggest `/pulse:init`.
- Changes to commit; otherwise say everything is already saved and, with `push`, offer to send unsent commits.

## Process

Group the calls of the steps below by message, in this order:

1. `pulse-aidd avant-commit` (Git state, `[~]` tasks with their `revue`, `docs/technical.md`; when needed, `.gitignore` template, `readme-projet.md`, `docs/brief.md`; in a loop, `--sans-textes` except for the last task) and `pulse-aidd menage`. Don't rerun or reread what they show. Stop if `reprendre` says so.
2. Per task, `pulse-aidd verifier-plan <US-XXX> --apres <Tn>`; Read the plan, every changed file and, for the last task, `README.md` if present.
3. All edits (plan, `README.md`, `.gitignore`).
4. Proof: `preuve etat`; if step 3 changed more than the plan, its rerun directly.
5. Two messages per subject: `git add` + `verifier --index` (calls of one message run in order), then `git commit` + `git log`.

### 1. Security checks

- `.gitignore` exists and excludes the local secrets file (the one in « Secrets et variables d'environnement » of `docs/technical.md`, `.env` by default). Otherwise, and only then, run `pulse-aidd modele gitignore.template`, add its lines and explain why.
- `git status` shows no local environment file (only `.env.example` may appear).

Keys and project rules are checked at commit time (step 6).

### 2. Check that the task was reviewed and tested

This check covers the `[~]` tasks of the plans (`aidd_docs/tasks/*/PLAN-SPEC-US-*.md`) concerned by this commit: those whose files are part of it (subjects sorted in § 3; called by `/pulse:spirc`: the current task). For each one, run `pulse-aidd revue <Tn>` (several tasks: `pulse-aidd revue T3 T4`) and follow its `reprendre` line:

- `commit`: the task is reviewed, verified and tested by the user (or its test is postponed to the grouped test of autonomous mode). At full pace: `pulse-aidd preuve etat --exiger us <US-XXX>` (limited net noted in the plan journal: without `--exiger us`, except for the last task of the US outside `/pulse:spirc`; if « Construire » exists and the task touches a page, a route or the configuration: add `--exiger construction`). Proof up to date ✅: continue; stale, missing or insufficient scope: the rerun it indicates, once (Bash tool: `timeout` 600000, or in the background if it says so); up to date ❌: stop, state the failures and suggest typing `/pulse:review <Tn>`.
- `examen` (no report), called by `/pulse:spirc` at fast pace: continue; the whole US will be reviewed at the end, the journal remark is « rythme rapide · relecture de l'US à la fin ».
- `examen` (no report), in all other cases: ask (AskUserQuestion) « Cette tâche attend encore sa relecture. » → « Lancer la relecture d'abord (Recommandé) » / « Enregistrer quand même ». Review first: stop and suggest typing `/pulse:review <Tn>`. Commit anyway: the task's journal line carries the remark « enregistrée sans relecture, à la demande de la personne ».
- `test`: the user's test is still missing. Commit only a tested task: stop, say it in one sentence (« Votre test de T3 manque encore : c'est lui qui confirme que la tâche fonctionne. ») and suggest typing `/pulse:review <Tn>`, which resumes directly at the test.
- `correction` or `aide`: the last report is not validated (findings to fix, or inconclusive test). Stop, say it in one sentence, and suggest typing `/pulse:review <Tn>` (`/pulse:get-help` for `aide`).
- `aucune` (the task is in no plan): say so and ask which task it is.

A commit with no task concerned (`docs:`, `chore:`, the memory, a fix unrelated to the task) always goes through: a `[~]` task still waiting for its test is only reported in one line (« T3 attend encore votre test. »).

### 3. Sort the changes by subject

From `avant-commit` (`modifications`, `deja-prepare`), group files by subject (Git conventions § 1): current task (files it lists or created), project memory, unrelated change…

- **Several subjects**: show them in a few lines (subject → files) and propose one commit per subject (AskUserQuestion: « Un commit par sujet (Recommandé) » / « Tout dans un seul commit » / « Seulement la tâche, le reste plus tard »). Then handle the subjects **one by one**: steps 4 to 6 for each.
- Files already staged by the user (`git add`): keep that selection and ask before adding others.
- Changed file explained by neither the task nor the user: report it and leave it out by default.
- **Called by `/pulse:spirc`** (one task at a time): the subject is the task, with the memory files accepted for this commit; report the other files, left out, in one line.

### 4. Prepare the message

Follow "The message" of the Git conventions; `Réf. : <US>` when the task belongs to a US (read in its plan or spec). Explain types once. If the user proposed a message, start from it, fit it to the convention and say so.

### 5. Update the plan

For each `[~]` task concerned by this commit, first read its deviations: each justified deviation (unplanned file changed, planned file untouched) is written in the task's « Fichiers » line and in the journal remark (« écart : … »); a deviation without a reason is reported to the user before committing. Then set the task to `[x]` in its plan and add a line to that plan's « Journal » table (date, task, message, remark per "Keep a record": autonomous mode is read in the report's `Mode` line). The plan is one of this commit's files.

**Last task of the plan**: complete `README.md` (`pulse-aidd reference readme-projet.md`, § 5), in this commit and before step 4's proof: written after it, it makes it outdated.

**Files left without a reason**: read `menage`. Each `a-confirmer` (appeared during the implementation, outside the plan) stays out of the commit. Commit first, whatever the answer. Then ask a single question for all of them (AskUserQuestion, each file named with what it seems to be): « Les mettre de côté, récupérables 7 jours (Recommandé) » (`pulse-aidd menage ecarter <fichiers>`) / « Les garder » (`pulse-aidd menage garder <fichiers>`), « Les garder » recommended if `cite-par` exceeds 0. In autonomous mode, this question waits for the grouped test.

### 6. Commit

- Show this commit's files and message.
- `git add <fichiers du sujet>`, then `pulse-aidd verifier --index` (keys and project rules in the staged files; a ❌ follows "When a check refuses the commit"), then `git commit` with the message (body and `Réf.` included), as `git commit -m "<sujet>" -m "<corps>"`.
- **Commit refused by a check**: explain why it is a protection and apply "When a check refuses the commit" of the Git conventions.
- Show `git log --oneline -3` and explain its first line.

### 7. Send

- **Commit of a task**: apply "2. Send after each committed task" of "Sending the work". If a remote repository exists and the plan's « Envoi » line is still « à choisir »: first apply its § 1 (the choice is saved in the next commit; in PR mode, on the main branch, unsent commits move to the US branch as the **pr** step provides, section B.1).
- **Other commit** (documents, memory…): send only with `push`.
- Current branch: `git branch --show-current`. No remote repository (`git remote -v` empty): keep the commit local; with `push`, suggest `/pulse:init` to link one (or `/pulse:deploy`).
- Announce in one sentence: « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met votre travail sur le dépôt distant. » Then `git push`. Push refused: Git conventions § 4.
- Push to the main branch of a site already live (« Adresses » of `CLAUDE.md`): also say in the announcement that the push updates the site if automatic deployment is in place (common rule 17); outside a `/pulse:spirc` or `/pulse:implement` loop, then suggest `/pulse:deploy`, which checks the new version online.

### 8. Summary

In two lines: short ID and message of each commit, file count, fixes made after a refusal, push result (« envoyé sur `<branche>` » or « resté en local »).

### Next

- Tasks remain in the plan: recommended next step `/pulse:spirc <US-XXX>` (the rest of the plan runs on) or, to go step by step, `/pulse:implement <US-XXX> <tâche suivante>`.
- This commit finishes the plan outside `/pulse:spirc` (tasks done one at a time): security is checked once, now; recommended next step `/pulse:security`, then what follows below.
- The plan is finished, in PR mode: apply "3. End of the plan, in PR mode" of "Sending the work". Plan finished on a **work branch** other than the main branch: next step `/pulse:pr`, to propose the merge.
- The plan is finished and US still wait for their spec: next step `/pulse:spec <US-XXX suivante du parcours>`.
- All the « Indispensable » US are finished, the next task is « Mettre en ligne… », or the plan is finished and sent to the main branch of a live site: next step `/pulse:deploy` (online check).
- Commit made **in a worktree** (`git rev-parse --git-dir` differs from `git rev-parse --git-common-dir`) and US plan finished: apply "3. Finish: bring the work together" of `pulse-aidd reference worktree-dossier.md`.
- The site is already live and this version stays local: next step `/pulse:deploy` (it sends, then checks the version online).

End with the end-of-command block.

## Examples

- `/pulse:commit`: the user's changes sorted by subject and the proposed message; the saved version then appears with its short ID.
- `/pulse:commit push`: the same, then the push to the remote repository, after the user's approval.
- `/pulse:commit` for a task the user has not tested yet: the command stops and suggests `/pulse:review T3`, which resumes at their test.

## Command references

!`pulse-aidd contexte commit --partie 1`

!`pulse-aidd contexte commit --partie 2`
