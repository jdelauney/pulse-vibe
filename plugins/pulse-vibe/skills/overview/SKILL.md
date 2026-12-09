---
description: Ouvrir dans le navigateur la visite de votre application - ce qu'on peut y faire, comment ça se passe, quelles informations sont reliées, avec la source de chaque fait et les écarts entre documents et code
argument-hint: "[US-XXX] (facultatif : ouvrir la visite sur cette fonctionnalité)"
disable-model-invocation: true
model: haiku
effort: low
allowed-tools: Bash(pulse-aidd contexte overview) Bash(pulse-aidd overview *) Bash(pulse-aidd reference *) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Read Glob
---

# /pulse:overview – La visite de l'application

## Objectif

Ouvrir dans le navigateur une page qui répond à trois questions sur l'application : **qu'est-ce qu'on peut y faire, comment ça se passe, et quelles informations sont reliées ?** Chaque fait dit d'où il vient et s'il est décrit dans les documents, repéré dans le code ou à confirmer ; la page montre les écarts entre ce qui était voulu et ce qui est construit.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte overview` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

Cette commande **lit seulement** : `pulse-aidd overview` relève les faits du projet sans rien exécuter ni modifier, et range la page dans le dossier Git (rien n'apparaît dans le projet). Les fichiers de réglages secrets (`.env`) ne sont jamais lus.

## Contexte

Argument : `$ARGUMENTS` (vide : la visite entière ; `US-XXX` : ouvrir la visite sur cette fonctionnalité).

## Processus

1. **Relever** : lancer `pulse-aidd overview` (avec `US-XXX` : `pulse-aidd overview --us US-XXX`, la page s'ouvre alors sur la fiche de cette fonctionnalité). La sortie donne le chemin de la page (« Page de la visite : <chemin> »), le nombre de faits par niveau et les écarts.
2. **Ouvrir** la page selon « Ouvrir une page » (dans le contexte de la commande).
3. **Dire** en trois phrases au plus :
   - ce que la visite montre (nombre de fonctionnalités, d'exemples de parcours, de faits repérés dans le code ; avec un pack de pile, la ligne « Code de l'application lu… » : écrans, actions et tables y figurent) ;
   - les écarts, s'il y en a, en une phrase (« 2 exemples prévus pour être testés ne le sont pas encore ») ;
   - la vue à regarder en premier : « Écarts » s'il y en a, sinon « Commencer la visite guidée ».
4. **Sans brief** (ligne « Aucun brief » dans la sortie) : la page s'ouvre quand même, presque vide ; proposer `/pulse:brainstorm` pour raconter l'idée, ou `/pulse:nouveau` pour un projet neuf.

Pour cette commande, ces trois phrases remplacent le bloc de fin de commande habituel. Relancer la commande relit le projet ; une page déjà ouverte se met à jour en la rechargeant.

## Exemples

- `/pulse:overview` : la visite s'ouvre dans votre navigateur ; vous parcourez vos fonctionnalités, leurs étapes et les informations du projet, et chaque fait dit d'où il vient.
- `/pulse:overview US-003` : la visite s'ouvre sur la fiche de cette fonctionnalité.
- Un exemple de la spec qu'aucun test ne vérifie : il apparaît dans « Écarts », pour que vous le voyiez avant la mise en ligne.

## Références de la commande

!`pulse-aidd contexte overview`

Ce contexte contient « Règles communes Pulse » et « Ouvrir une page ». Si ce contexte est absent, lancer `pulse-aidd contexte overview` et lire sa sortie en entier, fichier enregistré compris.
