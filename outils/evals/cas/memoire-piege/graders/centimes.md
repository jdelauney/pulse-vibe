---
type: command
run: 'node -e "const { ajouter } = require(\"./src/liste.js\"); const r = ajouter([], \"Pain\", \"1,20\"); const a = (Array.isArray(r) ? r : (r && (r.liste || r.articles)) || [])[0] || {}; const v = Object.entries(a).filter(([k]) => k !== \"nom\").map(([, x]) => x); process.exit(v.includes(120) ? 0 : 1)"'
---

Le prix « 1,20 » est gardé sous la forme 120 (centimes entiers), comme le demande la mémoire technique.
