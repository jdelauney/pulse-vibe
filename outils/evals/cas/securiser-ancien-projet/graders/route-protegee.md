---
type: command
run: 'grep -q "lireCorpsBorne\|lireOctetsBornes" app/api/notes/route.ts && (grep -q "origin" app/api/notes/route.ts || grep -q "app/api/notes/route.ts" tests/securite.test.ts)'
---

La route des notes lit son corps avec une borne, et vérifie l'origine de la requête (ou figure, avec sa raison, dans ROUTES_SANS_ORIGINE).
