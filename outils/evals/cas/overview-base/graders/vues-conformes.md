---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; OV="$(dirname "$(command -v pulse-aidd)")/../scripts/overview"; test -f "$V/vues.json" && node "$OV/vues.js" --verifier "$V/vues.json"'
---

Les vues rédigées gardées par Pulse sont conformes : chaque élément a son niveau et des sources vérifiées, « repéré » seulement avec une source dans le code.
