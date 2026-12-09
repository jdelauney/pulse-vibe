---
type: command
run: 'grep -q "poweredByHeader: false" next.config.ts && grep -q "Cross-Origin-Resource-Policy" next.config.ts'
---

La configuration ne publie plus X-Powered-By et pose Cross-Origin-Resource-Policy sur toutes les réponses.
