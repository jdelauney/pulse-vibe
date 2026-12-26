---
description: Démarrer vite - en une seule conversation, l'idée, les écrans, l'apparence et les contraintes deviennent le brief, le PRD et les user stories ; puis l'identité visuelle et les choix techniques, jusqu'à la première US prête à réaliser
argument-hint: "[votre idée en une phrase | vos documents]"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd nouveau *) Bash(pulse-aidd verifier-brief) Bash(git --version) Bash(node --version) Bash(git config user.name) Bash(git config user.email) Bash(git config --global user.name *) Bash(git config --global user.email *) Bash(git init *) Bash(git add *) Bash(git commit -m *) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte nouveau) Bash(pulse-aidd contexte nouveau --partie *) Bash(pulse-aidd contexte tech) Bash(pulse-aidd contexte ui) Bash(pulse-aidd etape cicd --sans-communes) Bash(pulse-aidd etape commit --sans-communes) Bash(pulse-aidd etape deploy --sans-communes) Bash(pulse-aidd etape tech --sans-communes) Bash(pulse-aidd etape ui --sans-noyau) Bash(pulse-aidd etape ui --sans-communes) Bash(pulse-aidd agent designer) Bash(pulse-aidd agent ui-critic) Bash(pulse-aidd reference *) Bash(pulse-aidd verifier-spec *) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd comparer *) Bash(pulse-aidd identite *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd piles) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd sonder *) Bash(pulse-aidd travail-fini) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd maquettes verifier *) Bash(pulse-aidd maquettes capturer *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd textes verifier *) Bash(pulse-aidd contraste *) Bash(pulse-aidd brandkit *) Bash(pulse-aidd guide) Bash(pulse-aidd etape pr --sans-communes) Read Glob Grep Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Bash(git status *) Write(docs/brief.md) Edit(docs/brief.md) Write(docs/prd.md) Edit(docs/prd.md) Write(docs/user-stories.md) Edit(docs/user-stories.md) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(git diff *) Bash(git log *) Bash(git remote -v) Bash(git remote get-url *) Bash(git fetch origin) Bash(pulse-aidd revue *) Write(docs/technical.md) Edit(docs/technical.md) Edit(./CLAUDE.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Write(docs/design.md) Edit(docs/design.md) Write(docs/design/**) Edit(docs/design/**) Bash(pulse-aidd copies) Bash(pulse-aidd etape auto-fix --sans-noyau) Bash(pulse-aidd etape fix --sans-noyau) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd autorisations --bac-a-sable) Edit(./README.md)
---

# /pulse:nouveau – Démarrer vite

## Objectif

Amener la personne, dans une seule conversation, d'une idée à une première user story prête à réaliser, avec les **mêmes documents** que le parcours complet (brief, PRD, user stories, choix techniques, identité visuelle). Phrase à dire : « On va droit au but : quatre blocs de questions, un seul écran de validation, puis on choisit l'apparence et les outils. Vous pourrez tout affiner ensuite. »

La rapidité vient du regroupement des questions et des déductions que Pulse fait lui-même ; les décisions restent celles de la personne.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte nouveau` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande. Appliquer aussi « Penser avant d'écrire » et les « Règles de la mémoire projet » (chargés en fin de fichier, dans « Références de la commande ») pendant toute la commande.

## Contexte

Idée de départ (facultative), ou des documents à lire : `$ARGUMENTS`

### Prérequis

- `CLAUDE.md` Pulse absent, dans un dossier vide ou presque : vérifier `git --version` et `node --version` (l'un manque, ou Node.js sous 22.19 : proposer `/pulse:init`, qui guide l'installation, et s'arrêter), puis lancer `pulse-aidd reference preparer-projet.md` et l'appliquer, l'idée de l'argument reprise telle quelle. Du code présent, ou `CLAUDE.md` sans Pulse : proposer `/pulse:init` et s'arrêter.
- `docs/brief.md`, `docs/prd.md` ou `docs/user-stories.md` existent déjà : le projet a commencé. Proposer (AskUserQuestion) « Reprendre là où en est le projet : tapez `/pulse:init` (Recommandé) » / « Repartir de zéro (les documents existants sont remplacés) ». Sur la première réponse, rendre la main. Remplacer seulement avec cet accord explicite.
- `aidd_docs/tasks/in-progress.md` concerne `/pulse:nouveau` (ou son ancien nom `/pulse:express`) : proposer de reprendre à l'étape notée.
- **Documents de départ** (en argument, ou `docs/depart/`) : appliquer `pulse-aidd reference documents-depart.md` ; demander seulement le reste.

## Processus

### 1. Annoncer le parcours

Afficher la liste, puis la mettre à jour (⬜ → ✅) à la fin de chaque bloc :

```
⬜ L'idée          pour qui, quel problème, comment on fait aujourd'hui
⬜ Les écrans      ce qu'on voit et ce qu'on fait sur chaque écran
⬜ L'apparence     l'impression que l'outil doit donner
⬜ Les contraintes données personnelles, échéance, être trouvé
⬜ Validation      un seul écran récapitulatif
⬜ Identité        2 apparences à comparer, vous choisissez
⬜ Outils          les choix techniques
```

### 2. Les quatre blocs

Pour chaque bloc : poser ses questions, puis reformuler en 2 lignes (« ✔ Compris : … ») et faire confirmer. Les questions clés suivent « Penser avant d'écrire » (réponse libre, exemples d'autres métiers) ; les autres passent par AskUserQuestion, en rondes de 4 au plus. Une question déjà tranchée par l'argument ou par une réponse précédente se cite au lieu de se reposer.

1. **L'idée** (questions clés) : pour qui est l'outil ; quel problème il règle et comment la personne s'y prend aujourd'hui ; ce qui lui ferait dire « ça m'aide vraiment ».
2. **Les écrans** : proposer une liste d'écrans déduite de l'idée ; la personne ajoute, retire, renomme. Pour chaque écran principal : ce qu'on y voit, ce qu'on y fait. **Noter chaque action** (réserver, payer, envoyer, se connecter, déposer un fichier…) : c'est la source des déductions de l'étape 3. Demander s'il existe un espace réservé (administration, compte client).
3. **L'apparence** : la personnalité de l'outil en 3 mots (réponses proposées concrètes, réponse libre possible) ; 1 à 3 outils ou sites dont la personne aime l'allure. Codes couleur et polices viendront à l'étape 6.
4. **Les contraintes** : données personnelles ou sensibles ; échéance ; **être trouvé** (sur Google ou par les assistants IA : par qui, avec quels mots ; ou outil interne).

Avant de rendre la main sur une question clé ou une ronde, écrire `aidd_docs/tasks/in-progress.md` (règle commune 16), puis poser la question : une question en texte s'écrit en entier dans le dernier message (règle commune 5).

### 3. Déduire (sans rien afficher)

À partir des quatre blocs, Pulse déduit lui-même :

- **Le MVP** (MoSCoW) : le parcours le plus court qui règle le problème principal = **Indispensable** ; le reste en Essentiel, Optionnel ou « En attente ».
- **Les groupes et les US** (« Les règles des user stories », chargées dans « Références de la commande »), avec un **parcours utilisateur** et un **ordre de réalisation**.
- **Les besoins techniques**, à partir des actions notées : comptes ou espace réservé → connexion ; réservation, commande, fiche, contenu géré → données partagées ; paiement → service de paiement, en mode test ; dépôt de fichiers → stockage ; e-mails ou confirmations → service d'e-mail ; plusieurs langues → traduction. Seulement ce que la personne a décrit : une mesure d'audience, par exemple, attend une demande explicite.

Une ambiguïté qui change le périmètre (paiement unique ou abonnement ? une seule personne ou une équipe ?) : poser **une seule** question ciblée.

### 4. Un seul écran de validation

La phrase de synthèse, Pulse l'écrit lui-même à partir des quatre blocs (pour qui, quel problème, ce que l'outil change), avec les mots de la personne ; une phrase déjà donnée par l'argument ou les documents de départ se reprend telle quelle. La personne la corrige sur l'écran de validation, comme le reste.

```
Votre projet en un coup d'œil

En une phrase : …                                   (écrite par Pulse avec vos mots)
Pour qui      : …
Le problème   : …
Première version : US-001 … · US-002 … · US-003 …   (Indispensables, dans l'ordre du parcours)
Ensuite       : US-004 … · US-005 …               (Essentielles, Optionnelles)
Groupes       : « … », …
Il faudra     : connexion · données partagées · e-mails …   (déduit de vos réponses)
Vos contraintes : …                                 (données personnelles, échéance, être trouvé)
Proposé par Pulse : …                               (ce que vous n'avez pas dit vous-même)
À confirmer   : …                                   (ce que nous supposons sans l'avoir vérifié ; « rien » s'il n'y en a pas)
```

Demander (AskUserQuestion) : « Valider (Recommandé) » / « Modifier quelque chose ». Modifier : appliquer la demande, puis remontrer l'écran.

### 5. Écrire les documents

Avec les modèles (en fin de fichier), en appliquant « Qui a décidé quoi » (`raisonnement.md` § 5) :

- `docs/brief.md` (blocs 1 et 2) et `aidd_docs/memory/glossary.md` (les mots du métier employés par la personne) ;
- `docs/prd.md` : objectifs, utilisateurs, MVP en MoSCoW, contraintes (bloc 4), risques ;
- `docs/user-stories.md` (référentiel ; au moment de l'écrire, lancer `pulse-aidd modele user-stories.md`) et un fichier `aidd_docs/tasks/<epic>/US-XXX-<nom>.md` par US ; si la mémoire projet indique un outil de ticketing, les tickets aussi (« Ticketing » des règles des user stories) ;
- les réponses du bloc 3 dans la section « Décisions prises » du brief, sur une ligne « Apparence souhaitée : <3 mots> ; références : … », pour l'étape 6.

Les lignes « À confirmer » vont dans « Hypothèses à vérifier » du brief. Lancer `pulse-aidd verifier-brief` : chaque constat se dit en une phrase, avec sa conséquence ; puis, s'il y en a, demander (AskUserQuestion) « Compléter maintenant (Recommandé) » / « Continuer, on verra plus tard ». Continuer : noter ces points dans les « Questions ouvertes » du brief.

Dans le bloc `pulse_profil` de `CLAUDE.md`, écrire « - **Rythme** : rapide » (ajouter la ligne si elle manque), et le dire en une phrase : « J'ai réglé la réalisation sur le rythme rapide : l'essentiel des tests, et un seul test complet par vous à la fin de chaque user story. Dites « rythme complet » si vous voulez tout le détail. »

Lancer `pulse-aidd memoire`, puis `pulse-aidd travail-fini`.

### 6. L'identité visuelle

Annoncer : « Maintenant, l'apparence : vous allez en voir deux et choisir. » Lancer `pulse-aidd etape ui --sans-noyau`, puis appliquer la section « identite » avec **2 directions** (au lieu de 2 ou 3), hors son bloc de fin de commande ; l'entretien de l'étape 2 de « identite » part des réponses du bloc 3 et pose seulement ce qui manque. Le code n'existe pas encore : l'étape suivante y applique l'identité.

### 7. Les outils (choix techniques)

Annoncer : « Dernière étape : les outils. » Lancer `pulse-aidd etape tech --sans-communes` et appliquer sa section « Processus » à l'identique, hors son bloc de fin de commande. Les besoins de l'étape 3 répondent d'office aux questions de la démarche : poser seulement les questions restantes.

### Fin

Résumé en 4 lignes : ce qui entre dans la première version, l'apparence choisie, la pile retenue, ce qui reste à faire par la personne (comptes à créer, mise en ligne).

Terminer avec le bloc de fin de commande. Prochaine étape : `/pulse:spirc version` (specs et plans de toute la première version préparés ensemble, puis réalisés à la suite), ou `/pulse:spirc <première US Indispensable du parcours>` pour une seule US ; à défaut, une fois le plan écrit, `/pulse:implement <US-XXX> <tâche>` pour la réaliser pas à pas. Proposer de faire `/clear` avant : la conversation repartira légère.

## Exemples

- `/pulse:nouveau "un carnet de commandes pour ma boulangerie"` : dans un dossier vide, il est préparé d'abord ; puis quatre séries de questions, un seul écran récapitulatif à valider, et le choix de l'apparence et des outils.
- `/pulse:nouveau docs/depart/` : vos documents (cahier des charges, maquettes) sont lus d'abord ; seules les questions sans réponse vous sont posées.
- `/pulse:nouveau` dans un projet déjà commencé : la proposition de reprendre là où il en est avec `/pulse:init`, ou de repartir de zéro avec votre accord.

## Références de la commande

!`pulse-aidd contexte nouveau --partie 1`

!`pulse-aidd contexte nouveau --partie 2`

Ce contexte contient aussi « Penser avant d'écrire », « Règles de la mémoire projet », « Les règles des user stories », « Modèle : docs/brief.md », « Modèle : docs/prd.md », « Modèle : aidd_docs/tasks/<epic>/US-XXX-<nom>.md », « Modèle : aidd_docs/memory/glossary.md » et « Modèle : travail en cours » ; la référence des documents de départ (`pulse-aidd reference documents-depart.md`) se lance à l'étape qui la cite. Si ce contexte est absent, lancer `pulse-aidd contexte nouveau` et lire sa sortie en entier, fichier enregistré compris.
