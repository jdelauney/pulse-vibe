# Analyze a free-form request (`/pulse:spirc`)

1. **Explore**: delegate the request to `pulse:explorer`; ask the user only the questions the agent cannot resolve.
2. **Place the request**:
   - **fix** of a behavior planned by a US: the task goes into the plan of **that** US (if it is not the designated US, say so and continue with its plan);
   - **clarification** of an already planned US (a missing criterion): its spec is locked and stays as is; the clarification becomes a **new US** that complements the old one (next case);
   - **new behavior** planned in the PRD: create a **new US** (next number; before writing it, run `pulse-aidd reference us/regles-us.md` and `pulse-aidd modele us.md`) in the fitting epic (ask for it: AskUserQuestion, the closest epic with « (Recommandé) », « Un nouveau groupe »), write its file in `aidd_docs/tasks/<epic>/` and add it to the US index `docs/user-stories.md`. It gets its own spec and its own plan: go to [S] with this US;
   - **new behavior outside the PRD**: ask (AskUserQuestion): « La noter « En attente » dans le PRD (Recommandé) » / « L'ajouter au périmètre maintenant ». In the first case, write it in `docs/prd.md` and stop.
3. **Clarify what changes what will be built**, and only that: ask the boundary questions in one round (AskUserQuestion, 4 questions at most), two rounds at most.
4. **Write the contract** as a new task at the end of the `## Tâches` section of the plan of the US concerned (before the task « Mettre en ligne la première version », if the plan has one), numbered after the highest `Tn` of all the plans in `aidd_docs/tasks/`, in the plan's format: goal as seen by the end user, files, **verifiable** acceptance criteria, and, if a limit of the task may cause confusion, a « Hors périmètre » line. If it touches more than 3 files or covers more than 3 criteria, split it into several tasks.
5. The scope becomes this task, or these tasks. Go to ✋ 2.
