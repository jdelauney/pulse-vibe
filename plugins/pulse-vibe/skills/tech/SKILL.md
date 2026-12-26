---
description: Choisir la pile technique à partir du besoin (ou documenter celle d'un projet existant), comparer 2 à 3 options vérifiées sur la documentation officielle, et produire docs/technical.md, le bloc Pile technique de CLAUDE.md, la mémoire technique et la mise en place
argument-hint: "[contrainte ou préférence technique (facultatif)]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte tech) Bash(pulse-aidd etape tech --sans-communes) Bash(pulse-aidd etape cicd --sans-communes) Bash(pulse-aidd etape commit --sans-communes) Bash(pulse-aidd etape deploy --sans-communes) Bash(pulse-aidd reference *) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd piles) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd sonder *) Bash(pulse-aidd verifier) Bash(pulse-aidd guide) Bash(pulse-aidd etape pr --sans-noyau) Bash(pulse-aidd etape pr --sans-communes) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git remote -v) Bash(git remote get-url *) Bash(pulse-aidd revue *) Bash(pulse-aidd travail-fini) Write(aidd_docs/tasks/in-progress.md) Edit(aidd_docs/tasks/in-progress.md) Write(docs/technical.md) Edit(docs/technical.md) Edit(./CLAUDE.md) Edit(./README.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Bash(pulse-aidd pile contexte tech) Bash(pulse-aidd etape auto-fix --sans-noyau) Bash(pulse-aidd etape fix --sans-noyau) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd autorisations --bac-a-sable)
---

# /pulse:tech – Les choix techniques

## Objectif

Jouer le rôle d'architecte technique, en langage simple. Chaque technologie proposée découle du besoin : la pile se construit **à partir du besoin** (brief, PRD), ou s'**observe** dans le code d'un projet existant. La décision appartient à la personne. Puis écrire :

- `docs/technical.md`, **toutes** les sections de son modèle ;
- le bloc de la section **Stack technique** de `CLAUDE.md` (entre `<!-- pulse_pile:debut -->` et `<!-- pulse_pile:fin -->`) ;
- `aidd_docs/memory/technical.md` et les décisions difficiles à défaire ;
- la **mise en place** du squelette, avec l'accord de la personne.

Phrase à dire : « On comprend d'abord le besoin, et on choisit les outils **après**. Le plus simple qui répond au besoin est le meilleur choix. »

## Règles

Appliquer les « Règles communes Pulse » et les « Règles de la mémoire projet » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte tech` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande. Projet neuf : appliquer la démarche « Choisir la pile technique », chargée en tête du chemin B, pendant tout ce chemin.

Après une compaction, lancer `pulse-aidd contexte tech`, puis `pulse-aidd etape tech --sans-communes` (toutes ses sections s'appliquent), chaque sortie lue en entier, fichier enregistré compris.

## Contexte

Contrainte ou préférence exprimée (facultative) : `$ARGUMENTS`

Fichiers de cette commande : [references/choix-techniques.md](references/choix-techniques.md), [assets/technical.md](assets/technical.md).

### Prérequis

- `CLAUDE.md` est nécessaire. Sinon, proposer `/pulse:init`.
- `docs/prd.md` est fortement conseillé (le périmètre MVP guide le choix). S'il manque : proposer `/pulse:prd` ; accepter de continuer si la personne le souhaite, en le signalant.
- Si `docs/technical.md` existe : demander s'il faut le **revoir** (un besoin a changé) ou le **garder**.
- **Du code existe déjà** (fichiers source, manifeste de dépendances, configuration d'outils, quel que soit le langage) : c'est un **projet existant**, suivre le chemin A. Sinon, **projet neuf** : chemin B.

## Rôle

La conversation principale orchestre : elle pose les questions, construit les options, écrit les documents et prépare la mise en place.

- Agents `general-purpose` (étape 4), avec `model: "sonnet"` : un par option, lancés en parallèle ; chacun vérifie son option sur la documentation officielle et les pages de tarifs, et rend un verdict ✅ / ⚠️ / ❌ avec ses sources.

## Processus

### 1. Ce que l'on sait déjà

Lire `docs/brief.md`, `docs/prd.md`, `aidd_docs/memory/`, le bloc `pulse_profil` de `CLAUDE.md` (l'expérience technique) et le code s'il y en a. Relever **soi-même** ce que ces documents disent déjà du besoin : utilisateurs et volume, partage des données, comptes et rôles, données sensibles, services externes, plateforme, référencement, budget s'il a été donné, expérience, contraintes. Réserver les questions à ce qui manque.

### A. Projet existant : documenter la pile observée

1. **Observer** (Glob, Grep, Read) : langages, manifestes de dépendances et leurs versions, frameworks, stockage des données et schéma éventuel, mécanisme de connexion, code serveur, configuration d'hébergement et de CI, scripts déclarés, fichiers d'environnement d'exemple, organisation des dossiers et conventions de nommage. Chaque élément de la pile s'appuie sur un fichier réel, cité.
2. **Commandes du projet** : relever celles que le projet déclare (installer, lancer en local, tester, contrôles automatiques : lint / format / types, construire, auditer les dépendances, déployer). Une commande absente s'écrit « aucune » ; noter uniquement les commandes déclarées.
3. **Code en service, ancien ou jamais branché** : appliquer `pulse-aidd reference tech/code-existant.md`.
4. **Vérifier les points incertains** sur la documentation officielle des technologies observées (outil de documentation comme context7 s'il est disponible, sinon WebFetch) : version maintenue ou non, mécanisme de contrôle d'accès, gestion des secrets.
5. **Présenter** la pile observée en 5 à 8 lignes, avec les manques constatés (pas de contrôle automatique, contrôle d'accès seulement dans le navigateur, secret dans le code…). Proposer un changement de technologie seulement si le besoin l'exige, en expliquant le coût (réécriture). Demander « C'est bien ça » / « Corriger quelque chose ».
6. Passer à l'étape 6 (« Écrire ») : sous le titre « Pile retenue », écrire la ligne « Projet existant : pile observée » (repère du suivi d'avancement) ; si un changement a été décidé : « Projet existant : pile observée, changement décidé ».

### B. Projet neuf : construire et comparer les options

Avant la première question : lancer `pulse-aidd reference tech/choix-techniques.md` et l'appliquer pendant tout le chemin B.

#### 2. Les questions qui restent (par rondes)

Poser seulement les questions de la démarche restées sans réponse à l'étape 1, par rondes (règle commune 5). Elles portent sur le **besoin** ; les outils viendront à l'étape 3. Une réponse floue (« beaucoup d'utilisateurs ») appelle une précision chiffrée (« une dizaine ? une centaine ? »).

**Niveau « Jamais programmé »** : volume, plateforme et hors-ligne prennent la réponse la plus courante d'après le brief et le PRD (une centaine d'utilisateurs, téléphone et ordinateur, navigateur connecté), annoncée en une phrase : « J'ai supposé … Dites-le si c'est différent. » Poser les contraintes.

Après la dernière ronde, **signaler les contradictions** et faire trancher : par exemple « paiement en ligne » avec « aucun compte », ou « données de santé » avec « hébergement sans garantie de localisation ».

#### 3. Construire 2 ou 3 options

Construire **2 ou 3 options réellement différentes**, selon « Construire 2 à 3 options » de la démarche, chacune avec sa pile (langage, framework éventuel, données, connexion, code serveur, hébergement, services), son coût mensuel estimé (incertitude signalée) et la localisation des données si elle compte.

- **Packs de pile** : lancer `pulse-aidd piles`, qui affiche aussi, pour chaque pack, ce qu'il faut vérifier et dire avant le choix : l'appliquer aux étapes 3 et 4. Un pack installé dont la pile couvre les besoins devient une option à part entière, vérifiée comme les autres à l'étape 4 : « Pile Pulse <nom> : code de départ vérifié, recettes prêtes et pièges connus déjà traités ; c'est l'option qui demande le moins d'essais pour obtenir un code juste. » Aucun pack installé et besoin d'une application web avec comptes et données partagées : ajouter une ligne pour dire que le plugin `pulse-next` (pile Next.js prête à l'emploi) existe, installable avec `/plugin install pulse-next@pulseia`.

**Voie directe** : un pack installé couvre les besoins, sans technologie imposée ou refusée que sa pile contredit : construire seulement cette option, et dire son coût avant le choix (un budget dépassé se dit, la personne tranche). Sinon : 2 ou 3 options, le pack parmi elles s'il convient.

#### 4. Vérifier les options sur la documentation officielle

Avant de recommander quoi que ce soit, vérifier chaque option : lancer **en parallèle** un sous-agent `general-purpose` par option, avec `model: "sonnet"` (plusieurs appels Agent dans le même message), avec pour consigne de consulter la **documentation officielle** et les pages de tarifs (outil de documentation comme context7 s'il est disponible, sinon WebFetch ou recherche web) : version actuelle maintenue, compatibilité des pièces entre elles, offre gratuite ou tarif annoncé, région d'hébergement si elle compte, façon officielle d'initialiser un projet, pièges connus récents. Chacun rend : verdict ✅ / ⚠️ / ❌, trois puces justifiées avec leurs sources. Si les sous-agents ne sont pas disponibles, faire ces vérifications soi-même, option par option.

Reporter les verdicts sur les cartes des options (étape 5). Si toutes les options sont ❌ : expliquer le blocage commun et revenir à l'étape 2 ou 3.

#### 5. Choisir

Présenter chaque option en carte (« Présenter une option » de la démarche), le tableau comparatif sur demande, et **recommander** une option en une phrase. Avant la question, écrire `aidd_docs/tasks/in-progress.md` (règle commune 16) : les options (une ligne chacune) et la recommandation ; l'effacer avec `pulse-aidd travail-fini` une fois le choix fait (étape de `/pulse:nouveau` ou de `/pulse:spirc` : le réécrire plutôt pour cette commande, à son étape suivante). Demander (AskUserQuestion) : « Option A (Recommandé) » / « Option B » / (« Option C ») / « Revoir un besoin ». Voie directe : « Cette pile (Recommandé) » / « Voir d'autres options » / « Revoir un besoin » ; « Voir d'autres options » reprend l'étape 3 avec 2 ou 3 options, vérifiées à l'étape 4. La décision appartient à la personne.

### 6. Écrire (projet existant ou neuf)

1. **`docs/technical.md`** à partir du modèle, toutes sections remplies (« aucune » ou « sans objet » si c'est le cas). Il dit ce qui est retenu ; les besoins, les options comparées et les raisons du choix restent dans la conversation et dans la mémoire (point 3) :
   - « Pile retenue » : langage, framework éventuel, données, connexion, code serveur, hébergement, services, **versions**. **Pack de pile choisi** (ou déjà déclaré) : écrire (ou garder) la ligne `**Pack de pile Pulse** : <id>`, puis lancer `pulse-aidd pile contexte tech` (un appel à part, sortie lue en entier) : les consignes du pack donnent les valeurs de la pile (versions, organisation, commandes, mise en place), qui remplissent les sections suivantes (les règles et modèles de cette commande figurent déjà en fin de fichier, dans « Références de la commande ») ;
   - « Organisation des fichiers » : **la référence unique** que suivront la spec, le plan et le code. Projet existant : l'organisation **observée** (dossiers réels, conventions de nommage, où vivent l'interface, l'accès aux données, le code serveur, le schéma). Projet neuf sans pack : lancer `pulse-aidd reference qualite/organisation.md` au moment d'écrire cette section, puis décider l'organisation selon elle, adaptée aux conventions de la documentation officielle de la technologie retenue (qui priment) : **palier** retenu et sa raison, arborescence, convention de nommage et exceptions imposées par le langage, **suffixes** utilisés, emplacement des tests ; en indiquant que les dossiers seront créés au fil des tâches. Projet neuf qui reprend le code d'un autre projet : cette même organisation, le code repris y est rangé et converti (classes, dossiers par niveau de composant). Projet neuf avec pack : les valeurs du pack ;
   - « Commandes du projet » : installer, lancer en local, tester, contrôles automatiques (lint / format / types), construire, auditer les dépendances (« Auditer les dépendances »), déployer ; une commande absente s'écrit « aucune ». Projet neuf : les commandes que fournira le squelette selon la documentation officielle, ou « aucune » ;
   - « Tests automatiques » de « Pile retenue » : projet existant : l'outil observé, ou « aucun » ; pack de pile : celui de ses valeurs ; sinon, selon « Choisir l'outil de test » de la démarche. Son installation fait partie de « Mise en place » ; sa commande remplit « Tester » (sans les tests qui ouvrent un navigateur) et « Tester de bout en bout (navigateur) » ;
   - « Données et contrôle d'accès » : où sont les données, qui peut lire, créer, modifier, supprimer quoi, et **où c'est vérifié côté serveur** (ou « données sur l'appareil, sans partage » si c'est le cas) ;
   - « Secrets et variables d'environnement » : le fichier local non versionné, les **noms** des variables (jamais leurs valeurs), où les saisir en production ;
   - « Hébergement et mise en ligne » : hébergeur, dépôt distant, CI éventuelle ;
   - « Mise en place » : les étapes pas à pas avant la première tâche (comptes à créer, initialisation du squelette selon la documentation officielle, compléments à `.gitignore` et `.env.example`) ;
   - un schéma Mermaid simple de l'assemblage des pièces.
2. **`CLAUDE.md`** (marqueurs absents : ajouter d'abord la section « Stack technique » du modèle, avec ses marqueurs (`pulse-aidd modele CLAUDE.md`, seulement à ce moment), le reste du fichier intact) : remplacer **uniquement** le contenu entre `<!-- pulse_pile:debut -->` et `<!-- pulse_pile:fin -->` (y compris la phrase « Pile non choisie… ») par : un résumé court de « Pile retenue » (5 lignes au plus), les commandes de « Commandes du projet » (une par ligne, « aucune » si absente), puis la ligne « Détails : `docs/technical.md` ».
3. **`aidd_docs/memory/technical.md`** : une ligne datée par décision dans « Décisions techniques » (le choix et sa raison après « Pourquoi : », options écartées comprises, puis la source : format des décisions des règles de la mémoire). La pile reste dans `docs/technical.md` et le bloc « Stack technique ».
4. **Décisions difficiles à défaire** (langage ou framework, stockage des données, mécanisme de connexion, hébergement de données personnelles) : proposer un fichier de décision seulement si les 3 conditions des règles de la mémoire sont réunies. Montrer avant d'écrire.
5. Lancer `pulse-aidd memoire`.

### 7. Mise en place

D'abord les autorisations, que « Commandes du projet » vient de fixer, dont la règle qui empêche de lire les fichiers de clés : lancer `pulse-aidd reference autorisations.md` et l'appliquer.

Projet existant : seulement compléter `.gitignore`, `.env.example` et `README.md` (`pulse-aidd reference readme-projet.md`, § 5) si des manques ont été constatés (avec accord), puis passer à l'étape 8.

Projet neuf : présenter la « Mise en place » en 3 à 5 lignes, puis demander (AskUserQuestion) : « Préparer le code de départ maintenant (Recommandé) » / « Plus tard, avec la première tâche ».

- **Maintenant** :
  1. Appliquer les étapes de « Mise en place » de `docs/technical.md`.
  2. Compléter `.gitignore` selon la pile (dépendances installées, fichiers construits, caches, fichiers d'environnement locaux) et `.env.example` avec les **noms** des variables de « Secrets et variables d'environnement », sans valeurs.
  3. Vérifier que la commande « lancer en local » de « Commandes du projet » fonctionne ; corriger « Commandes du projet » et le bloc `pulse_pile` si le squelette en fournit d'autres.
  4. **Le thème** : si `docs/design.md` existe, traduire son identité en valeurs de thème dans le code (section « Dans le code » de `docs/design.md`), avec accord.
  5. Compléter `README.md` (`pulse-aidd reference readme-projet.md`, § 5), puis expliquer en quelques lignes ce qui a été ajouté. Les actions qui relèvent de la personne (créer un compte, saisir une clé secrète dans le fichier local) sont guidées pas à pas ; la personne écrit une clé secrète directement dans le fichier local, **jamais** dans la conversation.
  6. **En ligne dès le premier jour** : si l'hébergeur retenu publie depuis un dépôt distant, proposer (AskUserQuestion) « Mettre en ligne la page de départ maintenant (Recommandé) » / « Plus tard ». Expliquer : « Mettre en ligne une page presque vide, c'est découvrir aujourd'hui les réglages de l'hébergeur, plutôt qu'à la fin, avec tout le projet en jeu. » Maintenant : enregistrer le squelette avec la section « Processus » de l'étape commit (`pulse-aidd etape commit --sans-communes`, puis `pulse-aidd reference regles-taches.md` et `pulse-aidd reference regles-realisation.md` (trois appels séparés, chaque sortie lue en entier)) (message `chore: squelette du projet` ; aucune tâche de plan, donc rien à relire ni à cocher), puis appliquer la section « 3. Première mise en ligne » de `pulse-aidd etape deploy --sans-communes` ; elle se termine par `pulse-aidd sonder`.
- **Plus tard** : l'indiquer dans « Mise en place » (« À réaliser avec la première tâche du premier plan ») : l'installation se fera avec cette tâche.

### 8. Valider

Résumé en 6 lignes : pile retenue (et pack de pile éventuel), hébergement, services, coût estimé, mise en place faite ou restant à faire par la personne (avec l'adresse du site s'il est déjà en ligne), et « Déjà actif » : les seuls contrôles réellement en place (par exemple le contrôle des secrets avant chaque enregistrement). Demander « Valider » / « Modifier quelque chose ».

« Commandes du projet » a changé pendant la mise en place : relancer `pulse-aidd autorisations` et proposer les règles qui manquent.

Terminer avec le bloc de fin de commande. Prochaine étape : projet existant : `/pulse:memory creer` (les conventions et les pièges propres au code) ; sinon, si `docs/design.md` n'existe pas, proposer `/pulse:ui identite` en précisant qu'elle est **facultative** (« Définir l'apparence de votre outil maintenant permet aux user stories, specs et plans de s'y conformer ») ; sinon, ou si la personne préfère s'en passer, `/pulse:us` (puis `/pulse:spec`, qui s'appuie sur ces choix), ou `/pulse:spirc` pour enchaîner. Si un dépôt distant est relié (`git remote -v`), que le squelette est en place et qu'aucune CI n'existe : mentionner aussi `/pulse:cicd` (facultatif) pour vérifier automatiquement chaque envoi.

## Exemples

- `/pulse:tech` dans un projet neuf : quelques questions sur votre besoin, puis 2 ou 3 options comparées avec une recommandation (ou la pile d'un pack installé qui convient, d'autres options à votre demande) ; vous choisissez, et `docs/technical.md` est écrit.
- `/pulse:tech` dans un projet qui a déjà du code : les outils utilisés, résumés en quelques lignes, à confirmer ou à corriger avant l'écriture.
- `/pulse:tech "données hébergées en France"` : cette contrainte guide les options proposées.

## Références de la commande

!`pulse-aidd contexte tech`

Ce contexte contient aussi « Règles de la mémoire projet », « Modèle : docs/technical.md », « Modèle : .gitignore », « Modèle : .env.example » et « Modèle : décision (ADR) » ; la démarche de choix (projet neuf), l'organisation des fichiers et les valeurs du pack de pile se chargent à l'étape qui les cite. Si ce contexte est absent, lancer `pulse-aidd contexte tech` et lire sa sortie en entier, fichier enregistré compris ; chemin B : relancer aussi `pulse-aidd reference tech/choix-techniques.md` si la démarche n'est plus dans la conversation.
