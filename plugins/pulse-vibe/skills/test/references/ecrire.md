# Write the tests of existing code (`/pulse:test ecrire <cible>`)

1. **Find the contract**: for a US or a task, its spec (section « Scénarios »), the US file (acceptance criteria) and the plan (`Fichiers` and `Tests` lines). For a file or folder: the task whose `Fichiers` line cites it, otherwise ask what behavior it must have. Only for a spec without scenarios (older spec): write them with the method of `pulse-aidd tests gherkin`, have them validated, then add them to the spec, even locked: they describe the existing code without changing the need.
2. Delegate to **`pulse:test-writer`**, mode « code existant »: the contract (scenarios, criteria, `Tests` lines), the code files concerned, the useful glossary words. The agent reads `docs/technical.md` itself. Several independent tasks: one test-writer per task, in parallel.
3. Delegate to **`pulse:test-runner`**, phase « suite complète », with the list of new tests.
4. Present:
   - the tests written, grouped by rule, one line each;
   - the **probable code defects** (a test faithful to the scenario that fails): each explained simply, proposing `/pulse:fix`; such a test stays in the suite;
   - the tests to fix: test-writer in mode « corriger », two cycles at most;
   - the scenarios to clarify: a clarification that does not change the need is written in the spec, with the user's agreement; a change in what the tool must do becomes a new US (`/pulse:spec`).
5. Add a line to the journal of the plan concerned (date, task, upcoming commit, « tests ajoutés : <n> ; défauts trouvés : <n> »).
