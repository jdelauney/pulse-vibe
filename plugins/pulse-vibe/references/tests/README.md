# Test strategy

Examples are pseudo-code: the real syntax comes from the test tool chosen in `docs/technical.md` and its official documentation.

1. **Tool and commands**: the test tool, the command that runs the tests and the coverage command are in « Commandes du projet » of `docs/technical.md`. Write automated tests only if a test tool is listed there; the manual test is always due (`tests/test-manuel.md`).
2. **Location and naming of test files**: `qualite/organisation.md` §7.
3. **Testable code** (deciding / acting separated, injected dependencies, pure business rules): `qualite/clean-code.md` §5. Split hard-to-test code first.
4. **In Pulse**: the spec's Gherkin scenarios describe the expected behavior; with tests first (option `-t` of `/pulse:implement` and `/pulse:spirc`), the agents `pulse:test-writer` and `pulse:test-runner` apply these references (procedure: `tests-automatiques.md`).
5. **Priority** in a conflict: existing code and test conventions → `CLAUDE.md` and project memory → common rules → these references.

| File | Content |
|---|---|
| `tests/strategie.md` | Pyramid, choice of test level, coverage, when to run what |
| `tests/ecrire-un-test.md` | Common to all types: F.I.R.S.T, « Fonctionnalité / Règle / Exemple », « Étant donné / Quand / Alors », SUT object, Z.O.M.B.I.E.S cases, data, assertions, test doubles, warning signs |
| `tests/unitaires.md` | Business rules, use cases, conversions, interface logic |
| `tests/integration.md` | Data access, external services, server entry points, test database, outages |
| `tests/bout-en-bout.md` | Critical journeys, locating elements, page objects, stability, tests after deployment |
| `tests/gherkin.md` | Spec scenarios in Gherkin format: French keywords, writing, tags, turning them into tests |
| `tests/tdd.md` | Red / green / refactor cycle, the 5 steps to write an example, order of examples |
| `tests/cas-limites.md` | Edge case families to go through for a US, what the user experiences, the proof of each case (`/pulse:plan`) |
| `tests/test-manuel.md` | Manual test sheet to adapt to each feature, preliminary pass in the browser |

`pulse-aidd tests <morceau>…` shows only the named parts (no part: this summary alone; `--tout`: the whole method, without the manual test; `<morceaux> --checklists`: only their checklists and warning signs): `strategie`, `ecrire`, `unitaire`, `integration`, `bout-en-bout`, `tdd`, `gherkin` (levels are named after the scenario tags, without `@`).
