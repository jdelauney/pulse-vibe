# A series of US: prepare first, build next

Used by `/pulse:spirc` when it receives several US or `version` (all the Indispensable US still to do). Explain in two sentences, the first time: « On prépare d'abord toutes ces user stories ensemble : leurs specs et leurs plans, que vous validez. Ensuite je les réalise à la suite, sans vous déranger, et vous revenez pour les questions mises de côté et les tests. »

## 1. Compose the series

- **The US**: those requested (`version`: the Indispensable US of `docs/user-stories.md`), in **journey order** (« Ordre de réalisation » of the US index). Remove those whose plan is finished, and say so in one line.
- **Where each one stands**: to specify, draft spec, to plan, plan to validate, ready (validated plan), in progress.
- Announce the series in a short table (US, title, what remains), then write `aidd_docs/tasks/in-progress.md` (common rule 16): « Commande » `/pulse:spirc <les US de la série>`, and a « Série » section giving the state of each US (« à préparer », « prête », « en cours », « en attente : <la question exacte> », « terminée »). Update it at each change of state; it is the memory of the series, to reread instead of the conversation.

## 2. The starting round, only once

The starting round of `/pulse:spirc` holds for **the whole series** (pace, options, tests, sending). A series is always built **in autonomous mode** (`-a`): say so when announcing the choices.

- **Sending**: « Directement sur la version principale (Recommandé) » / « Ne rien envoyer pour l'instant ». The US of a series often build on each other: one parallel version per US would separate them. `/pulse:pr` later allows a proposal to review on the repository's site. Write the answer in the « Envoi » line of each plan.
- **Permissions**: run `pulse-aidd reference autorisations.md` and apply it, even if no permission seems missing: the series runs without the user.
- **Separate folder**: the series is implemented in the current folder (the main folder, or the separate folder the session is already in), except for two US run at the same time (§ 4 bis).

## 3. Prepare, with the user

For each US to prepare, in order: [S] (spec, then mockups if the user wants them), then [P] (plan, check, validation). **A US's spec and plan are validated in the same turn**:

1. Spec: its whole process (proposed additions, questions, `TBD:` settled, `pulse-aidd verifier-spec` without an « à corriger » finding), except the validation question; it stays a draft.
2. Plan: written from this spec, checked by `pulse-aidd verifier-plan <US-XXX> --spec-a-valider`.
3. A single AskUserQuestion call, two questions: « Validez-vous la spec ? » (« Valider (la spec ne bougera plus) » / « Corriger un scénario ou un point ») and « Validez-vous le plan ? » (« Valider le plan (Recommandé) » / « Changer quelque chose »), each preceded by its usual summary.
4. Both validated: write `Statut : verrouillée le <date du jour>` in the spec, then the plan's validation (**plan** step), and `pulse-aidd verifier-plan <US-XXX>`. Spec to correct: correct it, adjust the plan, then ask both questions again. Only the plan to change: correct it, then ask only the plan question again.

A spec that keeps `TBD:` items or an « à corriger » finding follows the process of a single US (its own validation). Commit each validated spec and plan (`docs: spec et plan de US-XXX`). Between two US, ask nothing else.

A US whose spec stays a draft (the user wants to think): note it « en attente : <question> » and move on to the next one; the US that depend on it wait too.

At the end of the preparation, announce: « Tout est prêt : <n> user stories, <m> tâches. Je les réalise maintenant, à la suite. Laissez cette fenêtre ouverte. », followed by the sentence of "Autonomous mode" of `/pulse:spirc` (« Vous pouvez faire autre chose… »). If the status line is not set up yet, suggest `/pulse:status ligne` in one line, to follow progress at the bottom of the screen.

## 4. Build, without the user

For each ready US, in order: the loop per task in autonomous mode, with its marker (`pulse-aidd realisation debut <US-XXX> … --autonome --serie` at each new US, then `pulse-aidd realisation questions <n>` with the open questions of the whole series); then, at fast pace, the examination of the whole US (`pulse-aidd reference spirc/examen-us.md`), without the security audit. The grouped test and the sending of each US wait for the user's return (§ 5).

- **A decision belongs to the user** on a task (persistent Critique finding included): it waits in the plan ("Pending questions") and the US's other tasks continue. When no task of the US can move forward any more, note the US in the « Série » section (« US-002 : en attente : <n> questions dans le plan »), then **move on to the next US that does not depend on it** (« Dépend de » of the US index, « S'appuie sur » of the plans, « Dépend de » of the tasks). The stop for questions happens in § 5, for the whole series.
- **Between two US**, and at any resume: reread `in-progress.md`, `pulse-aidd realisation` and the US's documents (spec, plan and `pulse-aidd revue`, `docs/technical.md`) instead of the conversation.
- **Stop** before any task « Mettre en ligne… »: it is done on return, with the user's agreement.

**Security audit, only once**: when no US can move forward on its own any more, before § 5, the final security audit of the whole series (`pulse-aidd reference audit-fin.md`), on everything the series built, with, at full pace, the simplicity review of each US and the experience review of each US that changed a screen; its burglar tests join the sheet of the last US tested, and the gestures to check of each US join its own sheet.

## 4 bis. Two US at the same time

Two ready US of the series can be built at the same time when their two plans cite each other in « En parallèle avec » (independent: no dependency, file or data in common). **Two at a time at most.**

1. **Offer it once**, at the end of the preparation (AskUserQuestion): « Faire avancer US-002 et US-004 en même temps, chacune dans un dossier à part (Recommandé) » / « L'une après l'autre ». State the cost in one sentence: each separate folder installs the project's tools (disk space, a few minutes).
2. **Prepare** each separate folder per `pulse-aidd reference worktree-dossier.md`, "2. Create the worktree or return to it", steps 1 to 6, **without entering it**: the session stays in the main folder.
3. **Build in parallel**: at each step of the loop per task, one Agent call per US in the same message. Each delegation message starts with « Dossier de travail : `<chemin absolu du dossier à part>` ». Each US's checks, `git status`, `git diff` and commits run in its folder (`cd <dossier> && …`), and its plan is updated there. A US that stops (decision, blocker) lets the other continue.
4. **Bring together as soon as the build ends** for each US (US examination included at fast pace): "Merge", steps 3 to 6 of `worktree-dossier.md`. The US that depend on it are then built in the main folder. The sending still waits for the user's tests (§ 5). Conflict: `git merge --abort`, keep the separate folder and note the US « en attente : rassembler »; on return, explain it simply and suggest `/pulse:pr` or `/pulse:get-help`, never overwriting the work of either US.

## 5. When the user returns

1. **The status**, one line per US: « `US-001 ✅ prête à tester · US-002 ⏸ une question · US-003 ✅ prête à tester` ».
2. **The pending questions** of all the plans of the series, in a single round (AskUserQuestion, 4 at most; beyond that, several rounds), handled as in steps 4 and 5 of "Pending questions". With the answers: resume building the unblocked US (§ 4), then come back here.
3. **The grouped test, US by US**, in order: "Grouped test" of `pulse-aidd reference spirc/fin.md` for each one (one sheet per US), fixes included.
4. **The sending**, per the « Envoi » line of the plans, once the tests are conclusive; then the memory additions, in a single question for the whole series.
5. **The recap**: that of "End" of `fin.md`, one line per task, grouped by US; the US still waiting and why. Delete `in-progress.md` (`pulse-aidd travail-fini`) only when the whole series is finished.

Next step: `/pulse:deploy` if the first version is finished and not yet live, otherwise `/pulse:spirc <les US restées en attente>`.
