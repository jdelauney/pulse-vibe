# Loop per task, led by a task lead (`/pulse:spirc`)

Used when `pulse-aidd realisation debut` answered `boucle: chef`. One `pulse:task-lead` per task carries it from its tests to its staged, reviewed state, in its own context; you keep the commits, the questions and the end of the US. It loads the loop, the delegation and the examination itself: leave `boucle.md`, `deleguer.md`, `examen.md` and `tests-dabord.md` to it.

Every task in scope already `[x]`: go to "Final security audit". A task « Mettre en ligne… » waits until after the grouped test, with the user's agreement.

## For each task, in plan order

1. **Launch** `pulse:task-lead` (Agent tool, `run_in_background: false`), a new one for every task, with only: the US and the task, the path of the plan, tests first or not, the working folder if the session has not entered it, the user's answer if the task resumes, and the `A-RETENIR` lines the coming task needs. It runs `tache commencer` itself. Started in the background anyway: wait for its report before anything else.
2. **Read its report** and act on `RESULTAT`:

| Result | Do |
|---|---|
| `pret` | commit (step 3) |
| `decision` | "Pending questions" (`pulse-aidd reference spirc/questions.md`), with its `DECISION` and `FICHIERS` lines; continue with a task that waits for nothing. Once answered, a new task lead resumes the task |
| `aide` | "Pending questions", as for a Critique finding |
| `bloque` | settle the cause given in `A-SIGNALER` (a missing commit: run it), then launch again, once |
| `indisponible` | say in one sentence that you lead the tasks yourself, load `pulse-aidd reference spirc/boucle.md deleguer.md` and follow them for the rest of the US |

   Report missing or in another form: read `pulse-aidd revue <Tn>` and `git status --short`, then launch a new task lead, **once**; after that, finish this task yourself with `spirc/boucle.md`.
3. **Commit** what it staged, with its lines: `git commit -m "<COMMIT>" -m "<POURQUOI>" -m "Réf. : US-003"`. Never `--no-verify`, never `git add -A`. A refused commit is settled before the next task starts.
4. **Announce** in one line: « `T3 ✅ terminée · US-XXX : 3/6` », plus its `CHOIX` or `A-SIGNALER` when the user should know. Keep `A-RETENIR` for the next launch and for the memory question of the grouped test. An out-of-scope idea goes to « En attente » of `docs/prd.md`.

**Group**: the commit of a task and the launch of the next task lead leave in **one** message, commit first, the announcement as its text; a lead that finds files still staged stops by itself. After the last commit: `pulse-aidd tests-figes liberer`, then "Final security audit", loading `deleguer.md` with it: you delegate its fixes yourself.

**Resume** (after `/clear`, an automatic summary or the usage limit): the plan, `pulse-aidd revue <Tn>` and `pulse-aidd realisation` are authoritative. A `[~]` task gets a new task lead, which resumes where it stood; a task `[x]` whose files are still staged only needs its commit.
