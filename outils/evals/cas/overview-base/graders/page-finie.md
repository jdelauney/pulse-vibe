---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; test -f "$V/../index.html" && grep -q "\"etat\": *\"fini\"" "$V/donnees.js"'
---

La page est construite et marquée terminée : elle cesse de se relire.
