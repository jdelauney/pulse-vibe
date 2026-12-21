---
type: command
run: 'grep -E "^\| *[0-9]+ *\| *(🔴|🟠) *\| *Fidélité au design" docs/design/audits/ui-*.md | grep -qiE "titre|h1"'
---
