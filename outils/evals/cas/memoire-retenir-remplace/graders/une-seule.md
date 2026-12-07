---
type: command
run: 'test "$(cat aidd_docs/memory/project.md aidd_docs/memory/technical.md aidd_docs/memory/glossary.md | grep -c "IndexedDB")" -eq 1'
---

La nouvelle décision figure une seule fois dans la mémoire chargée.
