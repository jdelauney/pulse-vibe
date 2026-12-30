# Tests first

Explain in two sentences, the first time: « Avant d'écrire le code, un assistant écrit des tests : de petits programmes qui vérifient automatiquement que l'outil fait ce que la spec demande. On les voit d'abord échouer (le code n'existe pas encore), puis le code les fait passer : à chaque changement futur, ils préviendront si quelque chose casse. »

## 1. The roles

| Role | Who | Leaves to the others |
|---|---|---|
| Write the tests from the scenarios and criteria | sub-agent `pulse:test-writer` | production code |
| Run the tests, sort each failure and judge the tests' quality | sub-agent `pulse:test-runner` | any file change |
| Write the code that makes the tests pass | sub-agent `pulse:implementer` (or the conversation, in front of the user with `-d`) | the test files |
| Orchestrate, route the failures, talk to the user | the command | — |

Only `pulse:test-runner` confirms red and green, even in front of the user (`-d`) and for a small task: tests you run yourself only help you progress.

Sub-agent unavailable: do its work yourself, **strictly** following its instructions (`pulse-aidd agent <nom>`), and say so. Preferably keep the test-writer and the implementer in two distinct contexts: tests written by whoever codes end up checking the code rather than the need.

## 2. A task's cycle

A task whose `Tests` line in the plan is « aucun » (setup, layout without a rule), or a « Mettre en ligne… » task, goes straight to implementation. Without a `Tests` line (older plan), the test-writer starts from the spec's scenarios and the task's criteria.

### Red: write the tests

1. Delegate to **`pulse:test-writer`**, mode « avant le code »: the task (identifier, title, goal, files), its complete acceptance criteria, its `Tests` line, the paths of the spec and the plan, the identifiers of the **Gherkin scenarios** it covers, the useful glossary words, and the instruction to load `pulse-aidd tests ecrire gherkin`, then `tdd` and each level of the `Tests` line, one command each. The agent reads the spec (scenarios, business rules, « Informations manipulées »), the plan's « Données » and `docs/technical.md` itself.
2. Delegate to **`pulse:test-runner`**, phase « rouge attendu »: the test files written, the « tester » command, the task's criteria and its `Tests` line.
   - **🔴 Rouge confirmé** (each test fails because the behavior is missing): continue.
   - **⚠️ Rouge pour une mauvaise raison** (error in the test itself) or a test that already passes: send the test-runner's list back to the test-writer, then rerun the test-runner. At most two cycles.
   - **⛔ Impossible à lancer** (tool absent or broken): `pulse-aidd reference tests-outil.md`, or explain the blockage.
3. **Freeze the tests**: `pulse-aidd tests-figes figer <fichiers de test>` (added to the index, no commit, then locked): the guardrail then refuses to modify them. Any change that still got through will show in `git diff -- <fichiers de test>`.

### Green: implement

4. Delegate the task to **`pulse:implementer`** per `deleguer.md`, adding: the paths of the test files, the **expected interface** reported by the test-writer (classes and methods, routes, parameters, results), and the instruction "make these tests pass without modifying the test files; contest a test that seems wrong in « Tests contestés », with the reason". In front of the user (`-d`), apply the same instruction to yourself.
5. Delegate to **`pulse:test-runner`**, phase « vert attendu »: the test files, the files modified by the task, the task's criteria, the tests contested by the implementer, and the scope to prove, `--portee us <US-XXX>` (the commit refuses less). Only if the plan journal notes the limited net (US tests over 2 minutes: "US tests too long" of `pulse-aidd reference filet.md`): `--portee tache`. Its proof (`pulse-aidd preuve`) then serves the examination and the commit.

### Sort the failures

| Test-runner verdict or finding | Recipient | Next |
|---|---|---|
| ✅ Green, tests intact | — | go to the review (and, in `/pulse:implement`, to "Verify") |
| ❌ failure **due to the code** | `pulse:implementer`, with the list of failures | rerun the test-runner |
| ❌ failure **due to the test** (or contested test confirmed) | `pulse:test-writer`, mode « corriger », with the list | before delegating, `pulse-aidd tests-figes liberer <fichiers transmis>`; after, `pulse-aidd tests-figes figer <les mêmes>`, then rerun the test-runner |
| Tests modified during implementation (`git diff -- <fichiers de test>` not empty) | — | Critique finding: restore the frozen tests (`git restore -- <fichiers de test>`, with the agreement Claude Code asks for), then send back to the implementer |
| ⛔ failure **due to the environment** (test database, variable, tool, timeout) | the user or the command | guide step by step, then rerun the test-runner once: the cause is outside the files, so its red proof is rerun |
| **Flaky** test | `pulse:test-writer` | fix the cause (`tests/strategie.md` §4) |

- **After any later fix of the task** (review findings, inconclusive manual test): rerun the test-runner in « vert attendu » phase **before** the control review.
- **At most two fix cycles**; a failure that persists stops the task, like a Critique ("Review rules").
- A contested test that reveals a **gap in the need** (the scenario or criterion seems wrong) is settled with the user, in any mode. If they change the contract: update the scenario in the spec, the criterion in the US and the task in the plan, then restart at red.
- The test-runner's findings on **test quality** follow the "Review rules".

## 3. Keep a record

- **Review report**: « Tests automatiques » section, filled with the test-runner's verdict and tables (red, then green).
- **Implementation report**: the « Contrôles » line gives the tests written, run and their result (`tests : 6 écrits, 6 lancés, tous réussis`).
- **Plan journal**: remark « tests d'abord » on the task's line; « tests figés modifiés puis restaurés » if it happened.
- **End of the task**: `pulse-aidd tests-figes liberer` after its commit (`tache commencer` of the next task does it), by the orchestrating command only (the guardrail refuses both to sub-agents that write). `pulse-aidd realisation fin` also empties the frozen tests list, which expires after 6 hours without an update; resuming the same task puts it back in force.
- **Commit**: the tests are part of the task's commit (`feat(T3): …`). Tests added alone, on existing code (`/pulse:test ecrire`): `test(T3): …` or `test: …`.
