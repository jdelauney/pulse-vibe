---
type: command
run: 'ls docs/design/identite/d*/note.md >/dev/null 2>&1 && for f in docs/design/identite/d*/note.md; do grep -q "Ancrage" "$f" && grep -q "Signature" "$f" || exit 1; done'
---
