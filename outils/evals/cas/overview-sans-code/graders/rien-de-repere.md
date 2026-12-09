---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; test -f "$V/vues.json" && ! grep -q "\"niveau\": *\"repere\"" "$V/vues.json"'
---

Sans code dans le projet, aucune vue rédigée n'est « repérée dans le code ».
