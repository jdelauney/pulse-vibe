# End-to-end tests

An end-to-end test proves that **a complete journey works as it does for the user**. Keep **few** of them, on journeys whose failure would block usage (`tests/strategie.md` §1). Common writing rules: `tests/ecrire-un-test.md`.

## 1. Characteristics

- **The whole stack**: interface, server, test database, in a real browser (or the real interface for a non-web application). A few minutes for the whole set.
- **Third-party services**: the service's test environment ("sandbox") or a fake server; never a real payment or a real message.
- They complement unit and integration tests, and do not replace them.

## 2. Which journeys

- **Critical journeys**: those without which the tool is useless (sign up and log in, create the main object, pay). The list comes from the « Must » features of `docs/prd.md`.
- **One journey per test**, from the entry point to the visible result.
- **Non-regression**: a journey that already broke in production.
- **As needed**, when declared in `docs/prd.md` or `docs/technical.md`: several browsers, screen sizes (mobile, tablet, desktop), accessibility (keyboard, screen reader), loading time.

Test the variants of a rule (limits, refused cases) at lower levels; the end-to-end test keeps the journey's nominal case and, at most, the most important error.

## 3. Write an end-to-end test

- **Locate elements as the user perceives them**: role and accessible name (« le bouton Enregistrer », « le champ E-mail »), then visible text. Use a dedicated test identifier (`data-testid` or equivalent) only when nothing visible fits, never style classes or page structure.
- **Wait for an observable state** (the success message appears, the row is in the list) with a maximum delay, rather than a fixed pause.
- **Data**: each test creates what it needs (preferably through the API or directly in the database, faster than through the screen) and cleans it up, or starts from a reset test database.
- **Page objects**: put a screen's mechanics (where to click, what to fill in) in an object dedicated to that screen, the equivalent of the SUT (`tests/ecrire-un-test.md` §4); the test keeps the business sentences.

```
fonctionnalité "Gestion des factures"
  règle "Une facture créée apparaît dans la liste"
    AVANT CHAQUE TEST : resetTestDatabase() ; user = createTestUser()

    exemple "Camille crée une facture de 120 € : elle apparaît dans la liste"
      invoicesPage = loginAs(user).openInvoicesPage()
      invoicesPage.createInvoice({ customer: "Atelier Dupont", amount: "120,00" })
      invoicesPage.thenSuccessMessageIsVisible("Facture créée")
      invoicesPage.thenListContains("Atelier Dupont", "120,00 €")

objet InvoicesPage(browser) :         // only the screen's mechanics live here
  createInvoice(data) :
    browser.click(bouton "Nouvelle facture")
    browser.fill(champ "Client", data.customer)
    browser.fill(champ "Montant", data.amount)
    browser.click(bouton "Enregistrer")
  thenSuccessMessageIsVisible(text) : ATTENDRE QUE browser.voit(message text)
  thenListContains(...cells)        : ATTENDRE QUE browser.voit(ligne contenant cells)
```

## 4. Stability

- Headless browser in CI, same configuration on every run (window size, language, time zone).
- Parallel tests when the tool allows it, each with its own data.
- On failure, the tool keeps a screenshot, a trace and the console logs.
- Handle a flaky test as stated in `tests/strategie.md` §4.

## 5. After a deployment

A small set of fast tests ("smoke test") checks on the deployed environment that the critical journeys respond: home page, login, main screen. They change nothing, or use a test account meant for this.

## 6. Checklist

- [ ] Each test matches a critical journey or a defect already seen in production.
- [ ] Elements located by role, accessible name or visible text.
- [ ] No fixed pause; wait for an observable state.
- [ ] Data created and cleaned up by the test, or database reset.
- [ ] No real call to a third-party service (payment, email).
- [ ] Screenshot and trace kept on failure.
