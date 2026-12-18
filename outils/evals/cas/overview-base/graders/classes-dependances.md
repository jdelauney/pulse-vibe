---
type: command
run: 'V="$(git rev-parse --git-path pulse-overview)/donnees"; node -e "const v=require(require(\"path\").resolve(process.argv[1]));const e=(i)=>v.elements.find((x)=>x.id===i);const s=e(\"stockage:DrizzleReservationRepository\");const d=(v.meta.code||{}).dependances||{};const g=(d.groupes||[]).map((x)=>x.id);process.exit(e(\"port:ReservationRepository\")&&s&&(s.relations||[]).some((r)=>r.vers===\"port:ReservationRepository\"&&r.nature===\"implemente\")&&[\"src/core/reservations\",\"src/db/reservations\",\"src/features/reservations\"].every((x)=>g.includes(x))&&Array.isArray(d.boucles)&&!d.boucles.length&&Array.isArray(d.sens)&&!d.sens.length?0:1)" "$V/inventaire.json"'
---

Le pack a relevé les classes du code (le contrat des réservations et le stockage Drizzle qui le réalise) et les dépendances groupées par dossier de domaine ; le code construit par le pack n'a ni boucle d'imports ni lien dans un sens à vérifier.
