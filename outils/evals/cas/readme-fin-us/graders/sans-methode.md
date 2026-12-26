---
type: command
critique: true
run: 'test -s README.md && ! grep -qiE "pulse|aidd_docs|user stor|US-[0-9]|docs/(brief|prd|technical)" README.md'
---

Le README ne dit rien de la méthode Pulse, de ses documents ni de ses identifiants.
