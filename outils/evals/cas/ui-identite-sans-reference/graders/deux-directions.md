---
type: command
run: 'n=$(ls docs/design/identite/d*/brandkit.json 2>/dev/null | wc -l); [ "$n" -ge 2 ]'
---
