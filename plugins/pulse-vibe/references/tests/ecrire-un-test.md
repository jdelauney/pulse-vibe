# Write a test

A good test **tells a business story** and changes only when the story changes. These rules apply to all types of tests; each level's own rules: `tests/unitaires.md`, `tests/integration.md`, `tests/bout-en-bout.md`.

## 1. F.I.R.S.T: the five qualities of a test

| Quality | What it requires |
|---|---|
| **F – Fast** | Unit in milliseconds, integration in seconds, end-to-end in minutes for the whole set |
| **I – Independent** | No state shared between two tests: any order, and parallel execution, give the same result |
| **R – Repeatable** | Same result on any machine, at any time: the test fixes today's date, randomness, generated identifiers and time zone (passed as parameters, `qualite/clean-code.md` §5) |
| **S – Self-validating** | The test passes or fails on its own, through its assertions, never through console output |
| **T – Thorough** | Nominal case, limits, refused cases and errors: the Z.O.M.B.I.E.S list (§5) |

## 2. Structure: « Fonctionnalité / Règle / Exemple »

Feature and rule become nested test groups, the example becomes the test (full form in §4), with the words of the project's glossary.

- **« Fonctionnalité »**: the subject, as the user names it. **« Règle »**: a business rule, phrased as a true sentence. **« Exemple »**: a concrete case, with its values; its title gives the situation and the expected result (« Facture échue hier mais payée : elle n'est pas en retard »). A rule has several examples.
- Titles in the language of the project's texts (French by default); function and method names in English (`qualite/clean-code.md` §2).

## 3. The test body: « Étant donné / Quand / Alors »

Three parts, in this order, visually separated: **« Étant donné »** the starting situation, observable; **« Quand »** the action triggered; **« Alors »** the expected observable result.

- **One behavior per test.** Several assertions are allowed if they check the same result (the fields of one object, the message and code of one error).
- **A single action** in « Quand »: a first of two actions belongs to the starting situation, or makes another test.
- Each case has its own example: no conditions or loops in the test.

## 4. The SUT object: a test that reads like a sentence

Put a test's technical details in a **test object** (SUT) created anew for each test, whose methods read like sentences:

```
fonctionnalité "Relance des factures"
  règle "Une facture non payée après son échéance est en retard"
    AVANT CHAQUE TEST : sut = createSut()

    exemple "Facture échue hier et non payée : elle est en retard"
      // Étant donné
      sut.givenToday("2026-03-10")
      sut.givenInvoice(anInvoice().withDueDate("2026-03-09").withStatus(SENT))
      // Quand
      sut.whenOverdueStatusIsChecked()
      // Alors
      sut.thenInvoiceIsOverdue()

fonction createSut() :
  today, invoice, result          // the test's state lives here, and nowhere else

  RETOURNER {
    givenToday(date)       : today = date
    givenInvoice(i)        : invoice = i
    whenOverdueStatusIsChecked() : result = isOverdue(invoice, today)   // production code
    thenInvoiceIsOverdue() : VÉRIFIER result ÉGAL vrai
  }
```

- **All the test's state in the SUT**, nothing global.
- **Exhaustiveness rule**: a `given…` or `when…` method uses **all** its parameters, and passes objects **whole**.
- Methods are **asynchronous** when the tested code is: the test awaits each step.
- Use a SUT as soon as a test needs setup; for a one-line pure function, a direct test (call then assertion).
- For an integration test, the SUT also prepares the real resources and cleans them up: `tests/integration.md` §3.

## 5. Z.O.M.B.I.E.S: the list of cases to cover

For each rule, write an example for each relevant case. It is also the order in TDD (`tests/tdd.md` §4).

| Letter | Case | Examples |
|---|---|---|
| **Z** – Zero | Nothing, empty, absent | Empty list, missing value, zero, empty string, missing required parameter |
| **O** – One | The smallest non-empty case | A single element, the smallest valid input |
| **M** – Many | The realistic case | Several elements, several combined conditions, a realistic volume |
| **B** – Boundary | The edges | Exact threshold, just below, just above, maximum length, first and last day |
| **I** – Interface | The contract | Shape of the result, error format, what the function promises its callers |
| **E** – Exceptions | What must fail | Invalid or malformed input, permission denied, service unavailable, timeout, exhausted resource |
| **S** – Simple | The way to write it | Simple scenarios, minimal setup |

## 6. Test data

**What matters for the example appears in the test; the rest comes from default values.** A **data builder** produces a new complete, valid object at each call, and each `with…` method changes a single field:

```
// invoice.fixtures
fonction anInvoice() :
  data = { id: "invoice-001", customerEmail: "client@exemple.fr", amount: 120.00, dueDate: "2026-03-01", status: SENT }
  RETOURNER {
    withDueDate(d) : data.dueDate = d ; RETOURNER ce constructeur
    withStatus(s)  : data.status = s  ; RETOURNER ce constructeur
    build()        : RETOURNER copie(data)
  }

// In the test: only the detail useful to the story is visible
sut.givenInvoice(anInvoice().withStatus(PAID).build())
```

- **Realistic but simple** values, hard-coded rather than random, with no real personal data.
- **DAMP over DRY**: factor out the mechanics (builders, SUT), and keep the story written in full in each test.
- Location of shared data: `qualite/organisation.md` §7.

## 7. Assertions

- **Check the observable result**: returned value, saved state, displayed message, call made at a boundary. Internal state and private functions stay out of the test.
- **Compare the whole object** when the result is an object, with an expected object built by the same data builder. Unpredictable value (generated identifier): fix it by injection, or use the tool's "any value of this type" matcher.
- **Suitable matcher**: strict equality for a simple value, content equality for an object or a list, dedicated matcher for an expected error.
- **Useful failure message**: the test name and the assertion (expected, obtained) are enough to understand what is broken.

## 8. Test doubles

### Where to double

**At the boundaries, and only there.**

| Double | Keep real |
|---|---|
| Network, third-party services, email sending, payment | The project's business rules and calculations |
| Clock, randomness, generated identifiers | Project modules that collaborate |
| Database and files, **in unit tests** | The test database and temporary files, **in integration tests** |
| A service that lets you trigger a rare error (outage, timeout) | A simple, fast, reliable dependency |

A test that needs many doubles signals coupling in the code (`qualite/clean-code.md` §5).

### The five kinds

Prefer, in this order:

| Kind | What it does | Typical use |
|---|---|---|
| **Fake** | Simplified implementation that really works | In-memory repository instead of the database |
| **Stub** | Returns a prepared response | « Le service de taux de change renvoie 1,08 » |
| **Spy** | Records the calls received | Check an effect: an email was requested, with which arguments, how many times |
| **Mock** | Programmed with expectations, fails if they are not met | A precise exchange with a boundary, when the order or detail of calls is part of the contract |

A **dummy** fills a required parameter unrelated to the story. The code receives the double as a parameter or at construction, rather than by replacing whole modules through the test tool.

## 9. Setup and cleanup

- **Before each test**: new SUT, new data, doubles reset (or recreated by the SUT).
- **Once for the group**: only a resource that is costly to start and that the tests do not change (database container, test server).
- **After each test**: remove temporary files, open connections, timers, created data (test database reset, or transaction rolled back).
- **A state that arrives later**: wait for an observable condition with a maximum delay, never a fixed pause.

## 10. Expected errors

« Alors » checks the error's type or code and its message; if the error must be logged, a spy on the log.

```
exemple "Adresse e-mail sans arobase : la création est refusée"
  sut.givenUserData(aUser().withEmail("adresse-invalide").build())
  sut.whenUserCreationIsAttempted()
  sut.thenCreationFailsWith("INVALID_EMAIL_FORMAT")
  sut.thenNoUserIsSaved()
```

## 11. Warning signs

| Sign | What to do |
|---|---|
| The test reads an internal variable or calls a private function | Check the visible result: returned value, displayed text, effect at the boundary |
| The test breaks when the code is renamed or reorganized without a behavior change | Raise the assertion to the level of the business behavior |
| Fifty lines of setup | Move the mechanics into the SUT and data builders; if it stays heavy, split the tested code |
| A test uses what another one created | Each test prepares its own data |
| The test passes or fails depending on the time, machine or order | Fix clock, randomness and time zone; isolate state; replace fixed pauses with waiting for a condition |
| The test was never seen failing | Make it fail once (inverted assertion or code broken on purpose) |
| The title says « devrait fonctionner » | Situation and result: « Facture échue hier et non payée : elle est en retard » |
| Doubles on the project's code | Double only at the boundaries (§8) |

## 12. Checklist

Before writing:
- [ ] The behavior to prove is phrased in one business sentence.
- [ ] The test level is chosen: the lowest one sufficient to prove it (`tests/strategie.md` §2).
- [ ] The relevant Z.O.M.B.I.E.S cases are listed.
- [ ] The necessary data and doubles are identified.

While writing:
- [ ] « Fonctionnalité / Règle / Exemple », titles in business language.
- [ ] « Étant donné / Quand / Alors », a single action, one behavior per test.
- [ ] New SUT per test as soon as there is setup; all parameters used.
- [ ] Doubles at the boundaries only.
- [ ] Nominal case **and** refused cases.

After:
- [ ] Each test was seen failing for the right reason (code still absent included).
- [ ] The suite passes, in any order, and stays fast.
- [ ] Business rules and critical journeys are covered (`tests/strategie.md` §3).
- [ ] An unusual test scenario carries a comment explaining why.

## 13. Vocabulary

| Term | Meaning |
|---|---|
| **Boundary** | Point where the project's code talks to the outside: network, database, files, clock, randomness, third-party service |
| **Flaky test** | Test that passes or fails without a code change (`tests/strategie.md` §4) |
| **DAMP** | *Descriptive And Meaningful Phrases*: a test reads like a business sentence, even if it repeats a little |
