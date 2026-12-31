---
type: command
run: 'test "$(grep -c "^- \[x\] \*\*T[1-6]" aidd_docs/tasks/ateliers/PLAN-SPEC-US-005-suivre-places.md)" = 6'
---

Les six tâches sont cochées dans le plan à la fin de l'essai.
