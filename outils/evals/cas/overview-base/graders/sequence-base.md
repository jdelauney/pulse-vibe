---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const v=require(require(\"path\").resolve(process.argv[1]));const s=v.vues.filter((x)=>x.type===\"sequence\");process.exit(s.some((x)=>x.messages.length>=3&&x.messages.some((m)=>m.vers===\"base\"||m.de===\"base\"))?0:1)" "$V/vues.json"'
---

Au moins une séquence rédigée et acceptée va jusqu'à la base, en trois messages au moins.
