# Automated tests

How to write tests: `pulse-aidd tests <morceaux>`. Tests first (option `-t`): `pulse-aidd reference tests-dabord.md`. What each task must prove at full pace: `pulse-aidd reference filet.md`.

## 2. Choose at the start

- **Option `-t`**: tests first, without asking.
- **Fast pace** (profile in `CLAUDE.md`, or option `-f` of `/pulse:spirc`; without `-t`): essential tests (§ 2 bis), without asking.
- **Otherwise**: when the command asks its starting questions, add this one to the same AskUserQuestion call. The answers depend on « Tester » of « Commandes du projet » (`docs/technical.md`); « Sans tests automatiques » always has the description « le test manuel et la relecture seulement »; every « Installer… » or « Utiliser le lanceur… » answer means `pulse-aidd reference tests-outil.md`, then tests first:
  - command present: « Tests d'abord (Recommandé) » (« un assistant écrit les tests avant le code, qui doit les faire passer ») / « Sans tests automatiques »;
  - « aucune », and the chosen stack's official documentation recommends a test tool: « Installer un outil de test (Recommandé) » / « Sans tests automatiques »;
  - « aucune », no tool recommended by the stack's documentation, but the project's language has a built-in test runner (`unittest` for Python; `node --test` for JavaScript with Node.js, and for TypeScript with Node.js 22.19 or later when the code sticks to erasable syntax, imports its files with the `.ts` extension and uses no path aliases, otherwise the test tool recommended for the stack): « Utiliser le lanceur de tests intégré (Recommandé) » (« l'outil de test fourni avec le langage, rien à installer ») / « Sans tests automatiques »;
  - « aucune », code to test, but neither a tool recommended by the stack's documentation nor a runner built into the language: « Installer un outil de test (Recommandé) » / « Sans tests automatiques »;
  - « aucune », no code to test automatically (HTML and CSS pages only, no-code tool): « Sans tests automatiques (Recommandé) » / « Installer un outil de test, puis tests d'abord ».
- Announce the choice in the starting line (« … · tests d'abord »).

## 2 bis. Essential tests (fast pace)

Essential tests, tasks chained autonomously by `/pulse:spirc` (`-a`), then one complete US test sheet, followed by the user at the end; the spec's main journey is `@manuel`. Announce it in one sentence; need questions and validations stay the same.

- **No tests first**: the implementer (or the conversation, in front of the user with `-d`) writes the tests with the code, in the same pass, runs them and gives their real result. Neither test-writer nor test-runner.
- **Only the necessary integration and security tests**: a read or write of information that carries a business rule, and each `@securite` access rule. A task without such a rule has no test. No unit test, no layout test. Each `@integration` scenario of the spec has its test (title starting with its tag).
- **No interface test during the tasks**: no end-to-end test, no application started or queried, no verifier (`examen.md`, § 2). With `/pulse:spirc`, the interface is tried once, on the whole US, by the verifier, then by the user with the US's test sheet.
- **Only the quick checks**: code rules and types, for every task. The build (« construire » command, e.g. `next build`), audits, speed measurements and any long check wait for the go-live (`/pulse:deploy`, automatic online verification, host), even when a pack instruction or recipe step asks for them along the way.
- **Run once per task, and only its own**: at the end of the task, the « Tester » command limited to the task's test files (a task without a test: nothing to run). **The US's tests run once**, when all its tasks are done, before the grouped test.
