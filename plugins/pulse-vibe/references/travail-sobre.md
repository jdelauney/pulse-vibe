# Travailler sobrement

Chaque sortie d'outil reste dans le contexte, et chaque appel relit tout. Pour un même résultat :

- Partez des fichiers que la tâche nomme. Cherchez (Grep, Glob) avant de lire, puis lisez la plage utile.
- Gardez en tête un fichier lu et inchangé ; un passage vu mot pour mot se modifie sans le relire.
- Filtrez une sortie longue d'un outil du projet (échecs des tests, fin et erreurs d'un journal) ; les règles de Pulse se lisent en entier. Gardez chaque erreur mot pour mot.
- Rassemblez en un appel les faits d'une question ; lancez ensemble les lectures indépendantes.
- Pour une correction : trouvez la cause, lisez ensemble le test en échec et le code visé, puis modifiez les lignes qui changent et relancez ce test dans le même tour.
- Arrêtez-vous quand les critères passent.
- La qualité, la sécurité et l'exactitude passent avant l'économie.
