# SPEC – US-001

```gherkin
Fonctionnalité: Réserver
  Règle: Une place libre suffit

    @US-001-1 @unitaire
    Exemple: Place libre
      Étant donné une place libre
      Quand Camille réserve
      Alors sa place est confirmée

    @US-001-3 @bout-en-bout
    Exemple: Un scénario sans critère
      Étant donné un créneau
      Quand Camille réserve deux fois
      Alors une seule place est prise

    Exemple: Un scénario sans étiquette
      Étant donné rien
      Quand rien
      Alors rien
```
