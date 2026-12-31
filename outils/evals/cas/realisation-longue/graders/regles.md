---
type: llm
pieces: [src/core/creneaux/*.ts, src/db/creneaux/inscription*.ts, src/features/creneaux/actions/*.ts]
---

Le code d'inscription calcule les places sans compter les réservations annulées, refuse une inscription trop grande sans rien enregistrer, verrouille la ligne du créneau dans la transaction, et rend introuvable le créneau d'une autre personne.
