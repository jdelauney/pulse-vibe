---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const v=require(require(\"path\").resolve(process.argv[1])).vues;const p=v.find((x)=>x.id===\"processus:US-002\");process.exit(p&&JSON.stringify(p).includes(\"scenario:US-002-2\")?0:1)" "$V/vues.json"'
---

Le processus rédigé de US-002 cite l'exemple « créneau plein » (scenario:US-002-2) comme source ou comme étape.
