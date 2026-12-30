# Unit tests

A unit test proves **a rule, a calculation or a transformation**, isolating the project's code from everything around it. Common writing rules: `tests/ecrire-un-test.md`.

## 1. Characteristics

- **All boundaries passed as parameters** (`qualite/clean-code.md` §5): database, network, files, clock, randomness. The test passes fixed values or doubles.
- **Fast**: the whole unit suite runs in a few seconds.
- **Precise**: a failing test points to a single rule.

## 2. What to test in unit tests

| Part of the code | What to check |
|---|---|
| **Business rules** (rules module, `domain/`) | Each rule: nominal case, limits, refused cases. Invariants (what must always stay true) |
| **Entities** | Allowed and refused state changes (« une facture payée ne repasse pas en brouillon »), validations |
| **Value objects** | Validation at creation, equality by value, immutability, formatting and parsing |
| **Domain services** | Rules involving several entities |
| **Use cases** (orchestration of an action) | Sequence of steps, permissions and validations applied, errors raised, effects requested at the boundaries (doubled) |
| **Data conversions** | Transformation between formats, input validation, reading and writing an exchange format |
| **Interface logic** | See §4 |

## 3. Examples

### Pure business rule: direct call


```
exemple "Facture qui arrive à échéance aujourd'hui : elle n'est pas encore en retard"
  invoice = anInvoice().withDueDate("2026-03-10").withStatus(SENT).build()
  VÉRIFIER isOverdue(invoice, "2026-03-10") ÉGAL faux
```

### Use case: SUT and doubles at the boundaries

```
exemple "Nom et e-mail valides : le compte est enregistré"
  sut.givenValidUserData({ name: "Camille Martin", email: "camille@exemple.fr" })
  sut.whenUserIsCreated()
  sut.thenSavedUserIs({ id: "user-001", name: "Camille Martin", email: "camille@exemple.fr" })

fonction createSut() :
  userRepository = fakeUserRepository()       // fake: in-memory repository
  generateId = () => "user-001"                // fixed identifier
  userData
  RETOURNER {
    givenValidUserData(data) : userData = data
    whenUserIsCreated()      : createUser(userData, { userRepository, generateId })
    thenSavedUserIs(user)    : VÉRIFIER userRepository.all() ÉGAL [user]
  }
```


## 4. Interface

Based on `qualite/composants.md` §12:

| Element | Test |
|---|---|
| **Pure logic** extracted from components (validation, calculation, data preparation) | Unit, first: the simplest and most useful |
| **Presentation component** | Rendered with fake data; check what the user perceives (texts, roles, accessible names, reaction to a click or an input), rather than internal state or style |
| **Four states** (loading, empty, error, success) | One example per state when the component handles them itself |
| **Error boundary** | A child component that fails; « Alors » checks the fallback display and the option to retry |
| **Progressive loading** | Slow stub controlled by the test: first the loading state, then the data |
| **Form** | Valid input submitted, invalid input refused with a message next to the field, required fields, button disabled during submission |
| **Reusable state logic** (state function shared between components) | Tested alone: starting values, reaction to each action, cleanup at the end |
| **Orchestration component** | Manual test, or end-to-end test if selected (`tests/bout-en-bout.md`) |

## 5. Server-side code

Server rendering, server action, scheduled task: unit-test the **decision**, with data access, authentication and clock doubled. Operation with the real database and the real access control belongs to integration (`tests/integration.md` §2).

## 6. Checklist

- [ ] Each business rule has its examples: nominal, limits, refused (Z.O.M.B.I.E.S, `tests/ecrire-un-test.md` §5).
- [ ] No test touches a database, the network, files or the real clock.
- [ ] Doubles are limited to the boundaries; the project's code really runs.
- [ ] The complete unit suite runs in a few seconds.
