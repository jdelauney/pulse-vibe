# Pending questions (`/pulse:spirc`, autonomous mode)

A decision for the user stops only its task, for example T4: question of need, priority, scope, security or cost, « Bloqué – décision nécessaire », need gap, manual action, or Critique finding that persists after two cycles (« T4 : constat Critique non résolu » · Options: « Demander de l'aide (`/pulse:get-help`) (Recommandé) » / « Laisser cette tâche pour plus tard »; the task stays `[~]`). For this Critique finding, the « En pause » sub-line stays after the answer: help → suggest typing `/pulse:get-help`; later → cite the task in "End".

**Small choice**: it is easily undone and touches neither what the spec promises, nor the scope, nor the data kept, nor security, nor a cost (a name, the order of two buttons, the text of a message, the internal organization of the code). Make it with its recommendation, write it in « Choix faits par Pulse » of the plan (`- T4 · <choix retenu> · Autre possibilité : … · Raison : …`), then rerun the agent. When in doubt, it is a pending question.

For a pending question:

1. **Note** it in « Questions en attente » of the plan: `- [ ] Q<n> · T4 · <question en mots de tous les jours> · Options : <a> / <b> · Recommandé : <a>`. Under T4 and under each task that depends on it (« Dépend de »), add the sub-line `En pause : Q<n> (votre décision)`. Then `pulse-aidd realisation questions <nombre de questions ouvertes>` (in a series: of the whole series).
2. **Set aside the work started** on T4: `pulse-aidd attente mettre-de-cote T4 -- <fichiers de T4>` (those `git status` shows for T4, frozen tests included; the documents of `docs/` and `aidd_docs/` stay in place). Its answer:
   - `fait`: add its `ligne-plan` to the question's line;
   - `rien-a-mettre-de-cote`: T4 changed only documents; continue;
   - `refuse` (nothing moved: the `inconnu`, `deja` or `refuse` lines say why; T4's work stays in place) or `echec` (T4's work remains available: in the folder for the `fichier-reste` items, and in the set-aside copy reported by `mise-de-cote-orpheline`, to keep): **halt** (below).
3. **Continue** with the next task that is not waiting for anything.
4. **Single stop**, when no task can move forward any more, or at the end of the scope: the questions first, then the grouped test. Write `in-progress.md`, then ask all the questions together (AskUserQuestion, 4 per round, the recommendation first). For each answer: tick the line (`- [x] … · Réponse : <a> (AAAA-MM-JJ)`), note the decision in « Ajouts proposés par Pulse », remove the sub-line `En pause : Q<n>` from each task it blocked, and update `pulse-aidd realisation questions <n>`.
5. **Put the work back in place** before resuming T4: `pulse-aidd attente remettre T4`. Its answer:
   - `remis`: T4's work is back as it was, frozen tests included; resume T4;
   - `remis-sans-nettoyage`: same, and say in the recap that the remaining entry is to be removed later;
   - `absente`: nothing is set aside for T4; if the question's line says « Mis de côté », **ask for help**, otherwise resume T4;
   - `echec` (the set-aside copy cannot be read, nothing moved) or `conflit-non-nettoye` (a remnant of the operation could not be undone): **ask for help**;
   - `conflit` (everything is back to its earlier state, the work stays set aside): **halt**, saying where (`fichier-en-conflit` lines);
   - `arbre-occupe` (nothing moved: other changes in progress, modified documents of `docs/` and `aidd_docs/` not counted, or a file already present in place of a T4 file or folder): keep the work set aside, explain it simply and suggest that the user first finish and commit the other work, which they launch themselves, or ask (AskUserQuestion: « Demander de l'aide (`/pulse:get-help`) (Recommandé) » / « Laisser T4 pour plus tard »).

   Then resume the unblocked tasks (loop per task), before the grouped test.

**Ask for help**: explain it simply, suggest typing `/pulse:get-help` and leave everything as it is. **Halt**: stop the whole implementation, then ask for help.
