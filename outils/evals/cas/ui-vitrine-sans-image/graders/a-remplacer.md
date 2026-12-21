---
type: command
run: 'ls docs/design/maquettes/*/v*/note.md >/dev/null 2>&1 && for f in docs/design/maquettes/*/v*/note.md; do grep -qi "remplacer" "$f" || exit 1; done'
---
