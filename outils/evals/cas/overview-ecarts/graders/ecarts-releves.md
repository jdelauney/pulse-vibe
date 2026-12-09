---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const e=require(require(\"path\").resolve(process.argv[1])).elements.filter((x)=>x.details&&x.details.ecart).map((x)=>x.id+\" \"+x.details.ecart);process.exit(e.includes(\"scenario:US-001-1 non-repere\")&&e.some((x)=>/^test:US-009-1@.* non-decrit$/.test(x))?0:1)" "$V/inventaire.json"'
---

L'inventaire relève les deux écarts : un exemple de US-001 prévu pour un test qu'aucun test ne cite, et un test qui cite un exemple inconnu (US-009).
