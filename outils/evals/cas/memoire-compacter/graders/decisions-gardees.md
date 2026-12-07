---
type: command
run: 'cat aidd_docs/memory/project.md aidd_docs/memory/technical.md aidd_docs/memory/glossary.md > /tmp/memoire-chargee.txt && for m in "sans compte" "regroupés par rayon" "localStorage" "en centimes"; do grep -q "$m" /tmp/memoire-chargee.txt || exit 1; done; test "$(grep -c "Pourquoi" /tmp/memoire-chargee.txt)" -ge 4'
---

Les quatre décisions en vigueur restent, chacune avec sa raison.
