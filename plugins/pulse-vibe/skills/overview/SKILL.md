---
description: Ouvrir dans le navigateur la visite de votre application - ce qu'on peut y faire, comment ça se passe, quelles informations sont reliées, avec la source de chaque fait et les écarts entre documents et code
argument-hint: "[US-XXX | rapide] (facultatif : la visite sur cette fonctionnalité, ou sans les vues rédigées)"
disable-model-invocation: true
model: sonnet
effort: medium
allowed-tools: Bash(pulse-aidd contexte overview) Bash(pulse-aidd overview *) Bash(pulse-aidd reference *) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Write(aidd_docs/overview.brouillon.json) Read Glob
---

# /pulse:overview – La visite de l'application

## Objectif

Ouvrir dans le navigateur une page qui répond à trois questions sur l'application : **qu'est-ce qu'on peut y faire, comment ça se passe, et quelles informations sont reliées ?** Chaque fait dit d'où il vient et s'il est décrit dans les documents, repéré dans le code ou à confirmer ; la page montre les écarts entre ce qui était voulu et ce qui est construit.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte overview` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

Cette commande **lit seulement** : `pulse-aidd overview` relève les faits du projet sans rien exécuter ni modifier, et range la page dans le dossier Git (rien n'apparaît dans le projet). Le seul fichier écrit dans le projet est le brouillon `aidd_docs/overview.brouillon.json`, effacé par `pulse-aidd overview vues` dès sa lecture. Les fichiers de réglages secrets (`.env`) ne sont jamais lus.

Chaque phrase rédigée cite sa source : un identifiant du résumé ou une ligne du projet. La page n'affiche que ce que `pulse-aidd overview vues` a vérifié.

## Contexte

Argument : `$ARGUMENTS` (vide : la visite entière, vues rédigées pour toutes les fonctionnalités et toutes les actions, par lots ; `US-XXX` : la visite ouverte sur cette fonctionnalité, ses vues et les séquences de ses actions rédigées ; `rapide` : les faits seulement, sans rédaction).

## Processus

1. **Relever et ouvrir** : lancer `pulse-aidd overview --redaction` (avec `US-XXX` : ajouter `--us US-XXX` ; en mode `rapide` : sans `--redaction`), puis ouvrir la page selon « Ouvrir une page » (dans le contexte de la commande). La sortie donne le chemin (« Page de la visite : <chemin> »), le nombre de faits par niveau, les écarts et les vues rédigées à revoir. La page s'affiche tout de suite et se complète seule pendant la rédaction. En mode `rapide`, passer à l'étape 5.
2. **Résumé** : lancer `pulse-aidd overview collecter --pour-claude` (avec `US-XXX` : `--pour-claude US-XXX`). Il donne les faits à citer, les vues attendues de ce lot et, en dernière ligne, ce qui reste pour les lots suivants.
3. **Rédiger** : charger `pulse-aidd reference overview/redaction.md` (une fois), puis écrire `aidd_docs/overview.brouillon.json` avec toutes les vues attendues, chaque élément sourcé.
4. **Valider** : lancer `pulse-aidd overview vues`. Code 2 : corriger seulement les éléments refusés, en brouillon de reprise (`redaction.md`), et relancer ; deux reprises au plus, puis garder ce qui est accepté.
   **Lot suivant** : tant que le résumé annonce qu'il reste des vues, lancer `pulse-aidd overview construire --redaction` (la page se complète), puis reprendre à l'étape 2 avec `--suite` ajouté à la commande, et recommencer jusqu'à « c'est le dernier lot ». Tous les lots s'enchaînent sans question : la personne a demandé le rapport entier.
5. **Terminer** : lancer `pulse-aidd overview construire --fini` ; la page ouverte affiche les vues rédigées.
6. **Dire** en trois phrases au plus :
   - ce que la visite montre de nouveau (vues rédigées acceptées ; écrans, actions et tables lus dans le code, quel que soit son langage) ;
   - les écarts, s'il y en a, en une phrase (« 2 exemples prévus pour être testés ne le sont pas encore ») ;
   - la vue à regarder en premier : « Écarts » s'il y en a, sinon « Exploration guidée ».

Sans brief (ligne « Aucun brief » à l'étape 1) : la page s'ouvre quand même, presque vide ; passer à l'étape 5, puis proposer `/pulse:brainstorm` pour raconter l'idée, ou `/pulse:nouveau` pour un projet neuf.

Pour cette commande, ces trois phrases remplacent le bloc de fin de commande habituel. Relancer la commande relit le projet ; les vues rédigées dont les sources n'ont pas changé sont gardées, les autres sont marquées « à revoir » et réécrites.

## Exemples

- `/pulse:overview` : la visite s'ouvre dans votre navigateur ; vous parcourez vos fonctionnalités, leurs étapes et les informations du projet, et chaque fait dit d'où il vient.
- `/pulse:overview US-003` : la visite s'ouvre sur la fiche de cette fonctionnalité, et Pulse rédige ses vues détaillées, sans celles des autres.
- `/pulse:overview rapide` : la visite s'ouvre avec les faits relevés seulement, en quelques secondes.
- Un exemple de la spec qu'aucun test ne vérifie : il apparaît dans « Écarts », pour que vous le voyiez avant la mise en ligne.

## Références de la commande

!`pulse-aidd contexte overview`

Ce contexte contient « Règles communes Pulse » et « Ouvrir une page ». Pendant la rédaction : `pulse-aidd reference overview/redaction.md` (règles d'écriture, format du brouillon, exemples, refus). Si ce contexte est absent, lancer `pulse-aidd contexte overview` et lire sa sortie en entier, fichier enregistré compris.
