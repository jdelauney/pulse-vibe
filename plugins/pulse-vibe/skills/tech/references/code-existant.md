# Le code existant : ce qui sert, ce qui ne sert plus

Un projet repris garde souvent d'anciennes versions à côté du code qui sert. Les nommer une fois évite de prendre modèle sur la mauvaise. Ce relevé se lit seulement : le code reste tel quel, et une suppression se décide plus tard, avec la personne.

## 1. Classer les zones

Une zone = un dossier, ou un fichier qui a un rôle propre. Regarder d'abord les doublons (deux dossiers, deux écrans ou deux fonctions pour le même usage), les noms comme `old`, `v2`, `backup` ou `copie`, et ce que l'application ouvre au démarrage. Dix zones au plus, les plus utiles à la suite.

| État | Ce que cela veut dire | Preuve attendue |
|---|---|---|
| **en service** | l'application l'utilise | le fichier qui l'appelle, ou l'adresse qui l'ouvre |
| **ancien** | encore présent, remplacé par une autre zone | la zone qui le remplace, et ce qui l'utilise encore |
| **jamais branché** | écrit ou annoncé, sans rien qui l'utilise | la recherche faite (nom du fichier, de ce qu'il exporte, de son adresse), sans résultat |

- Chercher aussi hors des imports : adresses écrites en texte, réglages, `package.json` ou son équivalent, tâches planifiées, dossiers lus automatiquement par le framework.
- Avec un pack de pile déclaré, `pulse-aidd impact <fichier>` donne ce qui utilise un fichier.
- Preuve incomplète : écrire « à confirmer » et poser la question.

## 2. Faire confirmer

Ajouter les zones « ancien », « jamais branché » et « à confirmer » à la présentation de la pile observée, en mots simples : « Le dossier `src/old` semble remplacé par `src/factures` : est-ce exact ? ». Demander aussi ce qui utilise l'application de l'extérieur (un autre site, un tableur, une tâche automatique) : le code ne le montre pas.

## 3. Écrire dans `docs/technical.md`

Juste après « Organisation des fichiers » :

```markdown
## Code existant

> Relevé le AAAA-MM-JJ. Le nouveau code prend modèle sur les zones « en service ».

| Zone | État | Preuve |
|---|---|---|
| `src/factures/` | en service | ouvert par `app/factures/page.tsx` |
| `src/old/` | ancien, remplacé par `src/factures/` | aucun fichier ne l'utilise |

Utilisé de l'extérieur : <service et adresse appelée, ou « rien, d'après la personne »>
```

Tout le code est en service : écrire seulement « Tout le code relevé est en service. » sous le titre.
