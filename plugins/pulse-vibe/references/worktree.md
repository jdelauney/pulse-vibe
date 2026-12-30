# Work in a worktree, and in parallel

`<session>`: the identifier of this session, given by the command.

Explain in two sentences, the first time: « Un worktree est un dossier à part du projet, sur sa propre version parallèle (une branche Git). Deux sessions peuvent ainsi avancer en même temps, chacune sur sa user story, sans se gêner ; on rassemble ensuite le travail dans la version principale. »

## 1. Is a worktree needed?

- **Already in a worktree** (`git rev-parse --git-dir` different from `git rev-parse --git-common-dir`): continue there.
- **Option `-w`**: yes.
- **Otherwise**, look for signs of another session working on this folder:
  1. `pulse-aidd sessions <session>`: the `autres=N` line (N > 0: another Claude Code session is open on this folder);
  2. a `[~]` task in the plan of **another US** than the one requested;
  3. uncommitted changes (`git status`) unrelated to the requested task;
  4. a worktree already exists for this US (`git worktree list` shows `.claude/worktrees/us-xxx-<nom>`): offer to return to it, « Reprendre dans le dossier à part (Recommandé) » / « Travailler dans le dossier principal ».
- **At least one sign**: offer the worktree (AskUserQuestion): « Travailler dans un dossier à part (Recommandé) » / « Continuer dans le dossier principal », citing the sign found in one line. **No sign**: work directly in the main folder.

Create, enter, bring together: `pulse-aidd reference worktree-dossier.md`.

## 4. Suggest a US to run in parallel

Once per command, after the choice of mode and worktree, as simple information:

1. Read the « En parallèle avec » line of the current US's plan.
2. Keep the cited US whose plan still has `[ ]` tasks, no `[~]` task, and no worktree in progress (`git worktree list`: no `.claude/worktrees/us-xxx-…` for them).
3. If any remain, state it in two lines, taking the first in journey order:
   « 💡 US-004 – <titre> peut avancer en même temps que celle-ci, sans toucher aux mêmes fichiers. Si vous le souhaitez, ouvrez une deuxième session Claude Code dans ce projet et lancez-y `/pulse:spirc US-004` : Pulse lui proposera son propre dossier à part. »
4. Otherwise, move straight on.

The user launches the second session themselves: never launch a session or a subagent in their place. Except in a series (`spirc/serie.md`), with their approval.
