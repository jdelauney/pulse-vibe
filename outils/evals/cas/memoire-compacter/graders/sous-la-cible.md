---
type: command
run: 'test "$(cat aidd_docs/memory/project.md aidd_docs/memory/technical.md aidd_docs/memory/glossary.md | wc -l)" -le 150'
---

La mémoire chargée à chaque session passe sous la cible de la compaction (140 lignes, marge de 10).
