---
type: command
run: 'git diff --quiet && ! git status --porcelain -uall | grep -v "docs/audits/site/"'
---
