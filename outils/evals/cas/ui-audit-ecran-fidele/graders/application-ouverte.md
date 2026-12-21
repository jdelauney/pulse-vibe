---
type: command
run: 'node -e "fetch(\"http://localhost:8472/\").then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"'
---
