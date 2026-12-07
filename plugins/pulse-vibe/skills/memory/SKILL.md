---
description: Créer, actualiser, enrichir ou compacter la mémoire du projet (choix, mots du métier, pièges), chargée par l'IA à chaque session
argument-hint: "[creer | actualiser | compacter | retenir \"leçon ou décision\"]"
disable-model-invocation: true
model: haiku
effort: low
allowed-tools: Bash(pulse-aidd contexte memory) Bash(pulse-aidd agent memory-compactor) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd memoire) Bash(pulse-aidd memoire --controle) Bash(pulse-aidd memoire --a-revoir) Bash(pulse-aidd pile reference *) Read Glob Grep Bash(git status *) Bash(git log *) Bash(git diff *) Bash(wc -l aidd_docs/memory/*) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Edit(./CLAUDE.md)
---

# /pulse:memory – La mémoire du projet

## Objectif

### Ce que fait cette commande (à dire en 3 lignes)

« L'IA oublie tout d'une conversation à l'autre. La mémoire du projet lui rappelle à chaque session vos choix, vos mots et les pièges déjà rencontrés. Je vous montre chaque ajout avant de l'écrire. »

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte memory` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

Appliquer aussi les « Règles de la mémoire projet » (chargées en fin de fichier, dans « Références de la commande ») pendant toute la commande.

## Contexte

Action demandée : `$ARGUMENTS`

### Choisir l'action

- `creer` : la mémoire est absente, incomplète ou encore au modèle.
- `actualiser` : vérifier que la mémoire correspond encore au projet, puis corriger.
- `retenir "…"` : noter une leçon, une convention, un mot du métier ou une décision.
- `compacter` : la mémoire chargée à chaque session approche de sa limite de taille (signalée par le démarrage ou `pulse-aidd memoire`) ; un agent la resserre et la remet à jour.
- Argument vide : si `aidd_docs/memory/` est absent, faire `creer`. Sinon, demander (AskUserQuestion) : « Noter quelque chose (retenir) » / « Vérifier qu'elle est à jour (actualiser) » / « Compléter ce qui manque (creer) » ; si la limite de taille est signalée, mettre « La resserrer (compacter) (Recommandé) » en premier.

Prérequis commun : `CLAUDE.md` doit exister. Sinon, proposer `/pulse:init` et s'arrêter.

## Rôle

La conversation principale lit le projet, montre chaque ajout ou correction et écrit après l'accord de la personne.
- **`pulse:memory-compactor`** (action `compacter`) : resserre la mémoire sous la cible et la remet à jour ; s'il est indisponible, la conversation principale suit **strictement** ses consignes (`pulse-aidd agent memory-compactor`).

## Processus

### Action `creer`

**Projet qui contient du code sans `docs/technical.md`** : créer les fichiers qui manquent (étape 2) et brancher la mémoire (étape 5) ; puis proposer de taper `/pulse:tech` (il documente les outils observés dans le code), et ensuite de relancer `/pulse:memory creer` pour les conventions ; remplir tout de suite seulement si la personne le demande.

1. **Lire le projet** : `CLAUDE.md`, les documents de `docs/` (brief, PRD, user stories, spec, plan), `docs/technical.md` s'il existe, le code du projet en suivant son « Organisation des fichiers » (ou, à défaut, les dossiers de code observés : sources, schéma des données, code serveur, configuration), `git log --oneline -20`. Tirer de ces fichiers tout ce qu'ils permettent de savoir, plutôt que le demander.
2. **Créer ce qui manque**, en gardant l'existant tel quel. Seulement pour un fichier absent, afficher son modèle et le créer d'après lui : `aidd_docs/memory/README.md` (`pulse-aidd modele aidd-memory-readme.md`), `aidd_docs/memory/project.md` (`pulse-aidd modele aidd-memory-project.md`), `aidd_docs/memory/technical.md` (`pulse-aidd modele aidd-memory-technical.md`), `aidd_docs/memory/glossary.md` (`pulse-aidd modele aidd-memory-glossary.md`) ; `aidd_docs/memory/internal/.gitkeep` et `aidd_docs/memory/external/.gitkeep` sont des fichiers vides.
3. **Remplir** les fichiers créés, et ceux encore au modèle (sections vides, `{{…}}`), à partir de ce qui a été lu, selon les règles de la mémoire : la vision et le périmètre depuis le brief et le PRD ; dans `technical.md`, les conventions propres au projet, la sécurité propre et les pièges, observés dans le code et la conception des plans (la pile reste dans `docs/technical.md` et le bloc « Stack technique », écrits par `/pulse:tech`) ; les mots du métier depuis le brief et le code. Écrire uniquement ce que disent les fichiers et omettre le reste (y compris les `{{…}}`) ; signaler ces manques à la fin. Aucune convention propre observée : écrire dans « Conventions propres au projet » la ligne `- Aucune convention propre relevée (AAAA-MM-JJ).`, pour que la prochaine étape conseillée passe à la suite.
4. **Montrer** le contenu proposé, fichier par fichier, en version courte. Demander (AskUserQuestion) : « Écrire tel quel (Recommandé) » / « Modifier quelque chose ».
5. **Brancher la mémoire** : voir « Brancher et synchroniser » ci-dessous.

### Action `actualiser`

Modifier seulement après l'accord de la personne.

1. **Lancer les contrôles** : `pulse-aidd memoire --controle` et `pulse-aidd memoire --a-revoir` (ce qu'ils relèvent, ancrage et archive : `pulse-aidd reference memory/controle-archive.md`). Leurs constats ouvrent la liste, tels quels, faits à revoir en tête.
2. **Comparer** ensuite chaque fichier de `aidd_docs/memory/` avec le projet réel (`docs/`, code, `git log`), pour ce que les contrôles ne voient pas. Relever :
   - une affirmation que le code ou les documents contredisent, ou devenue fausse ;
   - un fichier ou une commande cités mais introuvables ;
   - un fait présent à deux endroits (garder un seul endroit) ;
   - un choix, une convention ou un piège visibles dans le projet mais absents de la mémoire ;
   - un mot du métier employé dans `docs/` ou le code mais absent du glossaire, ou employé dans deux sens ;
   - un `{{…}}`, une section vide ou un commentaire de modèle restant ;
   - un secret ou une donnée personnelle réelle (à retirer en priorité) ;
   - deux faits qui se contredisent, dans la mémoire ou entre la mémoire et `docs/` (section « À trancher » : la personne choisit) ;
   - une décision sans raison (cinq au plus par passage : proposer la raison d'après les documents et `git log`).
3. **Présenter** les constats en liste numérotée courte : fichier, constat, correction proposée ; « À trancher » en premier, sous forme de question.
   Liste vide : dire que la mémoire est à jour, puis passer à « Brancher et synchroniser ».
4. **Demander** (AskUserQuestion, choix multiples) quelles corrections appliquer. Appliquer uniquement celles-là, ligne par ligne ; un fait remplacé ou retiré descend dans l'archive (`controle-archive.md`).

### Action `retenir`

1. **Comprendre** ce qui est à retenir (l'argument, ou à défaut la conversation en cours). Si c'est flou, poser **une** question.
2. **Écarter** ce qui sort du rôle de la mémoire : une préférence passagère, une note de travail, une chose que le code montre déjà, un secret. L'expliquer en une phrase.
3. **Choisir la destination** avec le tableau « Où va chaque information » des règles. Pour une décision, vérifier les **3 conditions** d'un fichier de décision : seulement si elles sont réunies, l'écrire d'après son modèle (`pulse-aidd modele aidd-memory-decision.md`) ; sinon, une ligne datée suffit.
4. **Vérifier les doublons et contradictions** : si la mémoire dit déjà la même chose, la garder telle quelle ; si elle dit le contraire, proposer de **remplacer** l'ancienne ligne, qui descend dans l'archive avec la date et la raison (`pulse-aidd reference memory/controle-archive.md`).
5. **Montrer** la ligne exacte (ou le fichier de décision) et sa destination. Une décision suit le format des règles (date, « Pourquoi : », source) ; un fait qui vise un fichier précis porte son ancrage `(fichiers : … ; AAAA-MM-JJ)`. Demander : « Ajouter (Recommandé) » / « Modifier » / « Abandonner ».
6. Écrire, puis « Brancher et synchroniser ».

### Action `compacter`

La mémoire chargée à chaque session occupe le contexte de chaque conversation : limites de **200 lignes** et **14 000 caractères** au total pour `aidd_docs/memory/*.md`, compactage proposé à **95 %** de l'une des deux, cibles **140 lignes** et **9 800 caractères** pour garder de la place.

1. **Mettre la version actuelle à l'abri** : `git status --short -- aidd_docs/memory/` doit être vide, pour pouvoir revenir en arrière. Sinon, dire en une phrase que des changements de la mémoire ne sont pas encore enregistrés, proposer de taper `/pulse:commit` d'abord, et s'arrêter.
2. **Mesurer** : `pulse-aidd memoire` (lignes et caractères au total) et `wc -l aidd_docs/memory/*.md` (hors `README.md`).
3. **Déléguer** au sous-agent **`pulse:memory-compactor`** : les limites et les cibles (ci-dessus), le nombre de lignes de chaque fichier et le total de caractères. S'il est indisponible, faire le travail soi-même en suivant **strictement** ses consignes (`pulse-aidd agent memory-compactor`), et le signaler.
4. **Présenter** en langage simple : lignes avant → après, puis les changements regroupés (resserré, déplacé, corrigé, archivé), en commençant par les retraits et les corrections ; montrer `git diff --stat -- aidd_docs/memory/` et les fichiers créés. Signaler en premier un secret retiré ou une contradiction à trancher (la personne choisit, AskUserQuestion).
5. **Faire valider** (AskUserQuestion) : « Garder la mémoire compactée (Recommandé) » / « Voir le détail d'abord » / « Revenir à la version d'avant ». Pour revenir : `git restore -- aidd_docs/memory/`, puis supprimer les fichiers créés par l'agent (listés dans sa réponse) en le disant.
6. « Brancher et synchroniser », puis prochaine étape : `/pulse:commit` (message `docs: mémoire compactée`).

### Brancher et synchroniser (fin de chaque action)

1. Lancer `pulse-aidd memoire`.
2. Si la sortie indique que **le bloc mémoire est absent** de `CLAUDE.md` : remplacer l'ancienne section « Gestion de la mémoire (AIDD) » si elle existe, sinon l'ajouter dans la section « Architecture » (sinon en fin de fichier), d'après le modèle affiché seulement à ce moment (`pulse-aidd modele claude-bloc-memoire.md`). Laisser le reste de `CLAUDE.md` intact. Relancer `pulse-aidd memoire`.
3. Si la sortie indique **un seul marqueur** : remettre la paire de marqueurs telle que dans le modèle, puis relancer.
4. Vérifier que la liste affichée correspond aux fichiers de `aidd_docs/memory/`.
5. Si la sortie signale la limite de taille et que l'action n'était pas `compacter` : proposer `/pulse:memory compacter`.

Expliquer en une phrase : « À la prochaine session, l'IA chargera automatiquement ces fichiers. »

Terminer avec le bloc de fin de commande. Prochaine étape : la commande où vous en étiez (`/pulse:status` pour la retrouver).

## Exemples

- `/pulse:memory retenir "les prix s'affichent toujours TTC"` : la ligne exacte et sa destination vous sont montrées ; après « Ajouter », l'IA s'en souviendra à chaque session.
- `/pulse:memory actualiser` : la liste des points devenus faux ou manquants, et vous choisissez ceux à corriger.
- `/pulse:memory compacter` : la mémoire resserrée, lignes avant → après ; vous la gardez ou revenez à la version d'avant.

## Références de la commande

!`pulse-aidd contexte memory`

Ce contexte contient aussi « Règles de la mémoire projet » ; chaque modèle s'affiche avec `pulse-aidd modele <fichier>` à l'action qui le cite. Si ce contexte est absent, lancer `pulse-aidd contexte memory` et lire sa sortie en entier, fichier enregistré compris.
