# Implementation rules: discovery mode, pace and record

## Discovery mode and pace

- **Discovery mode**: applies when the profile's level is « Jamais programmé », to the working choices: behind the scenes or in front of the user, pace, tests, separate folder, sending. `/pulse:spirc` asks them in its starting round, recommended answers first. `/pulse:implement` takes each recommended answer without asking, except sending, which takes « Directement sur la version principale » ("Sending the work", § 1). Announce the choices actually made in one sentence (« J'ai pris les réglages conseillés : je code en coulisse · <tests selon la pile> · envoi : <mode retenu>. Dites-le si vous préférez autre chose. »). Options the user typed (`-a`, `-w`, `-t`…) still apply. Need questions, validations and the manual test stay the same.
- **Pace** (profile, « Rythme »): « à choisir » (asked at each implementation; `/pulse:spirc` run with an option takes « complet » without asking), « complet », or « rapide » (set by `/pulse:nouveau` or `-f` of `/pulse:spirc`: fewer tests, one US test sheet at the end, "Automated tests", § 2 bis). It changes on simple request.

## Keep a record

- **Review report** (`aidd_docs/tasks/<epic>/revues/…`): the verdict, the mode (`Mode`), what was done with each finding, and the **result of the user's test** (date, result, remark).
- **Plan journal**: one line per event, with the date. The « Remarque » column is **mandatory** when:
  - the plan is validated (`/pulse:plan`, or ✋ 2 of `/pulse:spirc`) or modified (`/pulse:refine`): task « — », remark « plan validé » or « plan modifié : … »;
  - a task is committed without a review report (« enregistrée sans relecture, à la demande de la personne »);
  - the task was done in autonomous mode;
  - the user's test is postponed (autonomous mode), or failed but accepted;
  - a Critique, Haute or Moyenne finding stays unfixed, with the user's agreement;
  - a fix (`/pulse:fix`, `/pulse:auto-fix`) touches a task of the plan: task concerned, « correction : <problème> » (« démenti : … » if it was `[x]`);
  - a task is undone (`/pulse:annuler`).
- **Commit**: the task number in the message (`feat(T3): …`, `fix(T3): …`) links the Git history to the plan.
