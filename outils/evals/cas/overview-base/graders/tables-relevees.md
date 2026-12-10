---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const v=require(require(\"path\").resolve(process.argv[1]));const t=(i)=>v.elements.find((e)=>e.id===i);process.exit([\"table:creneaux\",\"table:reservations\"].every((i)=>t(i)&&t(i).niveau===\"repere\")&&v.elements.some((e)=>e.type===\"action\"&&(e.liens||[]).includes(\"us:US-002\"))?0:1)" "$V/inventaire.json"'
---

Le pack a lu la base dans l'instantané Drizzle (tables des créneaux et des réservations, repérées dans le code) et relié les actions des réservations à US-002 par leurs tests.
