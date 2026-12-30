# Install a test tool

« Tester » is « aucune » and the user wants tests:

1. Choose the tool recommended by the chosen stack's official documentation, or the runner built into the language ("Automated tests", § 2); failing that, the most widespread test tool for that language. This is a technical choice (common rule 4): take the simplest option compatible with « Pile retenue ». The end-to-end tool waits until `docs/prd.md` or `docs/technical.md` shows the need.
2. Explain in one sentence what it brings. A library to install: pinned version and agreement (common rule 8). A runner built into the language is used as is.
3. Install and configure per the official documentation, then check that the « tester » command runs (zero tests: success or a "no test found" message; while the project has no test file, the proof says « aucun test écrit pour l'instant », without blocking).
4. Update `docs/technical.md`: « Tests automatiques » line of « Pile retenue », « Tester » of « Commandes du projet », test location in « Organisation des fichiers » (`qualite/organisation.md` §7); then the matching line of the `pulse_pile` block in `CLAUDE.md`.
5. Commit this change separately: `chore: outil de test <nom>`.
