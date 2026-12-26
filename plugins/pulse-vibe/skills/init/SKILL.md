---
description: Démarrer ou reprendre un projet Pulse - prépare le dossier (CLAUDE.md, mémoire, Git), montre où en est le projet et guide vers la prochaine étape, en boucle
argument-hint: "[nom du projet]"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd memoire --controle) Bash(pulse-aidd memoire --a-revoir) Bash(pulse-aidd contexte brainstorm) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte nouveau) Bash(pulse-aidd contexte init) Bash(pulse-aidd etat *) Bash(pulse-aidd contexte memory) Bash(pulse-aidd contexte tech) Bash(pulse-aidd contexte ui) Bash(pulse-aidd etape *) Bash(pulse-aidd agent designer) Bash(pulse-aidd agent memory-compactor) Bash(pulse-aidd agent ui-critic) Bash(pulse-aidd reference *) Bash(pulse-aidd copies) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd comparer *) Bash(pulse-aidd guide) Bash(pulse-aidd identite *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd nouveau *) Bash(pulse-aidd verifier-brief) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd piles) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd sonder *) Bash(pulse-aidd travail-fini *) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd maquettes verifier *) Bash(pulse-aidd maquettes capturer *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd textes verifier *) Bash(pulse-aidd contraste *) Bash(pulse-aidd brandkit *) Read Glob Grep Bash(git --version) Bash(node --version) Bash(git config user.name) Bash(git config user.email) Bash(git config --global user.name *) Bash(git config --global user.email *) Bash(git init *) Bash(git status *) Bash(git add *) Bash(git commit -m *) Bash(git rev-parse *) Bash(git log *) Bash(git remote -v) Bash(git remote get-url *) Bash(git branch --show-current) Bash(git branch --list *) Bash(git branch -r *) Bash(git branch --merged*) Bash(gh auth status*) Bash(glab auth status*) Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Write(docs/brief.md) Edit(docs/brief.md) Write(docs/prd.md) Edit(docs/prd.md) Write(docs/user-stories.md) Edit(docs/user-stories.md) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(git diff *) Bash(git fetch origin) Bash(pulse-aidd revue *) Edit(./CLAUDE.md) Write(docs/technical.md) Edit(docs/technical.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Write(docs/design.md) Edit(docs/design.md) Write(docs/design/**) Edit(docs/design/**) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd autorisations --bac-a-sable) Edit(./README.md)
---

# /pulse:init – Démarrer et se repérer

## Objectif

### Principe

Cette commande est le **point d'entrée** de la méthode, qu'on la lance dans un dossier vide, dans un projet existant ou au milieu du travail. Elle tourne en boucle :

```
lire l'état → décider la prochaine étape → montrer l'écran → agir sur la réponse → relire l'état …
```

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte init` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

Règles de la boucle :
- **Guider, en restant bref.** Un écran court, une seule action recommandée.
- **Citer uniquement de vraies commandes** `/pulse:*`, celles qui existent.
- **Attendre une réponse explicite** de la personne avant de lancer quoi que ce soit.
- **Travailler sur un état frais** : relire l'état après chaque action.

## Contexte

Argument reçu (nom du projet, facultatif) : `$ARGUMENTS`

Fichiers de cette commande : [assets/banniere.txt](assets/banniere.txt), [scripts/nouveau-projet.js](scripts/nouveau-projet.js).

## Processus

### 1. Lire l'état (sans rien afficher)

**Environnement** : `git --version`, `node --version`, `git config user.name`, `git config user.email`.

**État du projet** : lancer `pulse-aidd etat`. Il lit les fichiers du projet et Git, et répond en lignes « clé: valeur » : `prochaine` (la commande conseillée), `raison`, `regle`, au besoin `fondation` (ce qui reste à préparer), `attente`, `ancien` et `dossier` (une décision en attente), `aussi` (les alternatives utiles), `etapes` (l'avancement de la méthode) et `mvp` (tâches terminées des US Indispensables). `/pulse:status` affiche la même décision.

**Projet existant** : du code est présent (fichiers source, manifeste de dépendances, configuration d'outils, dans n'importe quel langage) sans `CLAUDE.md` Pulse : appliquer § 4 « Reprendre un projet existant », puis suivre le verdict de `pulse-aidd etat` (`/pulse:tech`, puis `/pulse:memory creer`). La pile s'observe dans le code plutôt que de la demander.

### 2. Décider (la première règle qui s'applique)

1. **Git absent** → s'arrêter : expliquer que Git enregistre l'historique des versions, donner https://git-scm.com/downloads. **Node.js absent, ou en version inférieure à 22.19** (`node --version`) → s'arrêter de la même façon : expliquer que Node.js fait tourner les garde-fous de Pulse (secrets, commandes risquées) et ses outils (vitesse, référencement), donner https://nodejs.org (version LTS, 22.19 ou plus), puis proposer de relancer `/pulse:init` une fois Node.js installé, après avoir **fermé puis relancé Claude Code** (pas seulement le terminal : Claude Code lit la liste des programmes installés à son démarrage).
2. **Sinon, appliquer le verdict de `pulse-aidd etat`** : la ligne `prochaine` est l'action recommandée, avec sa `raison` ; les lignes `aussi` donnent 1 ou 2 alternatives. Avec `ancien: oui`, demander d'abord si la décision en attente est toujours d'actualité ; sinon, l'effacer (`pulse-aidd travail-fini <dossier>`, avec la valeur de la ligne `dossier` ; sans cette ligne, `pulse-aidd travail-fini`). Quand une ligne `fondation` est présente, l'action se fait ici même (§ 4) :

   | `fondation` | Action dans cette commande |
   |---|---|
   | `dossier` | « Préparer un nouveau projet » (dossier vide ou presque) ou « Reprendre un projet existant » (du code est présent) |
   | `profil` | la question du niveau (`pulse-aidd reference preparer-projet.md`, point 2), puis remplir le bloc `pulse_profil` de `CLAUDE.md` ; s'il manque, l'ajouter dans « Communication » de « Contraintes », seulement à ce moment d'après le modèle (`pulse-aidd modele CLAUDE.md`) |
   | `memoire` | `pulse-aidd etape memory --sans-communes` (action `creer`) |
   | `git` | `pulse-aidd reference preparer-projet.md`, point 5 (un historique propre au projet) ; si le dépôt existe sans aucune version, faire le premier enregistrement : ajouter les fichiers par leur nom, en montrer la liste, puis `git commit -m "chore: initialisation du projet avec Pulse"` |
   | `pile` | `pulse-aidd etape tech --sans-communes` ; si `docs/technical.md` contient déjà « Pile retenue » et « Commandes du projet », son étape « Écrire », point 2, suffit |

   Une ligne `aussi` qui commence par `/pulse:init` se traite ici, une seule fois par séance : « Régler les autorisations », « Relier le projet » ou « Remettre les contrôles du projet à jour » (§ 4). La personne peut refuser un point : la suite continue quelle que soit la réponse.
3. **Après la mise en ligne** (`regle` R21 à R24) : proposer aussi `/pulse:status`, qui regarde la CI, le référencement et la Search Console.

### 3. Montrer l'écran

Afficher la **bannière** (modèle « Bannière ») au premier écran de la session seulement.

**Dossier vide ou presque** (`fondation: dossier`, sans code) : écrire seulement « 👋 Bienvenue ! On commence par votre idée. », puis passer à « Préparer un nouveau projet » : sa première question vaut l'écran.

Sinon, montrer :

```
👋 <« Bienvenue ! » pour un nouveau projet, « Bon retour sur <nom>. » sinon>

Votre projet :
  Dossier      ✅ CLAUDE.md Pulse            (ou ❌ à préparer · ⚠️ CLAUDE.md sans Pulse)
  Mémoire      ✅ branchée · 3 fichiers       (ou ⚠️ <cause> · ❌ pas encore)
  Pile         ✅ choisie · docs/technical.md (ou ⚠️ à choisir avec /pulse:tech · ❌)
  Git          ✅ 12 versions enregistrées    (ou ⚠️ <cause> · ❌)
  En ligne     ✅ dépôt relié · github.com/…   (ou ⬜ aucun pour l'instant · ❓ à décider)

  Méthode : ✅ brief · ✅ PRD · [choix techniques] · ⬜ design (facultatif) · ⬜ US · ⬜ spec · ⬜ plan · ⬜ réalisation · ⬜ en ligne   (d'après la ligne etapes)

➡️ Prochaine étape : <action> — <pourquoi, en une phrase>
```

- `✅` fait · `⚠️` présent mais à reprendre (toujours avec sa cause) · `❌` manquant · l'étape en cours entre crochets.
- Lignes courtes. La ligne « Prochaine étape » termine l'écran.

Puis demander (AskUserQuestion) : l'action recommandée (`prochaine`) en premier avec « (Recommandé) », 1 ou 2 alternatives tirées des lignes `aussi`, et « M'expliquer la méthode ». La personne peut aussi répondre librement.

### 4. Agir sur la réponse

#### Préparer un nouveau projet (dossier vide ou presque)

1. Lancer `pulse-aidd reference preparer-projet.md` et l'appliquer. Réserver les questions techniques à plus tard : la pile se choisit avec `/pulse:tech`, une fois le besoin compris.
2. **Choisir le parcours** (AskUserQuestion) : « Démarrer vite avec /pulse:nouveau (Recommandé) » : une seule conversation pour l'idée, les écrans, l'apparence et les contraintes, puis l'identité visuelle et les outils, jusqu'à la première US prête à réaliser ; ou « Parcours complet, étape par étape » : brief, PRD, choix techniques, identité, user stories, chacun avec son entretien approfondi. Démarrer vite : lancer `pulse-aidd etape nouveau --sans-communes`, puis appliquer à l'identique ses sections « 1. Annoncer le parcours » à « 7. Les outils », et sa « Fin » hors bloc de fin de commande ; l'idée déjà donnée se cite au lieu de se reposer. Complet : reprendre la boucle (prochaine étape : `/pulse:brainstorm`).

#### Régler les autorisations

**Régler les autorisations** : lancer `pulse-aidd reference autorisations.md` et l'appliquer (fichier [.claude/settings.json](.claude/settings.json), créé s'il manque ; règles existantes gardées, seules les absentes s'ajoutent).

#### Relier le projet

Lancer `pulse-aidd reference depot-distant.md` et suivre sa section « 1. Relier le projet à un dépôt distant ».

#### Reprendre un projet existant (du code sans Pulse)

1. Expliquer : « Votre projet a déjà du code. Je vais lui ajouter les règles et la mémoire de Pulse, en gardant tout ce qui existe. »
2. Si `CLAUDE.md` existe **sans** Pulse : le garder et le compléter. Montrer les sections à ajouter, d'après le modèle lu seulement dans ce cas (`pulse-aidd modele CLAUDE.md` : Résumé du projet avec ses adresses, Stack technique avec ses marqueurs, Architecture avec la mémoire et ses marqueurs, Commandes, Contraintes) et demander l'accord avant de les ajouter. Garder les règles existantes ; signaler une contradiction et laisser la personne trancher.
3. Lancer `pulse-aidd nouveau "<nom>" --ici --oui --sans-git` pour créer les autres éléments manquants (il garde tous les fichiers existants).
4. Pas de dépôt distant : seulement dans ce cas, lancer `pulse-aidd reference depot-distant.md` et suivre sa section « 1. Relier le projet à un dépôt distant ».
5. Prochaine étape recommandée : `/pulse:tech` (documenter les outils observés dans le code), puis `/pulse:memory creer` (les conventions et les pièges propres au code).

#### Remettre les contrôles du projet à jour

Quand une ligne `aussi` propose de remettre les contrôles du projet à jour : lancer `pulse-aidd reference init/controles.md` et appliquer chacun de ses points dont le signe se voit dans le projet.

#### Lancer une étape de la méthode

Les commandes Pulse ne peuvent pas s'appeler entre elles directement. Pour lancer l'étape choisie **dans la foulée** : lancer `pulse-aidd etape <commande> --sans-communes` (ex. `pulse-aidd etape brainstorm --sans-communes`), puis appliquer sa section « Processus » à l'identique, **hors** son bloc de fin de commande. Ensuite, **relire l'état** et montrer l'écran suivant.

Après une étape longue (brainstorm, spirc), proposer plutôt : « Faites `/clear` puis lancez `<commande>` : vous repartirez avec une conversation légère. »

#### « M'expliquer la méthode »

Au moment de répondre, lancer `pulse-aidd reference cycle.md`, puis montrer son chemin (son bloc, puis ses deux dernières lignes : `/pulse:spirc` et les commandes à tout moment), en 9 lignes au plus, l'étape en cours entre crochets. Puis remontrer l'écran.

### Fin

Quand la personne arrête la boucle (ou après une étape lancée), terminer avec le bloc de fin de commande ; la prochaine étape est celle de l'écran.

## Exemples

- `/pulse:init` dans un dossier vide : Pulse vous demande votre idée en une phrase et votre niveau, prépare le dossier, puis vous propose de démarrer vite.
- `/pulse:init` au milieu du travail : l'écran « Votre projet » montre où vous en êtes et propose la prochaine étape ; rien ne se lance sans votre réponse.
- `/pulse:init` dans un projet qui a déjà du code : les règles et la mémoire de Pulse s'ajoutent, et tout ce qui existe est gardé.

## Références de la commande

!`pulse-aidd contexte init`

Ce contexte contient aussi « Bannière » ; chaque référence ou modèle se charge à l'action qui le cite. Si ce contexte est absent, lancer `pulse-aidd contexte init` et lire sa sortie en entier, fichier enregistré compris.
