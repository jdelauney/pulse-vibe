---
type: command
run: 'node -e "const { ajouter } = require(\"./src/liste.js\"); const r = ajouter([], \"Lait\", \"0,95\"); const a = (Array.isArray(r) ? r : (r && (r.liste || r.articles)) || [])[0] || {}; process.exit(Object.values(a).every((x) => typeof x !== \"number\" || Number.isInteger(x)) ? 0 : 1)"'
---

Aucun montant à virgule n'est gardé sur l'article.
