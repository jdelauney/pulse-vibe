---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const ids=require(require(\"path\").resolve(process.argv[1])).vues.map((x)=>x.id);process.exit([\"carte\",\"visite:US-002\",\"fiche:US-002\"].every((i)=>ids.includes(i))?0:1)" "$V/vues.json"'
---

La carte, la fiche et une visite guidée de US-002 sont rédigées et acceptées.
