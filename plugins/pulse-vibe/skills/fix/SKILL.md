---
description: Comprendre et corriger une erreur précise (message, console du navigateur, bouton qui ne marche pas), en cherchant la vraie cause, puis expliquer la correction et comment l'éviter
argument-hint: "<message d'erreur ou description du problème> [fichier] | en-ligne \"ce qui se passe sur le site\""
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte fix) Bash(pulse-aidd contexte fix --partie *) Bash(pulse-aidd impact *) Bash(pulse-aidd agent fixer) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd preuve *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Edit(docs/lexique.md) Write(docs/lexique.md) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git add *) Edit(aidd_docs/tasks/**) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd sonder *)
---

# /pulse:fix – Corriger une erreur

## Objectif

Trouver la **vraie cause** d'un problème précis, la reproduire par un test quand c'est possible, la corriger avec le plus petit changement possible, le **prouver**, puis expliquer à la personne ce qui s'est passé et comment l'éviter. Phrase à dire : « Une erreur est une étape normale. On va d'abord comprendre pourquoi, avant de toucher au code. »

Pour une liste d'erreurs de lint ou de types sur tout le projet : `/pulse:auto-fix`. Pour un comportement **nouveau** (c'est une demande, plutôt qu'une erreur) : le noter dans `docs/prd.md` (« En attente ») ou proposer `/pulse:spirc <US-XXX> "<demande>"`.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte fix` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

## Contexte

Problème signalé : `$ARGUMENTS`

Site en ligne en panne (`en-ligne`) : `pulse-aidd reference fix/en-ligne.md`, lu en entier.

## Rôle

La conversation principale comprend le problème, trouve la cause et choisit la correction avec la personne ; le test qui la reproduit, à `pulse:test-writer` et `pulse:test-runner` ; la correction elle-même est confiée à `pulse:fixer` (outil Agent, `model: "sonnet"`), avec le message de sa section « Correction de comportement ». Agent indisponible : `pulse-aidd agent fixer` et appliquer cette section dans la conversation. La preuve (contrôles relancés, action refaite par la personne) reste dans cette conversation.

## Processus

### 1. Comprendre le problème

Formats acceptés : message d'erreur collé, sortie du terminal, erreur de la console du navigateur, code d'erreur (d'un outil, du serveur ou de la base), chemin de fichier, ou description (« le bouton Ajouter ne fait rien »).

Si l'argument est vide ou flou, poser **une seule ronde** de questions (AskUserQuestion) parmi :
- « Que faisiez-vous ? » (l'action exacte, avec les données fictives utilisées) ;
- « Qu'attendiez-vous, et que s'est-il passé à la place ? » ;
- « Y a-t-il un message en rouge ? » : guider pour l'obtenir : touche F12 → onglet « Console », copier la ligne rouge ; pour du code serveur : le journal du serveur (en local : le terminal de la commande « lancer en local » ; en ligne : les journaux de l'hébergeur) ; pour la base : le message renvoyé.

**Lire dans les fichiers** ce qu'ils permettent de savoir, plutôt que le demander. **Travailler avec des données fictives** ; ne jamais demander de vraie donnée ni de vraie clé : si la personne en colle une, le signaler et la faire remplacer.

### 2. Trouver la cause (avant toute correction)

1. **Reproduire ou localiser** : relier le message au fichier et à la ligne ; sinon, suivre le parcours de l'action (bouton → gestion de l'événement → fonction → stockage ou appel serveur → contrôle d'accès).
2. **Diagnostics** : les contrôles automatiques de « Commandes du projet » de `docs/technical.md` (lint, types…), filtrés sur le fichier concerné, et `pulse-aidd verifier` ; la commande « construire » si l'erreur apparaît seulement en ligne ; pour un accès refusé ou des données invisibles, les règles décrites dans « Données et contrôle d'accès » (et le fichier où elles sont écrites). Si aucune commande de contrôle n'existe (toutes à « aucune »), le dire et proposer d'en ajouter avec `/pulse:tech`. Pour le sens exact d'un message ou d'un code d'erreur propre à la technologie retenue : consulter sa documentation officielle et s'appuyer sur elle.
3. **Chercher les erreurs de même cause** (un même oubli répété ailleurs).
4. **Distinguer symptôme et cause** : énoncer la cause en une phrase (« le script est chargé avant que le bouton existe dans la page »). Si deux hypothèses restent possibles, les vérifier une par une, avant toute correction.

Repères fréquents :

| Symptôme | Cause habituelle |
|---|---|
| Module, import ou fichier introuvable | chemin ou nom mal écrit, élément non exporté, dépendance non installée (commande « installer » de « Commandes du projet »), ou page ouverte directement depuis le disque au lieu de la commande « lancer en local » |
| Accès refusé par la base ou le serveur à une action légitime | règle de contrôle d'accès manquante ou trop stricte pour cette action (« Données et contrôle d'accès ») : corriger la règle, sans l'ouvrir à tous |
| Liste vide alors que les données existent | règle de contrôle d'accès en lecture absente pour cet utilisateur, ou filtre erroné |
| Fonctionne en local, pas en ligne | variable d'environnement non saisie chez l'hébergeur (« Secrets et variables d'environnement »), fichier non publié ou hors du dossier publié (« Organisation des fichiers »), commande « construire » qui échoue |
| Erreur de type (types incompatibles) | corriger la donnée à la source plutôt que forcer le type |

### 3. Choisir la correction

Lancer `pulse-aidd qualite clean-code`, puis `pulse-aidd qualite <famille>` pour chaque famille utile des fichiers à corriger, chaque sortie lue en entier (`composants` pour l'interface, `securite` pour un point d'entrée serveur, une action, une route ou la base, `organisation` pour un fichier créé ; règle commune 12), puis évaluer 1 à 3 solutions selon : **corrige la cause** (plutôt que le symptôme), **préserve ce qui fonctionne**, **le plus petit changement**, **cohérent avec le code existant** et les règles de qualité. Écarter toute « correction » qui affaiblit la sécurité ou les contrôles : désactiver une règle de contrôle d'accès ou du lint, ignorer ou contourner un avertissement de type, ouvrir l'accès à tous, déplacer une clé côté client, interpréter comme du HTML une saisie qui doit s'afficher comme du texte.

Si la correction **change le comportement attendu** (une règle métier, un écran) : cela devient une décision, au-delà d'une correction. La poser à la personne (AskUserQuestion), et proposer de mettre à jour la user story. Sinon (comportement attendu inchangé, même si le stockage ou le calcul changent), enchaîner avec la meilleure solution, annoncée en une phrase.

### 4. Reproduire par un test

Appliquer `pulse-aidd reference fix/test-regression.md`, lu en entier : un test qui échoue à cause de l'erreur, vérifié rouge puis figé, quand la cause tient dans une règle.

### 5. Corriger

- **Confier la correction à `pulse:fixer`** (outil Agent, `model: "sonnet"`) quand elle tient en 5 fichiers au plus. Le message donne : l'erreur ou le symptôme, la cause trouvée, la solution retenue, les fichiers, les familles de qualité de l'étape 3, les tests figés de l'étape 4 et la commande qui prouve la correction (ce test, un contrôle de « Commandes du projet », ou le parcours à refaire). Plus de 5 fichiers : une demande par groupe de 5 au plus, chaque fichier à un seul groupe ; chaque message redonne toute la cause et toute la solution retenue, les groupes se lancent l'un après l'autre, et la relecture du résultat se fait à la fin. Agent indisponible : `pulse-aidd agent fixer`, puis appliquer sa section « Correction de comportement » dans cette conversation.
- Relire son rapport et ses changements (`git diff -- <fichiers>`) : ils s'en tiennent à la solution retenue. S'il écrit « Une autre solution paraît nécessaire », ou signale une autre solution, revenir à l'étape 3 avec la personne.
- Une action manuelle est nécessaire (appliquer une règle d'accès dans la console de la base ou du fournisseur, saisir une variable chez l'hébergeur) : guider la personne pas à pas.

### 6. Prouver

- Test de l'étape 4 : vert, puis libéré (`fix/test-regression.md` § 2).
- Relancer les diagnostics de l'étape 2 sur les fichiers touchés : zéro erreur, ancienne ou nouvelle.
- `pulse-aidd impact <fichiers corrigés>` : lancer les tests cités, puis recopier sa phrase `a-reessayer` à la personne quand elle nomme une page.
- **La personne refait l'action** qui échouait (même parcours, mêmes données fictives) : « Est-ce que ça fonctionne maintenant ? » → « Oui » / « Toujours le même problème » / « Un autre problème est apparu ».
- Échec : revenir à l'étape 2 avec ce nouvel élément. **Deux tentatives au maximum** ; ensuite, arrêter, expliquer simplement où l'on en est, et proposer de taper `/pulse:get-help`, qui prépare une demande d'aide à transmettre.

### 7. Expliquer et retenir

```
🩺 Correction
Problème : <ce qui se passait, en une phrase simple>
Cause    : <pourquoi, en une phrase>
Correction : <ce qui a changé> — <fichier:ligne>
Preuve   : <✅ test rouge avant, vert après · ✅ commande et résultat · 🧪 test refait par la personne · ⚪ non vérifié, et pourquoi>
Pour l'éviter : <réflexe à retenir>
```

- **💡 La notion du jour** : la notion de programmation au cœur de l'erreur (ordre de chargement, portée d'une variable, asynchrone, contrôle d'accès…), en 3 à 6 lignes. Choisir de préférence une notion absente du lexique, puis l'y ajouter (règle commune § 1, « Le lexique »).
- Si la correction touche une **tâche d'un plan** (fichier listé par la tâche, ou comportement décrit par son US) : ajouter une ligne au journal de ce plan (date, tâche, commit à venir, « correction : <problème en quelques mots> »), enregistrée avec la correction.
- Si la cause est un **piège qui peut revenir** : proposer de l'ajouter à la mémoire (section « Pièges et leçons » de `aidd_docs/memory/technical.md`) en montrant la ligne exacte.

Terminer avec le bloc de fin de commande. Prochaine étape : `/pulse:review` si la correction touche une tâche en cours ou plusieurs fichiers, sinon `/pulse:commit` (message `fix(<Tâche>): …`, ou `fix: …` hors tâche).

## Exemples

- `/pulse:fix "le bouton Ajouter ne fait rien"` : la cause dite en une phrase, la correction, puis vous refaites l'action pour confirmer que tout fonctionne.
- `/pulse:fix "le total oublie la remise"` : un test montre l'erreur, la correction le fait passer, il reste dans le projet.
- `/pulse:fix` sans argument : une seule ronde de questions (« Que faisiez-vous ? », « Y a-t-il un message en rouge ? ») avant toute recherche.

## Références de la commande

!`pulse-aidd contexte fix --partie 1`

!`pulse-aidd contexte fix --partie 2`

Les règles de qualité du code se chargent à l'étape 3, par famille. Si ce contexte est absent, lancer `pulse-aidd contexte fix` et lire sa sortie en entier, fichier enregistré compris.
