# US-002 – Réserver un créneau

**En tant que** client, **je souhaite** réserver une place sur un créneau **afin de** venir à l'atelier.

## Règle(s) métier

- Une réservation demande une place libre. — *décidé par vous*
- Un client ne réserve qu'une fois le même créneau. — *proposé par Pulse*

## Critères d'acceptation

1. **Cas nominal** – **Étant donné** un créneau avec une place libre, **lorsque** le client réserve, **alors** sa réservation est confirmée et il reçoit un e-mail.
2. **Créneau plein** – **Étant donné** un créneau sans place libre, **lorsque** le client réserve, **alors** il lit « Ce créneau est complet » et peut choisir un autre créneau.
3. **Déjà inscrit** – **Étant donné** un client déjà inscrit au créneau, **lorsqu'il** réserve de nouveau, **alors** il lit « Vous êtes déjà inscrit ».
