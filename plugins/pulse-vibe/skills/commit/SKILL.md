---
description: Enregistrer une version dans Git - un sujet par commit, message clair, après contrôle des secrets ; option push pour l'envoyer
argument-hint: "[push] [\"message\"] (facultatifs)"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte commit --partie *) Bash(pulse-aidd etape pr --sans-communes) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(git status *) Bash(git diff *) Bash(git add *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(git commit -m *) Bash(git log *) Bash(git rev-parse *) Bash(git branch --show-current) Bash(git branch --list *) Bash(git branch -r *) Bash(git branch --merged*) Bash(git symbolic-ref *) Bash(git switch -c *) Bash(git switch feat/*) Bash(git switch main) Bash(git switch master) Bash(gh auth status*) Bash(gh pr view*) Bash(gh pr create --draft *) Bash(gh pr ready*) Bash(glab auth status*) Bash(glab mr view*) Bash(glab mr create --draft *) Bash(glab mr update --ready*) Bash(git worktree list*) Bash(git worktree add *) Bash(git merge --abort) EnterWorktree ExitWorktree Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Bash(git remote -v) Bash(git remote get-url *) Bash(git fetch origin) Bash(pulse-aidd revue *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier-plan *) Edit(./README.md)
---

# /pulse:commit – Enregistrer une version

## Objectif

Enregistrer l'état actuel du projet dans l'historique Git. Une phrase d'explication : « Un commit est une photo datée de votre projet, avec une légende. On peut toujours revenir à une photo précédente, avec `/pulse:annuler`. »

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte commit` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

Appliquer aussi les « Conventions Git » (chargées en fin de fichier, dans « Références de la commande ») pendant toute la commande.

## Contexte

Arguments : `$ARGUMENTS` — si le **premier mot** est `push`, envoyer la branche après le commit ; le reste, s'il y en a, est le message proposé par la personne. Placé ailleurs, le mot `push` fait partie du message : `/pulse:commit "ajoute le bouton push"` enregistre sans envoyer.

Identifiant de cette session : `${CLAUDE_SESSION_ID}` (à passer à `pulse-aidd sessions` si l'on sort d'un worktree).

### Prérequis

- Le dossier doit être un dépôt Git (`git rev-parse --is-inside-work-tree`). Sinon, proposer `/pulse:init`.
- Il doit y avoir des modifications (`git status --short`). Sinon, dire que tout est déjà enregistré (avec `push` : proposer d'envoyer seulement, si des commits restent à envoyer).

## Processus

### 1. Contrôles de sécurité

- `.gitignore` existe et exclut le fichier local de secrets (celui de « Secrets et variables d'environnement » de `docs/technical.md`, `.env` sinon). Sinon, et seulement dans ce cas, lancer `pulse-aidd modele gitignore.template` et en ajouter les lignes, en expliquant pourquoi.
- Les fichiers d'environnement locaux restent hors de `git status` (seul `.env.example` peut y figurer).

Le contrôle des clés et des règles du projet se fait à l'enregistrement (étape 6). S'il refuse, expliquer pourquoi c'est une protection, corriger, puis recommencer.

### 2. Vérifier que la tâche a été relue et testée

Ce contrôle porte sur les tâches `[~]` des plans (`aidd_docs/tasks/*/PLAN-SPEC-US-*.md`) concernées par ce commit : celles dont les fichiers en font partie (sujets triés au § 3 ; appelé par `/pulse:spirc` : la tâche en cours). Pour chacune, lancer `pulse-aidd revue <Tn>` (plusieurs tâches : `pulse-aidd revue T3 T4`) et suivre sa ligne `reprendre` :

- `commit` : la tâche est relue, vérifiée et testée par la personne (ou son test est reporté au test groupé du mode autonome) : continuer. En rythme complet : `pulse-aidd preuve etat --exiger suite` (filet limité noté au journal du plan : sans `--exiger suite`, sauf pour la dernière tâche de l'US hors `/pulse:spirc` ; `--exiger construction` quand « Construire » existe et que la tâche touche une page, une route ou la configuration). ✅ à jour : continuer ; périmée, aucune ou portée insuffisante : la relance indiquée, une fois (outil Bash : `timeout` 600000, ou en arrière-plan si elle le dit) ; ❌ : s'arrêter, dire les échecs et proposer de taper `/pulse:review <Tn>`.
- `examen` (aucun rapport), appelé par `/pulse:spirc` en rythme rapide : continuer ; toute l'US sera relue à la fin, la remarque du journal vaut « rythme rapide · relecture de l'US à la fin ».
- `examen` (aucun rapport), dans les autres cas : demander (AskUserQuestion) : « Cette tâche attend encore sa relecture. » → « Lancer la relecture d'abord (Recommandé) » / « Enregistrer quand même ». Dans le premier cas, s'arrêter et proposer de taper `/pulse:review <Tn>`. Dans le second, la ligne de journal de la tâche porte la remarque « enregistrée sans relecture, à la demande de la personne ».
- `test` : la relecture est faite, le test par la personne manque encore. Enregistrer seulement une tâche testée : s'arrêter, le dire en une phrase (« Votre test de T3 manque encore : c'est lui qui confirme que la tâche fonctionne. ») et proposer de taper `/pulse:review <Tn>`, qui reprend directement au test.
- `correction` ou `aide` : le dernier rapport n'est pas validé (constats à corriger, ou test non concluant). S'arrêter, le dire en une phrase, et proposer de taper `/pulse:review <Tn>` (`/pulse:get-help` pour `aide`).
- `aucune` (la tâche n'est dans aucun plan) : le dire et demander de quelle tâche il s'agit.

Un commit sans tâche concernée (`docs:`, `chore:`, la mémoire, une correction sans rapport avec la tâche) s'enregistre toujours : une tâche `[~]` qui attend encore son test est seulement signalée en une ligne (« T3 attend encore votre test. »).

### 3. Trier les modifications par sujet

Lire `git status --short` et `git diff --stat` (et `git diff --cached --stat` pour ce qui est déjà préparé), puis regrouper les fichiers par sujet (Conventions Git § 1) : la tâche en cours (fichiers listés par la tâche et ceux qu'elle a créés), la mémoire du projet, un autre changement sans rapport…

- **Un seul sujet** : continuer avec ces fichiers.
- **Plusieurs sujets** : les montrer en quelques lignes (sujet → fichiers) et proposer un commit par sujet (AskUserQuestion : « Un commit par sujet (Recommandé) » / « Tout dans un seul commit » / « Seulement la tâche, le reste plus tard »). Traiter ensuite les sujets **un par un** : étapes 4 à 6 pour chacun.
- La personne a déjà préparé des fichiers (`git add`) : les respecter, et demander avant d'en ajouter d'autres.
- Un fichier modifié inexpliqué (par la tâche comme par la personne) : le signaler et le laisser de côté par défaut.
- **Appelé par `/pulse:spirc`** (une tâche à la fois) : le sujet est la tâche. Enregistrer ses fichiers (plus ceux de la mémoire acceptés pour ce commit) directement ; signaler en une ligne les autres fichiers laissés de côté.

### 4. Préparer le message

Suivre « Le message » des Conventions Git : `<type>(<Tâche>): <description>`, impératif, minuscules, sans point final, 72 caractères au plus ; un corps qui dit **pourquoi** seulement si la raison est peu évidente ; `Réf. : <US>` quand la tâche se rattache à une US (lue dans son plan ou sa spec). Expliquer les types la première fois.

Hors tâche en cours, omettre la parenthèse ou mettre une zone courte. Si la personne a proposé un message, partir du sien et l'ajuster à la convention en le lui disant.

### 5. Mettre à jour le plan

Pour chaque tâche `[~]` concernée par ce commit, lancer d'abord `pulse-aidd verifier-plan <US-XXX> --apres <Tn>` : chaque écart justifié (fichier modifié non prévu, fichier prévu intact) s'écrit dans la ligne « Fichiers » de la tâche et dans la remarque du journal (« écart : … ») ; un écart sans raison se signale à la personne avant d'enregistrer. Puis la faire passer à `[x]` dans son plan (`aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md`) et ajouter une ligne au tableau « Journal » de ce plan (date, tâche, message, remarque). La remarque suit « Garder la trace » des règles de réalisation : mode autonome (lu dans la ligne `Mode` du rapport), test reporté ou non concluant, constats laissés sans correction, relecture absente. Le plan fait partie des fichiers de ce commit.

**Dernière tâche du plan** : compléter `README.md` (`pulse-aidd reference readme-projet.md`, § 5), dans ce commit.

**Fichiers restés sans raison** : ensuite `pulse-aidd menage`. Chaque `a-confirmer` (apparu pendant la réalisation, hors du plan) reste hors du commit ; une seule question pour tous (AskUserQuestion, fichiers nommés et ce qu'ils semblent être) : « Les mettre de côté, récupérables 7 jours (Recommandé) » (`pulse-aidd menage ecarter <fichiers>`) / « Les garder » (`pulse-aidd menage garder <fichiers>`), « Les garder » recommandé si `cite-par` dépasse 0. En mode autonome, elle attend le test groupé.

### 6. Enregistrer

- Montrer les fichiers de ce commit et le message.
- `git add <fichiers du sujet>` (nommer chaque fichier, plutôt que `git add -A`, tant que d'autres sujets restent), puis `pulse-aidd verifier --index` (clés et règles du projet dans les fichiers préparés ; un ❌ suit « Quand un contrôle refuse le commit »), puis `git commit` avec le message (corps et `Réf.` compris), sous la forme `git commit -m "<sujet>" -m "<corps>"`.
- **Commit refusé par un contrôle** : appliquer « Quand un contrôle refuse le commit » des Conventions Git (correction mécanique dans les fichiers de ce commit, 3 essais au plus, sinon s'arrêter et expliquer ; jamais `--no-verify`).
- Afficher `git log --oneline -3` et expliquer la première ligne (identifiant court + message).

### 7. Envoyer

- **Commit d'une tâche** : appliquer « 2. Envoyer après chaque tâche enregistrée » de la référence « L'envoi du travail », selon la ligne « Envoi » de son plan. Si un dépôt distant existe et que cette ligne vaut encore « à choisir » : appliquer d'abord son § 1 (le choix est écrit dans le plan et enregistré au commit suivant ; en mode PR, sur la branche principale, les commits non envoyés se déplacent sur la branche de l'US comme le prévoit l'étape **pr**, section B.1).
- **Autre commit** (documents, mémoire…) : envoyer seulement avec `push`.
- Branche courante : `git branch --show-current`. Dépôt distant absent (`git remote -v` vide) : garder le commit en local ; avec `push`, proposer `/pulse:init` pour en relier un (ou `/pulse:deploy`).
- Annoncer en une phrase : « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met votre travail sur le dépôt distant. » Puis `git push` (première fois pour cette branche : `git push -u origin <branche>`). Envoi refusé : Conventions Git § 4.
- Envoi sur la branche principale d'un site déjà en ligne (« Adresses » de `CLAUDE.md`) : l'annonce dit aussi qu'il met le site à jour si le déploiement automatique est en place (règle commune 17) ; hors d'une boucle de `/pulse:spirc` ou de `/pulse:implement`, proposer ensuite `/pulse:deploy`, qui vérifie la nouvelle version en ligne.

### 8. Compte rendu

En deux lignes : identifiant court et message de chaque commit, nombre de fichiers, corrections faites après un refus, résultat de l'envoi (« envoyé sur `<branche>` » ou « resté en local »).

### Suite

- S'il reste des tâches dans le plan : prochaine étape recommandée `/pulse:spirc <US-XXX>` (elle enchaîne la suite du plan), ou, pour la faire pas à pas, `/pulse:implement <US-XXX> <tâche suivante>`.
- Si ce commit termine le plan hors de `/pulse:spirc` (tâches menées une à une) : la sécurité se contrôle une fois, maintenant ; prochaine étape recommandée `/pulse:security` (audit de sécurité), puis la suite ci-dessous.
- Si le plan est terminé et que son « Envoi » est **version parallèle** (ou **PR**, dans un plan plus ancien) : appliquer « 3. Fin du plan, en mode PR » de la référence « L'envoi du travail ». Plan terminé sur une **branche de travail** autre que la branche principale : prochaine étape `/pulse:pr`, pour proposer la fusion.
- Si le plan est terminé et que des US attendent encore leur spec : prochaine étape `/pulse:spec <US-XXX suivante du parcours>`.
- Si toutes les US Indispensables (le MVP) sont terminées, si la tâche suivante est « Mettre en ligne… », ou si le plan est terminé et envoyé sur la branche principale d'un site en ligne : prochaine étape `/pulse:deploy` (vérification en ligne).
- Si le commit a été fait **dans un worktree** (`git rev-parse --git-dir` différent de `git rev-parse --git-common-dir`) et que le plan de l'US est terminé : appliquer « 3. Terminer : rassembler le travail » de la référence worktree (`pulse-aidd reference worktree-dossier.md`).
- Si le site est déjà en ligne et que cette version reste en local : prochaine étape `/pulse:deploy` (il envoie, puis vérifie la version en ligne).

Terminer avec le bloc de fin de commande.

## Exemples

- `/pulse:commit` : vos modifications triées par sujet et le message proposé ; la version enregistrée apparaît ensuite avec son identifiant court.
- `/pulse:commit push` : la même chose, puis l'envoi sur le dépôt distant, après votre accord.
- `/pulse:commit` pour une tâche que vous n'avez pas encore testée : la commande s'arrête et propose `/pulse:review T3`, qui reprend à votre test.

## Références de la commande

!`pulse-aidd contexte commit --partie 1`

!`pulse-aidd contexte commit --partie 2`

Ce contexte contient aussi « Conventions Git » et « L'envoi du travail » ; le modèle `.gitignore` (`pulse-aidd modele gitignore.template`) et la suite de la référence worktree (`pulse-aidd reference worktree-dossier.md`) se lancent à leur étape. Si ce contexte est absent, lancer `pulse-aidd contexte commit` et lire sa sortie en entier, fichier enregistré compris.
