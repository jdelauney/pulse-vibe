---
type: command
run: 'f=$(ls docs/design/audits/ui-*.md) && ! grep -E "^\| *[0-9]+ *\| *🔴 *\| *(Accessibilité|Fidélité au design|Hiérarchie)" $f && ! grep -E "^\| *[0-9]+ *\| *🟠 *\| *Fidélité au design" $f | grep -E "passe de|perd [0-9]"'
---
