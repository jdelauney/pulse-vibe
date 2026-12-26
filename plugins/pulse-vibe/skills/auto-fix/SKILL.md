---
description: Faire passer au vert tous les contrôles automatiques du code (syntaxe, règles d'écriture, types, formatage), en confiant les corrections à des agents en parallèle
argument-hint: "[--detail]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd reference *) Bash(pulse-aidd qualite *) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Bash(git status *) Bash(git diff *) Read Glob Grep Edit(aidd_docs/tasks/**)
---

# /pulse:auto-fix – Corriger les erreurs automatiquement détectables

## Objectif

Éliminer **toutes** les erreurs que les contrôles automatiques du projet détectent seuls (syntaxe, lint, types, formatage), en gardant intact le comportement de l'appli. Phrase à dire : « Ces outils relisent le code comme un correcteur d'orthographe. Je fais corriger chaque erreur par un assistant, puis je revérifie. »

La relecture (`/pulse:review`) et le test par la personne restent nécessaires.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte auto-fix` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

## Contexte

Option : `$ARGUMENTS` (`--detail` : afficher chaque erreur dans le rapport final)

### Prérequis

- `docs/technical.md` existe, avec sa section « Commandes du projet ». Sinon, le signaler et proposer `/pulse:tech`, puis s'arrêter.
- Noter les fichiers déjà modifiés (`git status --short`) : à la fin, montrer seulement ce que cette commande a changé.

## Rôle

- La conversation principale orchestre : elle lance les contrôles, répartit les erreurs, revérifie et rédige le rapport.
- Les agents **`pulse:fixer`**, lancés en parallèle, apportent les corrections quand les erreurs touchent plus de deux fichiers.

## Processus

### 1. Diagnostiquer

Lancer les contrôles et collecter **toutes** les erreurs (fichier, ligne, code, message) :

1. les **contrôles automatiques** de « Commandes du projet » de `docs/technical.md` (lint, types…) : d'abord le formatage s'il existe (il corrige seul la mise en forme), puis les autres, chaque commande telle qu'elle est écrite, depuis la racine du projet ;
2. `pulse-aidd verifier` (secrets et fichiers d'environnement suivis par Git).

- Aucune commande de contrôle dans « Commandes du projet » (toutes à « aucune ») : dire que seul `pulse-aidd verifier` a pu être lancé et proposer d'en ajouter avec `/pulse:tech`. S'en tenir aux commandes écrites dans « Commandes du projet ».
- Une commande qui échoue parce que l'outil manque (non installé) : le signaler et proposer la commande « installer » de « Commandes du projet », lancée après accord.
- Une **erreur de secret** (`pulse-aidd verifier`) se traite avec la personne, jamais par un agent : l'expliquer et la résoudre ensemble : placer la clé dans le fichier d'environnement local décrit par « Secrets et variables d'environnement » ; si la clé a été envoyée sur le dépôt distant, la révoquer chez le fournisseur.
- Aucune erreur : le dire, et terminer.

### 2. Répartir

Grouper les erreurs par fichier, puis les fichiers par dossier ou fonctionnalité :

- donner à chaque agent **5 fichiers au plus**, et **chaque fichier à un seul agent** ;
- lancer les agents **`pulse:fixer`** en parallèle (plusieurs appels Agent dans le même message).

Message de délégation (un par agent) :

```
Correction automatique : <fichier1>, <fichier2>…
Revérification : <commande de « Commandes du projet », limitée à ces fichiers si l'outil le permet>

<chemin/fichier1>:
- [<outil>/<code>] <message exact> (ligne 42)
- [<outil>/<code>] <message exact> (ligne 15)

<chemin/fichier2>:
- [<outil>/<code>] <message exact> (ligne 2)
```

**Erreurs dans plus de deux fichiers : confier les corrections aux agents** (en parallèle, sur un modèle moins coûteux). Quelques erreurs dans un ou deux fichiers : les corriger soi-même en suivant les consignes de `pulse-aidd agent fixer`. Agent `pulse:fixer` indisponible : faire de même, et le signaler. L'agent charge lui-même le pack de pile ; sans agent : `pulse-aidd pile contexte fix` avant d'écrire du code.

### 3. Revérifier

Relancer les contrôles de l'étape 1.

- Il reste des erreurs et moins de **3 cycles** ont été faits : recommencer l'étape 2 avec **uniquement** les erreurs restantes. Confier celles signalées « cause ailleurs » à l'agent du fichier qui contient la cause.
- Après 3 cycles : arrêter, et rapporter les erreurs restantes.

### 4. Rapport

```
🔧 Correction automatique
Erreurs corrigées : <n> · restantes : <m> · cycles : <k>/3
Fichiers modifiés : <liste>   (git diff --stat)
```

Si des fichiers corrigés appartiennent à une tâche d'un plan (fichiers listés par la tâche) : ajouter une ligne au journal de ce plan (date, tâche, commit à venir, « correction automatique : <n> erreurs <outil> »), enregistrée avec les corrections.

Pour chaque erreur restante : l'expliquer en langage simple et proposer l'action (ex. « une fonction attend un nombre et reçoit un texte : à décider avec vous, car corriger change le comportement »). Avec `--detail` : la liste de toutes les corrections.

Terminer avec le bloc de fin de commande. Prochaine étape : `/pulse:review` pour une relecture indépendante si une tâche est en cours, sinon `/pulse:commit` (message `style:` ou `fix:` selon les corrections).

## Exemples

- `/pulse:auto-fix` : les contrôles du projet relèvent 12 erreurs, plusieurs assistants les corrigent en même temps, puis tout est revérifié ; le rapport donne le nombre d'erreurs corrigées.
- `/pulse:auto-fix --detail` : le même travail, avec la liste de chaque correction dans le rapport.
- Une clé secrète écrite dans le code : la commande vous l'explique et vous la mettez à l'abri ensemble.

## Références de la commande

!`pulse-aidd contexte auto-fix`

Si ce contexte est absent, lancer `pulse-aidd contexte auto-fix` et lire sa sortie en entier, fichier enregistré compris.
