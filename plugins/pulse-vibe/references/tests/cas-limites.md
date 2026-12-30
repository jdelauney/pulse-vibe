# Edge cases

**What happens when the user, the network or the data leave the expected case.** Used by `/pulse:plan` to fill the « Cas limites et états à couvrir » section of the « Conception technique »; the implementer, the test-writer and the reviewers then read that section as part of the spec.

Take each US through the case families one by one, beyond the nominal case, and keep those that can really happen.

## 1. The families

| Family | Cases to consider | Example |
|---|---|---|
| **Inputs** | empty, missing, at the maximum and just beyond, very large (10,000 rows, 5,000-character text), unexpected characters (accents, emoji, leading spaces), duplicate | a 121-character title when the limit is 120 |
| **Time** | exact limit (« échue aujourd'hui »), midnight, time zone, clock change, February 29 | an invoice due today: overdue or not? |
| **Concurrency** | double click, double submission, two tabs, two people on the same data, data deleted while being viewed | two quick clicks on « Créer la facture » |
| **Network and services** | cut during submission, slow response, external service down, unexpected response | sending the email fails after the record is saved |
| **Rights** | logged-out user, expired session, another user's data (S3), insufficient role (S4) | the address of another account's invoice typed by hand |
| **Journey** | first use (no data), browser back button, reload in the middle of a form, old link to deleted data | the page of a deleted invoice opened from a bookmark |

## 2. Select and prove

- **Select** the cases that can happen in this US, with its data and screens: often 3 to 8. Do not write an unrelated case (no date in the US, no external service).
- **Say what the user experiences**, in business words: « une seule facture est créée, le bouton reste inactif pendant l'envoi ». An answer the spec does not give (what the user sees or what is kept) goes into the plan's « Ajouts proposés par Pulse », for their decision.
- **Attach** each case to the task that handles it.
- **Prove** each case at the lowest sufficient level (`tests/strategie.md` § 2): a unit test for a rule limit, an integration test for data saved or refused, an end-to-end test for a journey, `@manuel` for what shows only on screen; without a test tool (« Tester » is « aucune »), `@manuel`.
- **A test checks an observable behavior** (the result, the message, the data saved or refused) rather than the way it is done (an internal call, a number of calls).

```
✗ test : « creerFacture appelle repository.insert une fois »
✓ test : « US-003-4 – Deux envois du même formulaire : une seule facture enregistrée »
```

## 3. Checklist

- [ ] Each family of § 1 was gone through for the US; the selected cases can really happen.
- [ ] Each case says what the user experiences; an answer missing from the spec is in « Ajouts proposés par Pulse ».
- [ ] Each case has its task and its proof (test at the lowest sufficient level, or `@manuel`).
- [ ] Each test of a case checks an observable behavior.
