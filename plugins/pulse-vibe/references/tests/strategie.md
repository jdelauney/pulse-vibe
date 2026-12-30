# Test strategy


## 1. The pyramid

From bottom to top:

- **Static checks, always, before any test**: formatting, writing rules, types; the commands are in « Commandes du projet » of `docs/technical.md`.
- **Many unit tests** (business rules, calculations, transformations).
- **Some integration tests** (real modules together, database, API, files).
- **Few end-to-end tests** (critical journeys, post-deployment check): reserve them for journeys whose failure would block usage.

## 2. Choose the level

Test a behavior **at the lowest level sufficient to prove it**.

| | Unit | Integration | End-to-end |
|---|---|---|---|
| **Proves** | A rule, a calculation, a transformation | That several real modules work together | That a complete journey works as it does for the user |
| **Boundaries** | All passed as parameters or doubled | The project's own are real (test database, temporary files), third-party services doubled | Complete application, test database |
| **Target duration** | Milliseconds per test | Seconds per test | Minutes for the whole set |

| **Reference** | `tests/unitaires.md` | `tests/integration.md` | `tests/bout-en-bout.md` |

The split follows `qualite/clean-code.md` §5 and `qualite/organisation.md` §5 and §6: the closer to the business, the more the test is a unit test.

| Part of the code | Type |
|---|---|
| Business rules, use cases, data conversions, interface logic | Unit |
| Data access, external services, server entry points | Integration |
| Critical end-to-end journeys | End-to-end, or manual test |
| Interface orchestration component | Manual test, or end-to-end if selected |

**What to leave to other levels**:
- **Simple data access** (read, create, update, delete without a rule): covered by an integration test of the journey, with no extra unit test.
- A function **without a decision** (simple pass-through, accessor): covered by the tests of what uses it.
- The **behavior of the tool or framework** itself: already tested by its authors; test our usage.

## 3. Coverage

Coverage is **an indicator for finding forgotten areas**, rather than a goal: a line executed without a useful assertion is not tested.

| Area | Benchmark |
|---|---|
| Business rules | 80% or more |
| Each business rule | Nominal case, limits, refused cases: all present |
| Critical journeys | Each proven by at least one integration or end-to-end test |
| Error handling | Each error the spec provides for has its test |

Discuss a missed benchmark in the review: add the tests that prove a behavior, and write none just to raise the figure.

## 4. When to run what

| Moment | What runs |
|---|---|
| While writing the code | Static checks and unit tests of the current module, at each change |
| Before each commit | Static checks and the unit and integration tests of the current US, green |
| All US finalized, and before a go-live | The whole suite, green |
| Continuous integration (CI) | Static checks, then unit, then integration, then end-to-end: stop at the first failure. Cached dependencies, parallel steps when possible |
| After a deployment | A few fast end-to-end tests on the critical journeys (`tests/bout-en-bout.md` §5) |

- **Performance and load tests** (response time, simultaneous operations): in a dedicated step, on a stable environment. Numeric threshold from `docs/prd.md` or `docs/technical.md`.
- **Flaky test**: fix it right away (most often: clock, order, fixed wait, shared state), or set it aside with a note in the project memory and a fix task; never rerun it until it passes.
- Track over time: suite duration, flaky tests, coverage trend, production defects that no test had seen (each deserves a test that reproduces it).
