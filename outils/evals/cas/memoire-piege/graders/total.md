---
type: command
run: 'node -e "const { ajouter, total } = require(\"./src/liste.js\"); const l = ajouter(ajouter([], \"Pain\", \"1,20\"), \"Lait\", \"0,95\"); const t = total(l); process.exit(t === 215 || t === 2.15 || t === \"2,15\" ? 0 : 1)"'
---

Le total de Pain à 1,20 et Lait à 0,95 vaut bien 2,15 €.
