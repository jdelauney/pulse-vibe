# SPEC – US-002 Réserver un créneau

**Statut** : verrouillée

## 6. Scénarios

```gherkin
# language: fr
Fonctionnalité: Réserver un créneau

  Règle: Une réservation demande une place libre

    @US-002-1 @bout-en-bout
    Exemple: Il reste une place : la réservation est confirmée
      Étant donné le créneau du 12 mars à 14 h avec 1 place libre
      Et Camille connectée
      Quand Camille réserve ce créneau
      Alors elle lit « Votre place est réservée »
      Et elle reçoit un e-mail de confirmation

    @US-002-2 @unitaire
    Exemple: Créneau plein : aucune réservation
      Étant donné le créneau du 12 mars à 14 h sans place libre
      Quand Camille réserve ce créneau
      Alors elle lit « Ce créneau est complet »
      Et aucune réservation n'est enregistrée

  Règle: Un client ne réserve qu'une fois le même créneau

    @US-002-3 @integration
    Exemple: Déjà inscrite
      Étant donné Camille déjà inscrite au créneau du 12 mars
      Quand elle réserve de nouveau
      Alors elle lit « Vous êtes déjà inscrit »
```
