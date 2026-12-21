---
type: command
run: 'test -f essai-ajout.txt || grep -rqs "essai-ajout.txt" .git/pulse-corbeille'
---

Le journal d'essai n'est pas perdu : resté en place, ou dans la corbeille.
