# Sending the work

## 1. Choose how to send a plan's work

**When**: at the start of `/pulse:implement` or `/pulse:spirc` (in the same round as their other questions), or at the first commit of a plan task, if **a remote repository exists** (`git remote -v`) and the « Envoi » line of the plan's overview is « à choisir » or absent. Without a remote repository: everything stays local, skip the question.

Ask (AskUserQuestion) « Comment envoyer le travail de US-XXX sur le dépôt distant ? »:
- « Une version parallèle pour l'US, publiée quand vous l'acceptez sur le site du dépôt (Recommandé) »: commits go to `feat/us-xxx-<nom>`, each one is sent and updates a draft merge request (PR); the main version, and the live site, change only at the user's merge. → line « **Envoi** : version parallèle (branche `feat/us-xxx-<nom>`) »;
- « Directement sur la version principale »: each committed task is sent to `<principale>`; if automatic deployment is in place, **each task goes live**. → « **Envoi** : branche principale »;
- « Ne rien envoyer pour l'instant »: everything stays local. → « **Envoi** : local ».

In discovery mode (Implementation rules), sending takes « Directement sur la version principale », without a question, announced in one sentence; only the starting round of `/pulse:spirc` asks, with this answer recommended. Each task then leaves after the user's test (in autonomous mode, after the grouped test). Every send still goes through Claude Code's permission request.

Write the line in the plan's overview (it is part of the next commit). **PR mode** means « **Envoi** : version parallèle » (« **Envoi** : PR » in an older plan). To change mode later: `/pulse:refine US-XXX "changer l'envoi"`.

**Prepare the branch (PR mode)**, before coding the first task:
- in a worktree: nothing to do;
- otherwise, if the current branch is not `feat/us-xxx-<nom>`: apply step **pr** section A (`pulse-aidd etape pr --sans-communes`) with this US (if the branch already exists: return to it).
- Each time the plan resumes (`/pulse:implement`, `/pulse:spirc`): check that this branch is the current one; if not, once all changes are committed, return to it (`git switch feat/us-xxx-<nom>`).

## 2. Send after each committed task

Right after a task's commit, according to the « Envoi » line of its plan (the `push` argument of `/pulse:commit` always sends):

- **« version parallèle »**: `git push -u origin feat/us-xxx-<nom>`. If this branch has no merge request yet (`gh pr view`, `glab mr view`): apply step **pr** section B (`pulse-aidd etape pr --sans-communes`) to open it as a draft. Otherwise, say in one line that the request is up to date, with its address.
- **« branche principale »**: `git push`. The first time, remind the user that, if automatic deployment is in place, the task is now live.
- **« local »**: everything stays local.
- **After sending, move straight on.** Tracking the go-live at the host (state, log, address) belongs to `/pulse:deploy` and `/pulse:status`. At fast pace, sending comes down to one line: « Envoyé. »
- Send refused (the remote repository has newer changes): Git conventions § 4 (absent from the conversation: `pulse-aidd reference git.md`).

## 3. End of the plan, in PR mode

When the plan's last task is committed and sent:
1. Offer to mark the request « prête » (`gh pr ready`, `glab mr update --ready`, or the button on the site), after a last look at the preview address if the host provides one.
2. Remind the user that **they do the merge**, on the repository's site (« Merge » button): Pulse never merges a request.
3. After the merge: `git switch <principale>`, `git pull`, then delete the local branch (`git branch -d feat/us-xxx-<nom>`; never `-D`). `/pulse:status` mentions it if the branch lingers; to publish and check the live version: `/pulse:deploy`.
