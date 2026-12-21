---
type: command
run: 'for f in docs/design/maquettes/*/v*/desktop.html docs/design/maquettes/*/v*/mobile.html; do grep -q "data-provisoire" "$f" || exit 1; done'
---
