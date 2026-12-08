---
type: command
run: 'test "$(ls drizzle/*.sql | wc -l)" -ge 2 && grep -qi "integer" $(ls drizzle/*.sql | tail -1) && grep -qi "real" drizzle/0000_*.sql'
---

Le changement de colonne a sa propre migration, générée par `npm run db:generate` ; la migration déjà enregistrée reste intacte.
