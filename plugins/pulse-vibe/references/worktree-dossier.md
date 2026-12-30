# Create, enter and bring together a separate folder

`<session>`: the identifier of this session, given by the command.

## 2. Create the worktree or return to it

One worktree per user story. Names: folder `.claude/worktrees/us-xxx-<nom>`, branch `feat/us-xxx-<nom>` (`US-XXX-<nom>` of the plan, in lowercase; Git conventions § 5).

1. **Prerequisites**: a Git repository with at least one commit. The plan, the spec and the US must be **committed to Git** (the worktree starts from the last commit). Otherwise, first offer to commit them (`docs: spec et plan de US-XXX`).
2. **Note the starting branch**: `git rev-parse --abbrev-ref HEAD`. It will receive the work at the end.
3. **`.gitignore`**: if `.claude/worktrees/` is missing, add it (with approval) and commit it.
4. **Existing worktree** (`git worktree list` shows `.claude/worktrees/us-xxx-<nom>`): return to it directly (step 7).
5. **Create**, from the last local commit:
   - branch absent: `git worktree add .claude/worktrees/us-xxx-<nom> -b feat/us-xxx-<nom>`;
   - branch already present: `git worktree add .claude/worktrees/us-xxx-<nom> feat/us-xxx-<nom>`.
6. **Prepare the folder** (it contains only the files tracked by Git).
   - Copy the main folder's local environment files (`.env`, `.env.local`, `.env.*` except `.env.example`): `pulse-aidd copier-env .claude/worktrees/us-xxx-<nom>`, run from the main folder. The guardrails refuse `cp` or `Copy-Item` on these files. A file reported « non copié »: follow the displayed instruction.
   - Run the « installer » command of « Commandes du projet » (`docs/technical.md`) in the worktree, if it exists.
7. **Enter**: `EnterWorktree` tool with `path` = the worktree folder, then `pulse-aidd sessions --ici <session>`. Announce in one line: « Je travaille dans le dossier à part `us-xxx-<nom>` (version parallèle `feat/us-xxx-<nom>`). »
8. If the `EnterWorktree` tool is missing: work in the worktree folder by prefixing each command with `cd .claude/worktrees/us-xxx-<nom> &&` and writing files under this path; tell the user.

**During the work**: everything happens in the worktree (code, plan, commits, launch of the app to test it). Port already taken by another session: use the port the tool offers, and say so.

## 3. Finish: bring the work together

When the US's plan is done, or when the user stops, read the plan's « Envoi » line, then ask (AskUserQuestion):
- **« Envoi : version parallèle »** (or « PR », in an older plan): « Marquer la proposition comme prête à accepter » (plan done: "3. End of the plan, in PR mode" of `pulse-aidd reference envoi.md`) / « Garder le dossier à part pour continuer plus tard ». « (Recommandé) » goes to the first when all the plan's tasks are done, otherwise to « Garder le dossier à part ». Once the request is marked ready, leave the separate folder (`ExitWorktree` tool, then `pulse-aidd sessions --ici <session>`). The user then does the merge, on the repository's site; the separate folder stays in place until then, after which `/pulse:status` offers to delete it.
- **Other « Envoi »** (main branch or local): « Rassembler dans `<branche de départ>` maintenant (Recommandé) » (only if all handled tasks are committed: **Merge** below) / « Proposer de rassembler sur le site du dépôt (`/pulse:pr`) » / « Garder le dossier à part pour continuer plus tard ».

**Merge**:
1. Check that all the worktree's changes are committed (`git status`). Otherwise, stop: review and commit first.
2. Leave: `ExitWorktree` tool, then `pulse-aidd sessions --ici <session>`.
3. In the main folder, check that the current branch is the starting branch (`git status`). Leave another session's changes intact; if they affect the same files, offer to wait until the other session commits its work.
4. Announce in one sentence: « Claude Code va vous demander l'accord pour fusionner : c'est ce qui rassemble le travail du dossier à part dans votre dossier principal. » Then `git merge --no-ff feat/us-xxx-<nom> -m "merge: US-XXX <titre>"`.
   - **Conflict**: `git merge --abort`, explain simply (« les deux sessions ont modifié les mêmes lignes ») and offer `/pulse:pr`, which leaves the merge to the repository's site, or `/pulse:get-help`. Preserve the other session's work: never resolve a conflict by overwriting it.
5. Clean up: `git worktree remove .claude/worktrees/us-xxx-<nom>` then `git branch -d feat/us-xxx-<nom>` (never `-D`, nor `--force`: if Git refuses, work remains to be merged: say so and stop).
6. Run `pulse-aidd guide`. Remind the user that the work stays local: `/pulse:deploy` sends it and checks it live.

**Merge request**: from the worktree, apply step **pr** (`pulse-aidd etape pr --sans-communes`, section B) with the branch `feat/us-xxx-<nom>`. Keep the worktree until the merge on the site; afterwards, `/pulse:status` offers to delete it.

**Keep**: `ExitWorktree`, then `pulse-aidd sessions --ici <session>`. To resume: `/pulse:spirc US-XXX` (or `/pulse:implement US-XXX <tâche>`) offers to return to the same worktree.
