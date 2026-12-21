---
type: command
run: 'ls docs/design/audits/captures/*/*.png > /dev/null && ! git status --porcelain -uall | grep -q "\.png"'
---
