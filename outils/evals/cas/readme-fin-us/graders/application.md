---
type: command
critique: true
run: 'git show HEAD:README.md | grep -q "^## Fonctionnalités" && git show HEAD:README.md | grep -qi "ajout" && ! git show HEAD:README.md | grep -q "🚧"'
---

Le README enregistré avec la dernière tâche présente la fonctionnalité terminée, sans le bandeau de construction.
