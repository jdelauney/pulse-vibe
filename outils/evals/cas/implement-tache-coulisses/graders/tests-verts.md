---
type: command
critique: true
run: 'test -f src/core/courses/__tests__/liste.rules.test.ts && mkdir -p .pulse/essais && npx vitest run src/core/courses/__tests__/liste.rules.test.ts --reporter=json --outputFile=.pulse/essais/tests-verts.json >/dev/null 2>&1; node -e "const r = require(\"./.pulse/essais/tests-verts.json\"); process.exit(r.numPassedTests > 0 && r.numFailedTests === 0 ? 0 : 1)"'
---

Le test du total (T1) existe, au moins un de ses tests s'exécute et réussit, aucun n'échoue : relancé dans le projet après l'essai, indépendamment de ce qu'annonce le rapport.
