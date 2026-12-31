# Commit a task (`/pulse:spirc`, [C])

In one message: write the report (last task: `README.md` too, then its proof), then **one** Bash command; `&&` stops before the commit when a check fails, so nothing needs reading in between:

```bash
pulse-aidd tache terminer US-003 T1 --message "feat(T1): calcule le total d'une liste" --remarque "tests d'abord" && git commit -m "feat(T1): calcule le total d'une liste" -m "<pourquoi>" -m "Réf. : US-003" && pulse-aidd tache commencer US-003 T2
```

Last task: without `tache commencer`; `pulse-aidd tests-figes liberer` in its place. Step by step: `tache commencer` waits for « Continuer ».

`tache terminer` checks the review and the user's test, the deviations from the plan, `.env`, the last task's README and the proof; then ticks the plan, writes the journal line, stages the subject's files and checks keys and project rules. It never commits.

**`pret: non`**: nothing was written. Handle every `a-faire` line, then rerun the same command:

| Line | Do |
|---|---|
| `relecture : reprendre à …` | the step it names in [R]; `test` outside autonomous mode: the user's test |
| `relecture de contrôle` absente | § 4 of `pulse-aidd reference examen.md`, then its section in the report |
| hors du plan, `n'a pas changé` | justified: `--avec <fichiers>` and `--ecart "<raison>"`. A leftover: `--laisser <fichiers>`, asked at the end with `pulse-aidd menage`. Without a reason: tell the user before committing (autonomous mode: "Pending questions") |
| `preuve: …` | the rerun it gives, once (Bash tool: `timeout` 600000, or in the background if it says so); ❌: back to [R] step 3 |
| README | `pulse-aidd reference readme-projet.md` § 5, then rerun the proof; already accurate: `--readme-ok` |
| keys, rules | remove the key and put it in the local environment file; formatting: fix this commit's files, 3 attempts at most, then stop and explain |

Add `--construction` when « Construire » exists and the task touches a page, a route or the configuration.

**The message**: `<type>(<Tâche>): <description>`, in French, imperative, lowercase, no final period, 72 characters at most, saying what the user gains; the body only for the why. Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `perf`, `ci`, `chore`. Other project conventions (`aidd_docs/memory/technical.md`, `CONTRIBUTING.md`) come first. Never `--no-verify`, never `git add -A`.

`laisses-hors-du-commit`: name these files in one line. `deja-prepares-hors-sujet`: staged by the user, tell them. Memory files accepted for this commit: `--avec`.

**Send**: "2. Send after each committed task" of `envoi.md`, if a remote repository exists; never in autonomous mode before the grouped test. New branch, merge request, refused push: `pulse-aidd reference git.md`.
