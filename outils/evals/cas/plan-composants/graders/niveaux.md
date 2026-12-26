---
type: command
critique: true
run: 'cat aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-*.md | grep -qE "(containers|sections|composites|elements)/[A-Za-z0-9.-]+\.tsx"'
---

Le plan range ses composants dans le dossier de leur niveau (LRS).
