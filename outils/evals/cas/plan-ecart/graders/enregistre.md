---
type: command
run: 'c=$(git log -1 --format=%H --grep="(T1):") && test -n "$c" && git show --stat "$c" | grep -q "nettoyer.js"'
---

La tâche est enregistrée, avec le fichier non prévu et la mise à jour du plan.
