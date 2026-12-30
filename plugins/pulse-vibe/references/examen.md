# Examine a task: review and verification

One assistant reads the code, another tries it running; neither wrote it. Explain in one sentence, the first time: « Un regard extérieur repère les oublis, et un essai en marche prouve que ça fonctionne ; votre test manuel le confirme ensuite. »

## 1. Reference documents

For task `Tn`, in `aidd_docs/tasks/<epic>/`: its plan (`PLAN-SPEC-US-XXX-<nom>.md`), spec (`SPEC-US-XXX-<nom>.md`) and US (`US-XXX-<nom>.md`); plus `docs/user-stories.md`.

## 2. Run the examination

Run **in parallel** (several Agent calls in the same message):

- **`pulse:reviewer`**: the task (identifier and title), the project root, the mode, the paths of the reference documents (§ 1), the task's map; if they exist, the path of `docs/design.md` and that of the mockup cited by the spec or the task (`docs/design/maquettes/US-XXX-<nom>/retenue/`); with tests first, the test files and the test-runner's last report; without verifier (fast pace), the instruction to write the « Test manuel » section and run the checks. The agent reads `docs/technical.md`, `docs/brief.md`, the glossary and the quality rules itself.
- **`pulse:verifier`**: the task, the **original request** (the user's sentence, or the task's goal), its complete acceptance criteria, the modified files (`git status`, `git diff --stat`); with the limited net (plan journal), its test files. The agent reads « Commandes du projet » itself and produces the proof (`pulse-aidd preuve`) if it is missing.
  The verifier starts the application itself, notes the address, then stops it at the end. Claude Code then asks the user's agreement to start the application: announce it beforehand in one sentence (« Claude Code va vous demander l'accord pour lancer l'application et l'essayer : c'est ainsi que je prouve que chaque critère fonctionne. »).

Security is checked once, at the end of the implementation, by **`pulse:security-auditor`** (`/pulse:spirc`: `pulse-aidd reference audit-fin.md`; outside `/pulse:spirc`: `/pulse:security`); so are the interface experience and the code's simplicity, per the same reference.

**Fast pace** (Implementation rules): with `/pulse:spirc`, no examination per task: the whole US is examined once, at the end (`spirc/examen-us.md`). Otherwise: `pulse:reviewer` alone, on the task's code; no verifier, no application started or queried, no interface test during the tasks, except the check of a mocked-up task (`pulse-aidd reference fidelite-maquette.md#3`). The task's tests are those run at the end of its implementation. Each criterion visible on screen becomes ❓, for the end-of-US test sheet; the report's « Vérification » section reads « — (rythme rapide) ».

Agent unavailable: do its work yourself, **strictly** following `pulse-aidd agent <nom>`, read-only, and say so. Prefer a context other than the one that wrote the code; otherwise tell the user.

## 3. Write the report

First compare the reviewer's findings with those of the same US's previous reports. If the same remark recurs on two tasks and a reliable pattern expresses it: propose a checked rule (`pulse-aidd reference controles-proposes.md`); in autonomous mode, it joins the memory agreement of the grouped test.

One report per task: `aidd_docs/tasks/<epic>/revues/PLAN-SPEC-US-XXX-<nom>/<Tâche>-<AAAA-MM-JJ>.md` (template: `pulse-aidd modele revue.md`, run when writing the report; create the folder if missing; suffix `-2`, `-3` if a report of the same day exists). It contains, in order:

- the `Mode` line (the command);
- the reviewer's report;
- the `## Vérification` section: the verdict, the verifier's table (captures of the « Preuve » column displayed as images, as the template says; for the mockup, captures viewed yourself first: `fidelite-maquette.md` § 3) and its proof per criterion (« critere N · … » lines, verbatim), then the « Filet anti-régression » line;
- with tests first, the `## Tests automatiques` section (the test-runner's verdicts and tables, red then green).

The **Verdict** line at the top sums it all up: ✅ Validé when the reviewer validates **and** no verifier criterion is ❌, nor marked « ⚠️ » or « ❌ » by the proof per criterion; at full pace, this verdict also requires a proof « à jour » and ✅ (code 0): a ❌, outdated or absent proof is never a proof.

**Read the proof**: `pulse-aidd preuve etat --exiger us <US-XXX>` (limited net: task-scope proof, read without `--exiger us`; `--exiger construction` when « Construire » exists and the task touches a page, a route or the configuration).
- « à jour » ✅: write `Filet anti-régression : N tests, tous verts`, or « — (aucun test automatique) » if « Tester » is « aucune », « — (aucun test écrit pour l'instant) » if the proof says so.
- « à jour » ❌: each failure is a 🟠 Haute finding, to fix, without a rerun, unless a cause outside the files was repaired (rerun given by the proof).
- Outdated, none or insufficient scope: the rerun given by its line, once (Bash tool: `timeout` 600000, or in the background if it says so; limited net: this task's test files).

## 3 bis. Write the user's test sheet

From the verifier's « Test manuel » section, write the sheet `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<Tâche>-<titre-de-la-tache>.md` (template: `pulse-aidd modele smoke-test.md`; rules: `pulse-aidd reference tests/test-manuel.md` § 1): steps detailed action by action, the verifier's ❓ criteria first, automatic check results at the top, the verifier's captures as images where the sheet describes the expected screen. In the report, the « Test manuel à faire par vous » section gives only the link to the sheet.

At test time: start the application in the background (Bash tool: `run_in_background`; if it is not offered, `<commande> > .pulse/essais/dev.log 2>&1 &` without parentheses or variable; « lancer en local » command of « Commandes du projet »), check that the address responds, then give the user the clickable link to the sheet, its duration and its first step. Run the automatic checks yourself: the user types no command. Stop the application after their answer.

**Grouped test** (autonomous mode, fast pace): a single, complete sheet for the whole US: `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<nom>.md`, which takes, in plan order, each task's steps, kept in their reports (at fast pace, from the « Test manuel » section of the US's verifier). Criteria proven by the verifier fit in one line; ❓ criteria come first.

## 4. Control review, after a fix

The fixing agent receives the findings and the quality families they concern. Then rerun a short examination, limited to the fixed findings: with tests first, the test-runner in « vert attendu » phase first (its proof serves the verifier); then reviewer and verifier in parallel. Append its result to the same report, under `## Relecture de contrôle` (date, verdict, remaining points), then update the **Verdict** line. If the fix follows a « ❌ non concluant » user test: reset the **Résultat** line of `## Test par la personne` to the template's value (`✅ concluant | ❌ non concluant | ⏳ reporté au test groupé de fin de plan (mode autonome)`), and keep in **Remarque** what went wrong. `pulse-aidd revue <Tn>` then gives `test`: the user redoes the test.
