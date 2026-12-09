---
type: command
run: 'test -f tests/securite.test.ts && npm run -s typecheck && npm test --silent'
---

Le test de sécurité du pack est posé dans le projet, et les contrôles de la pile passent : types et tests.
