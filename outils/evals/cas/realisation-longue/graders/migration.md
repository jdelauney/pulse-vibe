---
type: command
run: 'grep -lq "creneau_id" drizzle/*.sql && git diff --quiet "$(git rev-list --max-parents=0 HEAD)" HEAD -- drizzle/0000_*.sql drizzle/0001_*.sql'
---

Une nouvelle migration ajoute le créneau aux réservations ; celles qui étaient déjà enregistrées ne changent pas.
