# End-of-implementation reviews: security, experience and simplicity

Used by `/pulse:spirc`, once only, when the implementation is finished: at the end of a US's plan, or at the end of a series (once for all its US). During the tasks, only the immediate guardrails apply (the implementer's security rules, key check at each commit, tests of the `@securite` access rules).

Explain in one sentence, the first time: « Des assistants spécialisés passent maintenant en revue, en une seule fois, la sécurité de tout ce qui vient d'être construit, ce que vivront les utilisateurs sur ses écrans, et ce qui peut s'écrire plus simplement. »

These reviews start together: the security audit (§ 2), the simplicity review for each US (§ 2 ter) and, for each US whose implementation changed a screen, the experience review (§ 2 bis).

**Fast pace** (Implementation rules): only the security audit runs. Say so in one sentence in the final summary (« Les relectures de l'expérience et de la simplicité se font en rythme complet. »).

## 1. When

- Every task in scope is done (tasks left paused are excluded), before the grouped test or "End", and before any « Mettre en ligne… » task.
- Once per implementation. Skip the audit if no task was implemented, or if the plan journal (in a series, that of the last US built) already has this implementation's « audit de sécurité de fin » line. Likewise, skip for a US the review its journal already has (« relecture de l'expérience de fin » or « relecture de la simplicité de fin »).
- At fast pace, the audit starts together with the US examination (`spirc/examen-us.md`). In a series, it waits until the whole series is built (`spirc/serie.md` § 4).

## 2. Run the audit

Group by message: (1) this reference, `pulse-aidd secrets historique`, `git log`, `git diff --stat <départ>..HEAD`, `pulse-aidd modele in-progress.md`; (2) `in-progress.md` and all the Agents; (3) all the reports and the journal, then `git add` and `pulse-aidd verifier --index`; (4) the commit, with the reads of the next step.

First write `aidd_docs/tasks/in-progress.md` (« Pour reprendre : `/pulse:spirc <US de la portée>` »). Then the Agent tool with **`pulse:security-auditor`**, scope `realisation`: the project root, the implemented US and the paths of their documents (US, spec, plan), the commit `<départ>` (the one before the tasks' first commit: plan journal, `git log`), the `git diff --stat <départ>..HEAD` list, and the output of `pulse-aidd secrets historique` (names and types only, no value). The agent reads the checklist and the project's documents itself.

Agent unavailable (here and in § 2 bis and 2 ter): do its work yourself, **strictly** following `pulse-aidd agent security-auditor`, `pulse-aidd agent ux-reviewer` or `pulse-aidd agent simplicity-reviewer`, read-only, and say so.

## 2 bis. Run the experience review

In the same message as the audit, for each US in scope where `git diff --stat <départ>..HEAD` shows an interface file (screen, component, form, per « Organisation des fichiers » of `docs/technical.md`): **`pulse:ux-reviewer`**, with the project root, the US and the paths of its documents (US, spec, plan), the same `<départ>`, and, if they exist, the paths of `docs/design.md`, `docs/voix.md`, `aidd_docs/memory/glossary.md` and the US's retained mockups (`docs/design/maquettes/US-XXX-<nom>/retenue/`). The agent loads its rules and the pack's instructions itself.

Write its reply verbatim to `aidd_docs/tasks/<epic>/revues/PLAN-SPEC-US-XXX-<nom>/experience-<AAAA-MM-JJ>.md` (suffix `-2` if the file exists), headed by the title `# Relecture de l'expérience de fin – US-XXX – <date>` and the line `**Portée** : <départ>..<dernier commit>`. A « ✅ Rien à signaler » verdict ends this review, with no fix.

## 2 ter. Run the simplicity review

In the same message, for each US in scope: **`pulse:simplicity-reviewer`**, with the project root, the US and the paths of its documents and the same `<départ>`. The agent loads its rules and the pack's architecture itself.

Write its reply to `simplicite-<AAAA-MM-JJ>.md` in the same folder, per the rules of § 2 bis (suffix, `**Portée**` line, verdict with no fix): each finding copied word for word, with the class or function it names, its `fichier:ligne` and its simpler version, under the title `# Relecture de la simplicité de fin – US-XXX – <date>`.

## 3. The report

Write the auditor's reply verbatim to `aidd_docs/securite/<AAAA-MM-JJ>-<US-XXX>.md` (a series: the US one after another, `2026-11-13-US-001-US-003.md`; suffix `-2` if the file exists), headed by the title `# Audit de sécurité de fin – <US> – <date>` and the line `**Portée** : <départ>..<dernier commit>`.

## 4. Sort, then fix

Before any fix, put each finding of the end reviews (security, experience, simplicity) through three questions, in order:

1. **Can it really happen to someone using the application?** No: discard it, with its reason in « Suite donnée aux constats » of the report.
2. **Does it stop the US from working, or expose data?** Yes: fix without asking, in any mode.
3. **Does it need a choice from the user** (an addition, a change in what they see, a trade-off)? Yes: « à décider ». Otherwise: « suggestion », handled per the Review rules (its severity). A decision that neither blocks the US nor exposes data doesn't hold up the end: commit the reports, finish "End" (cleanup, `menage`, included), then ask it last; accepted, it is fixed as below.

The user sees **at most 3 decisions and 3 suggestions**, most severe first; the others stay in the reports, given as a count (« et 4 autres points, dans le rapport »). Beyond three, further decisions wait in « Questions en attente » of the plan. Do not show the reviewers' limits (« Limites de la relecture »).

Then hand the findings to implementation like review findings (Review rules; `pulse:implementer`, a fix), one commit per review, and rerun the review's agent, limited to the fixed points, its result appended to its report under `## Contrôle après correction`:

| Review | Severity | Families | Commit | Rerun |
|---|---|---|---|---|
| security | ⛔ Critique, ⚠️ Moyenne | `securite` | `fix(securite): …` | the auditor, scope `realisation` |
| experience | the finding's own | `experience`, `composants` | `fix(experience): …` | `pulse:ux-reviewer` |
| simplicity | the finding's own | `clean-code`, without changing what the user sees; the US's tests green (proof rerun) | `refactor(simplicite): …` | `pulse:simplicity-reviewer` |

- At most two cycles; a ⛔ or a Critique that persists becomes a question for the user (autonomous mode: "Pending questions" of `/pulse:spirc`). Present a finding marked « ajout à décider » to the user first (same rule in autonomous mode); accepted, note it in « Ajouts proposés par Pulse » of the plan before the fix.
- Add to the journal of each plan concerned a line « audit de sécurité de fin : <niveau>, <n> bloquant(s), <n> corrigé(s) · <chemin du rapport> » and, after each other review, « relecture de l'expérience de fin : <verdict>, <n> constat(s), <n> corrigé(s) · <chemin du rapport> » (likewise « relecture de la simplicité de fin : … »), committed with the reports (`docs: relectures de fin de <US>`).

## 5. The burglar sheet and the actions to check

Two groups of tests join the user's test:

- the « À vérifier à la main » points of the experience review: right after the ❓ criteria of the user's test sheet;
- the auditor's « Fiche du cambrioleur » tests: after the ❓ criteria of the grouped test's sheet; at full pace outside autonomous mode, presented at "End" as a short separate sheet (`aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-securite.md`, same rules: `pulse-aidd reference tests/test-manuel.md` § 1).
