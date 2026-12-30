# Pulse Next.js pack – for /pulse:spec

- **Recipes**: if the US asks for sign-in, a list, e-mails, files, a payment, languages, a request limit or the protection of a public form, reuse the recipe's Gherkin scenarios (`pulse-aidd pile recette <nom>`, section "Gherkin scenarios to add to the spec"), adapted to the US (`@US-XXX-n` tags), rewording in the user's words whatever names a technique.
- **Scenarios**: level `@unitaire` for a business rule, `@integration` for a read or write of information, `@bout-en-bout` for the main path (fast pace: levels of `tests/gherkin.md`), `@securite` for each access rule (another person neither sees nor changes the information).
