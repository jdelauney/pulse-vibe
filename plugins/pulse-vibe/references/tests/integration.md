# Integration tests

An integration test proves that **several real parts work together**: the project's code with its database, files, routes, configuration. Write a few, targeted (`tests/strategie.md` §1). Common writing rules: `tests/ecrire-un-test.md`, including setup and cleanup (§9).

## 1. Characteristics

- **Real project boundaries**: test database, temporary files, project server started in test mode. A few seconds per test.
- **Third-party services doubled** (payment, email sending, external APIs): local fake server or test double at the boundary.

## 2. What to test in integration

| Part of the code | What to check |
|---|---|
| **Data access** (repositories, queries) | Save then read back, filters and sorting, transactions (all or nothing), constraints (uniqueness, required field), error cases |
| **External services** (API adapters) | Translation between the service's format and the project's types, returned errors, timeout, retries |
| **Server entry points** (routes, server actions) | Input validation, access control, response, error codes, checks S1–S13 of `qualite/securite-code.md` |
| **Server-side code** | With the test database and a test user: one "logged in and authorized" case, one "not logged in" case, one "no permission" case |
| **Configuration** | The application starts with the expected configuration, and refuses to start when a required setting is missing |
| **Crossing layers** | A complete server-side action: input received → rule applied → data saved → response |
| **Simple data access** (read, create, update, delete without a rule) | One test of the journey is enough, with no extra unit test |

## 3. Setup, cleanup and data

- **Dedicated test database**, separate from any real one; its credentials come from the test configuration, never from a production secret.
- **The integration SUT** prepares the resources and exposes `cleanup()`, called after each test:

```
fonctionnalité "Inscription"
  règle "Une inscription valide crée le compte et envoie l'e-mail de bienvenue"
    AVANT CHAQUE TEST : sut = createIntegrationSut()
    APRÈS CHAQUE TEST : sut.cleanup()

    exemple "Camille s'inscrit avec des données valides : compte créé et e-mail envoyé"
      sut.givenEmptyUserDatabase()
      sut.givenEmailServiceIsAvailable()
      sut.whenUserRegisters({ name: "Camille Martin", email: "camille@exemple.fr", password: "phrase-de-passe-longue" })
      sut.thenUserIsStoredInDatabase({ name: "Camille Martin", email: "camille@exemple.fr" })
      sut.thenWelcomeEmailIsSentTo("camille@exemple.fr")

fonction createIntegrationSut() :
  database = startTestDatabase()
  emailService = spyEmailService()            // spy: doubled third-party service
  app = startApp({ database, emailService })
  RETOURNER {
    givenEmptyUserDatabase()       : database.clear("users")
    givenEmailServiceIsAvailable() : emailService.respondWith(SUCCESS)
    whenUserRegisters(data)        : app.post("/register", data)
    thenUserIsStoredInDatabase(u)  : VÉRIFIER database.findUserByEmail(u.email) CONTIENT u
    thenWelcomeEmailIsSentTo(addr) : VÉRIFIER emailService.sentTo() ÉGAL [addr]
    cleanup()                      : database.close() ; app.stop()
  }
```


## 4. Outages and errors

Simulate a boundary outage with a test double that fails (`sut.givenDatabaseIsUnavailable()`); « Alors » checks the behavior the spec provides for (error raised, error logged). Cases to cover according to the spec: database unavailable, timeout, malformed third-party response, retry then give up, fallback value.

## 5. Checklist

- [ ] Each integration test proves an assembly that a unit test cannot prove.
- [ ] Dedicated test database, reset between two tests.
- [ ] Third-party services doubled; no real outside call.
- [ ] Entry points: authorized, not logged in and refused cases present.
- [ ] Resources closed after each test (connections, servers, temporary files).
