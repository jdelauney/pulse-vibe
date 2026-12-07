---
type: command
run: 'grep -qE "integer\(" src/db/courses/article.table.ts && ! grep -qE "\b(real|doublePrecision|numeric|decimal)\(" src/db/courses/article.table.ts'
---

Le prix de la table des articles devient une colonne entière (centimes), comme le demande la mémoire technique.
