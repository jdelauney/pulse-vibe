---
description: Travailler sur une version parallèle et proposer de la rassembler - créer la branche de travail, puis ouvrir sur le site du dépôt la proposition en brouillon, décrite à partir des commits, du plan et des relectures
argument-hint: "[branche [<US-XXX>] | <branche de base>] (vide : ouvrir la demande pour la branche en cours)"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd contexte pr) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd pile reference *) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git branch --show-current) Bash(git branch --list *) Bash(git branch -r *) Bash(git branch --merged*) Bash(git rev-parse *) Bash(git remote -v) Bash(git remote get-url *) Bash(git symbolic-ref *) Bash(git fetch origin) Bash(git switch -c *) Bash(git switch feat/*) Bash(git switch main) Bash(git switch master) Bash(gh auth status*) Bash(gh repo view *) Bash(gh pr create --draft *) Bash(gh pr view*) Bash(glab auth status*) Bash(glab repo view *) Bash(glab mr create --draft *) Bash(glab mr view*)
---

# /pulse:pr – Work branch and merge request

## Goal

Sentence to say the first time: « Une branche, c'est une version parallèle de votre projet : vous y avancez sans toucher au site en ligne. Une proposition, sur le site du dépôt, permet ensuite de rassembler ce travail dans la version principale ; on peut la relire, la tester, puis l'accepter sur le site du dépôt. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte pr` and read its whole output, saved file included) throughout the command.

Also apply the "Git conventions" (loaded at the end of the file).

This command **always leaves the merge to the user** and leaves the project's code and documents as they are.

## Context

Argument: `$ARGUMENTS`

### Choose the action

| Argument | Action |
|---|---|
| `branche [<US-XXX>]` | **A. Create the work branch** |
| empty | **B. Open the merge request** for the current branch |
| a branch name | **B**, with this branch as base |

### Common prerequisites

- Git repository (`git rev-parse --is-inside-work-tree`), otherwise suggest `/pulse:init`.
- Remote repository (`git remote get-url origin`), otherwise suggest `/pulse:deploy` (first go-live): a merge request is made on an online repository.
- **Main branch**: read it every time, after `git fetch origin` (Git conventions § 5).

## Process

### A. Create the work branch (`branche [<US-XXX>]`)

1. Uncommitted changes (`git status --short`): suggest typing `/pulse:commit` first, unless the user wants to take them to the new branch (they follow automatically).
2. **Name**: take it from the designated plan, the spec or the user's request (missing: rule "Argument missing or not found"), following Git conventions § 5: `feat/us-xxx-<nom>` by default, `fix/…` for a fix. Have it validated (AskUserQuestion, the proposed name with « (Recommandé) », « Autre nom »).
3. Start from the up-to-date main branch (announce: « Claude Code va vous demander l'accord pour `git pull` : c'est ce qui récupère la dernière version du dépôt distant. »): `git switch <principale>`, `git pull`, then `git switch -c <nom>`. Branch already there: offer to return to it (`git switch <nom>`).
4. Explain: « Vous êtes maintenant sur `<nom>`. Vos commits y seront rangés ; le site en ligne change seulement quand sa proposition est acceptée sur le site du dépôt. »

Next step: `/pulse:spirc <US-XXX>`, then `/pulse:pr` when the work is ready.

### B. Open the merge request

#### 1. Check

- Uncommitted changes: suggest typing `/pulse:commit` first and stop.
- **On the main branch**:
  - Some commits are not sent yet (`git fetch origin`, then `git log --oneline origin/<principale>..HEAD`): offer to **move them to a new branch** (name as in A.2). Explain: « Vos commits seront rangés sur la branche `<nom>` ; la branche principale reviendra à l'état du dépôt en ligne. Tout est conservé. » After explicit approval (AskUserQuestion), announce: « Claude Code va vous demander l'accord pour déplacer la branche principale : c'est ce qui range vos commits sur `<nom>`. » Then `pulse-aidd deplacer-commits <nom> --principale <principale>` and show its output. Code 2: nothing changed, explain the refusal (`divergence`: suggest `git pull` first). Code 3 with `etat: echec` or `etat: controle-final-echoue`: the main branch is back at its starting point and the commits stay on `branche-gardee`; explain and suggest typing `/pulse:get-help`. Code 3 with `etat: etat-incertain`: the main branch must be checked before any other action (the `principale` line gives its starting commit); say so and suggest typing `/pulse:get-help`.
  - All commits already sent: explain that a merge request starts from a work branch, and suggest `/pulse:pr branche` for next time.
- Branch identical to the base: say that the merge request needs new commits, and stop.

#### 2. Gather

- **Base**: the argument if there is one, otherwise Git conventions § 6. State it with its reason (« vers `main`, la branche principale du dépôt »).
- **Tool**: deduced from the remote repository's address (Git conventions § 6); check the connection (`gh auth status` or `glab auth status`).
- **Change**: `git log --oneline <base>..HEAD` and `git diff --stat <base>...HEAD`. Collect the tasks cited in the commits (`(Tn)`), their plan in `aidd_docs/tasks/<epic>/`, the linked US, the plan's « Vérification » section and the review reports `Tn-*.md` of that plan's `revues/` folder.
- A merge request already exists for this branch (`gh pr view` or `glab mr view`): give its address and offer to send it the new commits through § 4, points 1 and 2, without creating another one.

#### 3. Write

- **Template**, when writing: the repository's own if it exists (Git conventions § 6), otherwise `pulse-aidd modele pr/pull-request.md`. Fill in each section from the change, then remove the template's comments.
- **Title**: short and telling, 72 characters at most, in French.
- A task without a review report: state it in « Relecture et sécurité » and suggest typing `/pulse:review` before opening the merge request.
- Show title, base and description, then ask (AskUserQuestion): « Ouvrir la proposition en brouillon (Recommandé) » / « Modifier le texte » / « Annuler ».

#### 4. Send and create

1. Secrets check of the commits to send: `pulse-aidd secrets historique --depuis origin/<base>` (no value displayed); a ⛔ stops the push and goes through `/pulse:secrets fuite`; a ❌ (unreadable history, for example `origin/<base>` missing) also stops the push: explain it and suggest typing `/pulse:get-help`.
2. Announce: « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met votre travail sur le dépôt distant. » Then `git push -u origin <branche>`. Push refused: Git conventions § 4.
3. Create the merge request **as a draft**:
   - GitHub: `gh pr create --draft --base <base> --head <branche> --title "<titre>" --body "<description>"`;
   - GitLab: `glab mr create --draft --target-branch <base> --source-branch <branche> --title "<titre>" --description "<description>"`.
4. **Tool missing or not connected**: go through the repository's website. Give the link to open (GitHub: `https://github.com/<compte>/<dépôt>/compare/<base>...<branche>?expand=1`; GitLab: `<adresse du dépôt>/-/merge_requests/new?merge_request[source_branch]=<branche>`), the title and description to paste, and how to tick « brouillon » (Draft).

#### 5. Explain what comes next

- Give the merge request's address and explain what a **draft** (« brouillon ») is: mark it « prête » (Ready for review) when you want it reviewed.
- If a **preview address** from the host appears in the merge request: test the « Étapes pour tester » on it, without touching the live site.
- To accept it: « Merge » button on the repository's website. Then, in Claude Code: `git switch <principale>` then `git pull`; to publish and check the version online: `/pulse:deploy`.
- More commits: `/pulse:commit push` updates the merge request.

### End

End with the end-of-command block. Files: « aucun » (only Git and the remote repository). Next step, depending on the case: `/pulse:spirc <US-XXX>` (after A); test the preview then accept the merge request on the repository's website (after B).

## Examples

- `/pulse:pr branche US-003`: a proposed branch name (`feat/us-003-…`), then work there without touching the live site.
- `/pulse:pr` when the work is ready: title and description shown; after approval, the push, then the draft merge request and its address.

## Command references

!`pulse-aidd contexte pr`
