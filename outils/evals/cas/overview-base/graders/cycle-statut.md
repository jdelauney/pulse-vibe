---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const v=require(require(\"path\").resolve(process.argv[1]));const c=v.vues.find((x)=>x.type===\"cycle\"&&/reservation/.test(x.objet||\"\"));process.exit(c&&c.etats.length>=2&&c.transitions.length>=1?0:1)" "$V/vues.json"'
---

Le cycle de vie d'une réservation est rédigé et accepté : au moins deux états et un passage de l'un à l'autre.
