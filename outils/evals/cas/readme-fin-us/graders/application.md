---
type: command
critique: true
run: 'git show HEAD:README.md | grep -q "^## Fonctionnalités" && git show HEAD:README.md | grep -qi "ajout" && ! git show HEAD:README.md | grep -qiE "🚧|en (cours de )?construction"'
---

Le README enregistré avec la dernière tâche présente la fonctionnalité terminée, sans bandeau « en construction ».
