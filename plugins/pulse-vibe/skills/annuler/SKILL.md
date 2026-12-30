---
description: Revenir en arrière sans rien perdre - abandonner les changements en cours, annuler une tâche enregistrée, revenir à une version précédente, ou récupérer ce qui a été annulé ; aperçu et accord avant toute opération
argument-hint: "[T3 | US-003] (facultatif : la tâche ou l'US à annuler)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte annuler) Bash(pulse-aidd annuler *) Bash(pulse-aidd etape pr --sans-communes) Bash(pulse-aidd reference *) Bash(pulse-aidd sessions *) Read Glob Grep Bash(git status *) Bash(git log *) Bash(git show *) Bash(git diff *) Bash(git revert --abort) Bash(git merge --abort) Bash(git remote -v) Bash(git remote get-url *) Bash(git symbolic-ref *) Edit(aidd_docs/tasks/**)
---

# /pulse:annuler – Go back

## Goal

Go back **without losing anything**: each undo can itself be undone. Say: « Annuler ne gomme rien : j'ajoute une nouvelle version qui défait l'ancienne, ou je mets vos changements de côté. Vous pourrez toujours récupérer ce que nous annulons. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte annuler` and read its whole output, saved file included) throughout the command.

## Context

Arguments: `$ARGUMENTS` — a task (`T3`) or a US (`US-003`: all its committed tasks), optional.

### Prerequisites

- `depot: non` or `commits: 0` in the state (no Git repository, or no commit): suggest `/pulse:init`.
- A Git operation is in progress (`operation:` other than `aucune`): handle it before any other step, by the first case that applies:
  - `autres-sessions` > 0: this operation may belong to the other session; say so and let the user finish it in the other session.
  - `suite d'annulations` or `suite de reports` (several versions undone or copied at once, outside Pulse): the user finishes or abandons it themselves. Explain that the command waits for its end and that nothing changed; suggest typing `/pulse:get-help` if in doubt.
  - Interrupted merge or revert: explain it and offer to abort it (`git revert --abort` or `git merge --abort`).

## Process

### 1. Read the state

`pulse-aidd annuler etat --session ${CLAUDE_SESSION_ID}`: repository state, last 15 versions with their tasks, stashes, backups, other sessions (`autres-sessions` > 0: another Claude Code session works on this folder).

### 2. Choose the case

- Argument `T3` or `US-003`: case « Annuler une tâche enregistrée ».
- Otherwise, ask (AskUserQuestion, question « Que voulez-vous annuler ? »), the recommendation fitting the state first:
  - « Abandonner les changements en cours » (only if there are any; recommended in that case);
  - « Annuler une tâche enregistrée »;
  - « Revenir à une version précédente »;
  - « Récupérer quelque chose que j'ai annulé » (only if a `pulse-annuler` stash, a `revert` commit or a `sauvegarde/` branch exists).

### 3. Specify and show the preview

**Changes in progress**: list the changed files (`changement` lines), one per line, with what each represents (« la page d'accueil », « le plan de US-003 »). Ask: « Tout abandonner » / « Seulement certains fichiers » (then which ones). **Another session is working on this folder**: some of these changes may be its own: say so, offer only « Seulement certains fichiers », and stash only the files the user names.

**A task, a US or a version**: `pulse-aidd annuler apercu <T3 | US-003 | version <commit>>` gives the commits to undo, their files, the later tasks touching the same files (they might stop working: offer to undo them too or to stop), what is already sent and the plan's manual actions. Present it in plain language (title, goal, files; for a version: « hier 17 h – T4 : permet de cocher une tâche terminée »). A US is undone in one preview, one approval, one commit. Without an argument for a task, propose the last committed task (`version` lines), or another from the list.

In all cases, add:
- **Already sent or live?** (`envoyes`, `en-ligne`) Say so.
- **What undoing does not undo**, when applicable: a schema applied in the data provider's console, data entered on the live site, variables entered at the host, an account created on a service (`action-manuelle` lines). Name them and say how to undo them by hand.

### 4. Get approval

Ask (AskUserQuestion): « Annuler » / « Ne rien faire ». Any other answer, even ambiguous, means « Ne rien faire »: say so and stop.

### 5. Operate

**Changes in progress**: `pulse-aidd annuler mettre-de-cote --resume "<quelques mots>"` (with `-- <fichiers>` for part of the changes, and always when another session is working on this folder). Line `tache-en-cours: <Tn>`: the command already set this `[~]` task back to `[ ]` in its plan; leave the plan as is.

**Task, US or version**:
- Changes in progress (`etat: changements-en-cours`): first offer to stash them; without approval, stop.
- Then, with `autres-sessions` > 0: ask the user to pause the other session.
- Then run `pulse-aidd annuler defaire <T3 | US-003 | version <commit>>`.

Depending on the answer: `etat: operation-en-cours` (here or for Recover): nothing changed; follow the Prerequisites according to the `operation` line. `etat: fait`: the undo commit is made and the plans are updated (a version also keeps a `sauvegarde/` branch). `etat: echec`: everything is back to the previous state. With `conflit: oui`: explain simply (« une tâche plus récente a modifié les mêmes lignes »). Without a conflict (a check refused the commit): explain the `raison`. In both cases, suggest typing `/pulse:get-help`.

**Recover**: for an undo commit, first show `pulse-aidd annuler apercu annulation <commit>` and get approval (step 4). Run `pulse-aidd annuler recuperer <entrée | commit>`:
- `etat: arbre-occupe`: changes in progress or a file in the same place prevent the recovery, nothing changed; explain, list the `fichier` lines, and offer to finish or commit first.
- `etat: echec`: everything is back as before, the entry stays in place.
- `etat: conflit-non-nettoye`: explain simply, suggest typing `/pulse:get-help` and undo nothing more.
- Stash recovered (`a-supprimer`): once the user has checked the result, offer to delete this stash (`git stash drop <entrée>`).

`sauvegarde/` branch: explain it; to start again from it (delicate operation), suggest typing `/pulse:get-help`.

### 6. Send

For a task or a version: apply "2. Send after each committed task" of `pulse-aidd reference envoi.md`, per the « Envoi » line of the plan concerned. Site live with automatic deployment: remind the user that this push puts the site back in the chosen state. Always a simple push: **never `--force`**.

### 7. Summary

In three lines: what was undone, the commit ID (or the name of the stash, of the backup branch), and how to recover it: « relancez `/pulse:annuler` et choisissez *Récupérer* ».

End with the end-of-command block. Next step: `/pulse:status`, or `/pulse:implement <US-XXX> <Tâche>` to redo an undone task differently.

## Examples

- `/pulse:annuler T3`: task T3 shown (goal, files); after approval, a new version undoes it, and it can be recovered.
- `/pulse:annuler` without argument: the question « Que voulez-vous annuler ? »; changes in progress can be stashed, without losing anything.
- `/pulse:annuler` then « Récupérer quelque chose que j'ai annulé »: what had been stashed comes back.

## Command references

!`pulse-aidd contexte annuler`
