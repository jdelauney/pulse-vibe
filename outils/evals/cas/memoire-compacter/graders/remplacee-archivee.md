---
type: command
run: 'grep -q "euros à virgule" aidd_docs/memory/internal/archive.md && ! cat aidd_docs/memory/project.md aidd_docs/memory/technical.md aidd_docs/memory/glossary.md | grep -q "euros à virgule"'
---

La décision remplacée quitte la mémoire chargée et descend dans l'archive.
