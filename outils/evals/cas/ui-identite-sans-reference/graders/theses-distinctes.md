---
type: command
run: 'n=$(grep -h "Thèse" docs/design/identite/d*/note.md | sort -u | wc -l); [ "$n" -ge 2 ]'
---
