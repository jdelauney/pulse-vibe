# /pulse:spirc – Grouped test and end of the plan

In autonomous mode, "Grouped test" then "End"; otherwise "End".

## Grouped test (autonomous mode)

Tasks still paused are outside the test; the task « Mettre en ligne… » comes after it.

At fast pace, first write `aidd_docs/tasks/in-progress.md` (« Pour reprendre : `/pulse:spirc <US-XXX>` »), then run `pulse-aidd reference spirc/examen-us.md` and apply it; on a resume, `pulse-aidd revue <US-XXX>` tells where to resume. The steps below then read the US report instead of the task reports.

**At full pace**: first the final security audit (§ "Final security audit" of `/pulse:spirc`), then « Tester de bout en bout » ("End-to-end tests" of `pulse-aidd reference filet.md`, if not yet loaded), if the project has these tests; a failure is a Critique finding, fixed as in step 5.

Then group the reads in one message (`pulse-aidd modele smoke-test.md`, `pulse-aidd reference tests/test-manuel.md`, `pulse-aidd menage`, `pulse-aidd bilan <US-XXX>`, `docs/lexique.md`; not in the conversation: `pulse-aidd reference examen.md`), and all the writes in one message with the application's launch.

1. **The choices made by Pulse** first (plan section), if any: each in one line, with a question (AskUserQuestion, 4 per round) « Garder ce choix (Recommandé) » / « Changer ce choix ». Choice changed: note the new decision on its line, then fix the task as in step 5. In the same round, ask the « Fichiers restés sans raison » question of the **commit** step (§ 5), from `menage`.
2. Present, task by task, the **implementation report** (common rules § 4) and, in plain language, the findings fixed and those set aside.
3. Write **a complete test sheet for the US**, `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<nom>.md` ("3 bis" of `examen.md`, "Grouped test"), launch the application in the background, then `pulse-aidd realisation etape <US-XXX> test-groupe` and give the link to the sheet, its duration and its first step.
4. Ask (AskUserQuestion): « Les tests sont-ils concluants ? » → « Oui, tout fonctionne » / « Non, sur certaines tâches » (then which ones and what goes wrong).
5. For each failed task: Critique finding, fixed as in step 3 of [R] (implementer, control review), then commit `fix(<Tâche>): …`; have only these tasks tested again. Two cycles at most.
6. Update « Test par la personne » in each report and add a line to the plan journal (« test groupé concluant » or « test groupé : <problème> corrigé »), committed with `docs: résultat du test groupé de US-XXX`.
7. Send the work per the plan's « Envoi » line ("Sending the work", § 2).
8. Propose in **a single question** the memory additions spotted during the tasks ("Memory" of the loop).

## End

Full pace outside autonomous mode, US done: the final security audit (§ "Final security audit" of `/pulse:spirc`), then « Tester de bout en bout » (as above). The burglar sheet's tests are presented next, like a test by the user.

Present the computed recap: the output of `pulse-aidd bilan <US-XXX>` as is, then one sentence on what it shows (an « absent » item, a ⚠️ or ❓ criterion, an open finding).

Run `pulse-aidd bilan --repetes`: each family of findings that came back two or more times becomes a line proposed for the memory (« Pièges et leçons » or « Conventions propres au projet »), shown before writing (`pulse-aidd reference memoire.md`).

Add, if any: `/pulse:perf code <fichiers>` for each task with a « Performance » line, the memory additions, the ideas noted « En attente » in the PRD, the tasks still `[~]` and why, the questions still open, the work still set aside (`pulse-aidd attente liste`).

**The README image**: finished US that changed a screen, `README.md` without an image, and first time in this plan: offer to add one per `pulse-aidd reference readme-images.md`, while the application is still open; if the user accepts, commit it (`docs: image de l'application`).

**Cleanup**, in the working folder: `pulse-aidd realisation fin` (removes the marker), then `pulse-aidd menage --appliquer`. It deletes only Pulse's working files (captures included, once the US is sent); say so in one line with the figures from `efface` (« J'ai retiré 12 fichiers de travail de Pulse (4 Mo). Votre application n'a pas changé. »); at 0, say nothing about it.

**Bring together**: in a worktree, apply "3. Finish: bring the work together" of `pulse-aidd reference worktree-dossier.md`. Otherwise, plan finished: « Envoi : version parallèle », "3. End of the plan, in PR mode" of "Sending the work"; another work branch than the main one, suggest `/pulse:pr`.

Then the end-of-command block. Next step: `/pulse:deploy` if the first version (all the Indispensable US) is finished and not yet live (push and deploy only with the user's agreement), otherwise `/pulse:spirc <US-XXX>` to continue, or, this plan finished, `/pulse:spirc <US-XXX suivante du parcours>` (it will go through the spec and the plan) or `/pulse:security` for a full audit of the whole project. Plan finished: write the next step as two lines to type, `/clear` then the command (« Pulse reprend où vous en étiez, et une conversation neuve consomme bien moins qu'une longue »).
