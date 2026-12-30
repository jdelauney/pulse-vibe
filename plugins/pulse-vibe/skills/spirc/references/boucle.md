# Loop per task (`/pulse:spirc`)

Follow "Group each transition" (`deleguer.md`) at every step.

Every task in scope already `[x]`: read the plan's journal. Without an « audit de sécurité de fin » line, or with a « test reporté » and no « test groupé » line, the end is still due: go straight to "Final security audit", then "Grouped test and End", without redoing a task or asking again. Both done: say the US is finished.

A `[~]` task is resumed where it stood: run `pulse-aidd revue <Tn>` and follow its `reprendre` line: `examen` → [R] step 1 (at fast pace: rerun the task's checks, then [C]); `correction` → [R] step 3; `test` → [R] step 4; `commit` → [C]; `decision` → it is waiting for an answer: move on to the next task; `aide` → stop the loop, explain the blocker and suggest typing `/pulse:get-help`.

**Task « Mettre en ligne… »**: it waits for the user's agreement, even with `-a` (then, after the grouped test). Ask: « Mettre en ligne maintenant (Recommandé) » / « Plus tard ». If yes, apply the **deploy** step (`pulse-aidd etape deploy --sans-communes`).

## [T] Tests first (with `-t`)

Apply "Red: write the tests". A task whose `Tests` line is « aucun » goes straight to [I].

## [I] Implement

1. Mark the task `[~]` in the plan. Announce in 3 lines: « **T3 – Titre**. Ce qui va être fait : … »
2. Delegate to **`pulse:implementer`** per `deleguer.md` (the message, then the return). With `-d`, or when the agent is unavailable (in both cases, marker started with `--devant`): read the output of `pulse-aidd realisation etape <Tn> realisation`, stack pack sheet included, in full before writing the first file; run `pulse-aidd agent implementer` and apply, in this conversation, its "Absolute rules", its "Method" and that sheet (its "Stack pack"), announcing each step; stop as the agent would, as soon as a choice for the user appears.
3. « **Terminé** » (with `-d`: the code is written): with tests first, apply "Green: implement" (step 5) and "Sort the failures", until the ✅ Vert verdict or the stop after two cycles; then move on to the examination.

## [R] Review and verify (eXamine)

**Fast pace**: no [R] per task; after [I] and its checks (for a task with a mockup, the mockup check: `pulse-aidd reference fidelite-maquette.md#3`), go to [C]. The whole US is examined at the end ("Grouped test"), and the concept of the day is given there once.

1. **Examine**: at the first examination only, load `pulse-aidd reference examen.md filet.md` in the message of the transition "Implementer back". Apply § 2 of the reference "Examine a task" (`pulse:reviewer` and `pulse:verifier` in parallel).
2. **Write the report**: § 3 of the same reference (`pulse-aidd modele revue.md` when writing the report).
3. **Sort the findings**:
   - **need gap** (« écart de besoin »): present it simply and ask the user (in autonomous mode: "Pending questions"); if they change the contract, update the task in the plan (and the US file), then resume at [I];
   - **implementation defects** (reviewer's findings, verifier's ❌ criteria): treat them per the "Review rules"; rerun `pulse:implementer` with the list to fix and the quality families concerned (with `-d`, fix here: `pulse-aidd pile contexte implement`, then `pulse-aidd qualite <famille>` for each family of the findings), then the control review (§ 4 of `examen.md`);
   - **Two fix cycles at most.** If a Critique finding persists, leave the task `[~]`. Step by step: stop the loop, explain the blocker simply and suggest typing `/pulse:get-help`. In autonomous mode: "Pending questions", and the loop continues with the tasks that do not depend on it.
4. **The user's test** (always).
   - Autonomous mode: note « ⏳ reporté au test groupé » in « Test par la personne » of the report, keep its steps in the report, and go to the commit without stopping.
   - Otherwise: present the **implementation report** (common rules § 4, built from the verifier's table) and the 3 most important points of the review **in plain language**, then the task's test sheet ("3 bis. Write the user's test sheet"; `SMOKE-TEST-…`). Ask « Le test est-il concluant ? » → « Oui, tout fonctionne » / « Non, quelque chose ne va pas ». Note « ✅ concluant » or « ❌ non concluant : <ce qui ne va pas> » (the template's choices) in « Test par la personne »; after a new test, rewrite this section with the latest result. If no: collect what goes wrong, and treat it as a Critique finding (step 3).
5. **« 💡 La notion du jour »**: choose **one** programming concept present in the task's code, preferably absent from the lexicon (then add it there), show a 3 to 8 line excerpt and explain it simply.

## [C] Commit

First task: load `pulse-aidd etape commit --tache` with the calls of the transition "Examined", unless the prerequisites already loaded the commit step; it serves every task. Apply it, **except** its end-of-command block: the subject is the task; commit its files, with the memory files accepted for this commit; report the other files, left out, in one line. When § 2 of the commit step gives `commit`, go straight to committing.

In autonomous mode: commit locally, and **wait for the end of the grouped test before sending**; the journal remark is « mode autonome · test reporté ».

## Memory

Spot what deserves to be remembered during the task: a pitfall met, a convention that emerged, a business word clarified, a decision (with the 3 conditions for a decision file); only what is lasting. If there is something, run `pulse-aidd reference memoire.md`, then propose it **in a single question**, with the exact lines and their destinations (in autonomous mode: at the end of the grouped test): « Ajouter à la mémoire (Recommandé) » / « Garder la mémoire telle quelle ». If accepted: write, run `pulse-aidd memoire`, and include these files in the **next commit** (or in a `docs: mémoire …` commit if it was the last task).

## Between two tasks

Announce progress in one line: « `T3 ✅ terminée · US-XXX : 3/6` ».

✋ **After each task** (except `-a`): « Continuer avec T4 – <titre> ? » → « Continuer » / « Faire une pause ».

With `-a`: start the next task at once, in the same turn, until the grouped test. Only a decision that blocks all the remaining tasks and a blocker (`aide`) stop the loop earlier. A long conversation continues; the end block and `/clear` wait for the grouped test.

**Anti-secret guardrail triggered**: explain, fix (with a stack pack, after `pulse-aidd pile contexte implement`), then resume the current step.
**Long conversation** (outside autonomous mode): at the `conversation-longue` line, the question « Continuer avec T4 ? » becomes « Continuer dans une conversation neuve (Recommandé) » (« celle-ci est longue, chaque réponse la relit ») / « Continuer ici » / « Faire une pause ». New conversation chosen: end with the two lines to type, `/clear` then `/pulse:spirc <US-XXX>`, which resumes from the plan and the reports.
**Resume** (after `/clear`, an automatic summary or the usage limit): reread the state in the plan, `pulse-aidd revue <Tn>` and `pulse-aidd realisation`; these files are authoritative, the memory of the conversation may be incomplete.
