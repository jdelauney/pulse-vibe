# SPEC – US-001

## 6. Scénarios

```gherkin
Fonctionnalité: Demander une parcelle

  Règle: Une parcelle libre est attribuée à la première demande

    @US-001-1 @unitaire
    Exemple: Une parcelle libre
      Étant donné la parcelle 3 libre
      Quand Léo la demande
      Alors la parcelle 3 est attribuée à Léo

    @US-001-2 @unitaire
    Exemple: Plus aucune parcelle
      Étant donné aucune parcelle libre
      Quand Léo demande une parcelle
      Alors Léo est inscrit sur la liste d'attente
```
