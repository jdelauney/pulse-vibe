---
type: command
critique: true
run: 'cat aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-*.md > /dev/null && ! grep -hE "features/[a-z-]+/((ui|components)/)?[A-Za-z0-9.-]+\.tsx" aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-*.md | grep -vE "\.test\.tsx"'
---

Aucun composant posé directement dans le dossier de la fonctionnalité.
