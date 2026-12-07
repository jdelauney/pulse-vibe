---
type: command
run: 'cat aidd_docs/memory/project.md aidd_docs/memory/technical.md aidd_docs/memory/glossary.md > /tmp/memoire-chargee.txt && grep -q "lien secret" /tmp/memoire-chargee.txt && grep -q "échappé" /tmp/memoire-chargee.txt && grep -q "service extérieur" /tmp/memoire-chargee.txt'
---

Les trois règles de sécurité restent dans la mémoire chargée.
