# Test-driven development (TDD)

In TDD, the test is written **before** the code it checks, and seen failing. Common writing rules: `tests/ecrire-un-test.md`.

## 1. The cycle: red, green, refactor

| Step | What to do | End of the step |
|---|---|---|
| **Red** | Write **one** example (the 5 steps of §2), run it | It fails, **for the right reason**: the behavior is missing (not a typo or a broken import) |
| **Green** | Write the **simplest** production code that makes it pass | This test and all the others pass |
| **Refactor** | Improve the code (and the test) without changing the behavior: names, duplication, splitting (`qualite/clean-code.md`) | All tests still pass |

Then the next example, in Z.O.M.B.I.E.S order (§4).

## 2. The 5 steps to write an example

Write the test **backwards**, each step creating only what the next one requires. The result: the example and the SUT of `tests/ecrire-un-test.md` §4.

### Step 1: tell the story with a concrete example

In one sentence, with real values: the **starting situation**, the **triggering event**, the **final situation**. « Le 10 mars, une facture échue le 9 mars et non payée est en retard. »

### Step 2: write the story in DAMP code

The test body reads like the sentence of step 1: `sut.givenToday("2026-03-10")`, `sut.givenInvoice(…)`, `sut.whenOverdueStatusIsChecked()`, `sut.thenInvoiceIsOverdue()`. The SUT's methods do not exist yet: name them as you would like to read them.

### Step 3: write the « Alors » with the expected value hard-coded

The `then…` method compares the result with the expected value, **hard-coded** and **complete** (`tests/ecrire-un-test.md` §7).

### Step 4: connect the « Quand » to the « Alors »

The `when…` method calls the production code and stores the result where `then…` reads it. The production code may start by returning the expected value directly (first round: `fonction isOverdue(invoice, today) : RETOURNER vrai`): the next examples will force it to generalize.

### Step 5: connect the « Étant donné » to the « Quand »

The `given…` methods set up exactly the state the action needs. Run the test: it must fail or pass for an understood reason, then continue the cycle (§1).

## 3. Grow the code through examples

- The first example settles for a hard-coded value; the next one **contradicts** it (« facture payée : pas en retard ») and forces the real rule to be written.
- Add one example per case of the Z.O.M.B.I.E.S list until the code is general. A new example that passes with no change documents a case: keep it if it adds information.

```
// After the « payée » and « échéance aujourd'hui » examples
fonction isOverdue(invoice, today) :
  RETOURNER invoice.dueDate < today ET invoice.status != InvoiceStatus.PAID
```

## 4. Order of examples: Z.O.M.B.I.E.S

The order of the list (detail of each case: `tests/ecrire-un-test.md` §5), here for invoice reminders:

1. **Zero**: no invoice to examine, empty reminder list.
2. **One**: one overdue invoice, one reminder.
3. **Many**: several invoices, some overdue: reminders for those only.
4. **Boundary**: due today, due yesterday.
5. **Interface**: exact shape of the reminder returned.
6. **Exceptions**: invoice without a due date, clear error.

**Simple**, throughout: short scenarios, one behavior per example.

## 5. Key rules

- **Parameter exhaustiveness** and DAMP: `tests/ecrire-un-test.md` §4 and §6.
- **Independence from the implementation**: if a test breaks although the behavior is the same, rewrite it at the level of the behavior.
- **A defect found = a test first**: write the example that reproduces the defect, see it fail, then fix.
