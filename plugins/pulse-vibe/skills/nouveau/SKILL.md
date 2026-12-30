---
description: Démarrer vite - en une seule conversation, l'idée, les écrans, l'apparence et les contraintes deviennent le brief, le PRD et les user stories ; puis l'identité visuelle et les choix techniques, jusqu'à la première US prête à réaliser
argument-hint: "[votre idée en une phrase | vos documents]"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd nouveau *) Bash(pulse-aidd verifier-brief) Bash(git --version) Bash(node --version) Bash(git config user.name) Bash(git config user.email) Bash(git config --global user.name *) Bash(git config --global user.email *) Bash(git init *) Bash(git add *) Bash(git commit -m *) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte nouveau) Bash(pulse-aidd contexte nouveau --partie *) Bash(pulse-aidd contexte tech) Bash(pulse-aidd contexte ui) Bash(pulse-aidd etape cicd --sans-communes) Bash(pulse-aidd etape commit --sans-communes) Bash(pulse-aidd etape deploy --sans-communes) Bash(pulse-aidd etape tech --sans-communes) Bash(pulse-aidd etape ui --sans-noyau) Bash(pulse-aidd etape ui --sans-communes) Bash(pulse-aidd agent designer) Bash(pulse-aidd agent ui-critic) Bash(pulse-aidd reference *) Bash(pulse-aidd verifier-spec *) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd comparer *) Bash(pulse-aidd identite *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd piles) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd sonder *) Bash(pulse-aidd travail-fini) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd maquettes verifier *) Bash(pulse-aidd maquettes capturer *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd textes verifier *) Bash(pulse-aidd contraste *) Bash(pulse-aidd brandkit *) Bash(pulse-aidd guide) Bash(pulse-aidd etape pr --sans-communes) Read Glob Grep Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Bash(git status *) Write(docs/brief.md) Edit(docs/brief.md) Write(docs/prd.md) Edit(docs/prd.md) Write(docs/user-stories.md) Edit(docs/user-stories.md) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(git diff *) Bash(git log *) Bash(git remote -v) Bash(git remote get-url *) Bash(git fetch origin) Bash(pulse-aidd revue *) Write(docs/technical.md) Edit(docs/technical.md) Edit(./CLAUDE.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Write(docs/design.md) Edit(docs/design.md) Write(docs/design/**) Edit(docs/design/**) Bash(pulse-aidd copies) Bash(pulse-aidd etape auto-fix --sans-noyau) Bash(pulse-aidd etape fix --sans-noyau) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd autorisations --bac-a-sable) Edit(./README.md)
---

# /pulse:nouveau – Start fast

## Goal

Take the user, in a single conversation, from an idea to a first user story ready to build, with the **same documents** as the full path (brief, PRD, user stories, technical choices, visual identity). Say: « On va droit au but : quatre blocs de questions, un seul écran de validation, puis on choisit l'apparence et les outils. Vous pourrez tout affiner ensuite. »

Deduce everything you can yourself; the decisions remain the user's.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte nouveau` and read its whole output, saved file included) throughout the command. Likewise apply "Think before writing" (same place).

## Context

Starting idea (optional), or documents to read: `$ARGUMENTS`

### Prerequisites

- `CLAUDE.md` missing, in an empty or nearly empty folder: check `git --version` and `node --version`. If either is missing, or Node.js is below 22.19: suggest `/pulse:init`, which guides the installation, and stop. Otherwise run `pulse-aidd reference preparer-projet.md` and apply it, reusing the argument's idea as is.
- Code present, or `CLAUDE.md` without Pulse: suggest `/pulse:init` and stop.
- `docs/brief.md`, `docs/prd.md` or `docs/user-stories.md` already exist: the project has started. Offer (AskUserQuestion) « Reprendre là où en est le projet : tapez `/pulse:init` (Recommandé) » / « Repartir de zéro (les documents existants sont remplacés) ». First answer: hand back to the user. Replace the documents only if the user chooses the second.
- `aidd_docs/tasks/in-progress.md` concerns `/pulse:nouveau` (or its former name `/pulse:express`): offer to resume at the noted step.
- **Starting documents** (as argument, or `docs/depart/`): apply `pulse-aidd reference documents-depart.md`; ask only for what these documents do not say.

## Process

### 1. Announce the path

Show the list, then update it (⬜ → ✅) at the end of each block:

```
⬜ L'idée          pour qui, quel problème, comment on fait aujourd'hui
⬜ Les écrans      ce qu'on voit et ce qu'on fait sur chaque écran
⬜ L'apparence     l'impression que l'outil doit donner
⬜ Les contraintes données personnelles, échéance, être trouvé
⬜ Validation      un seul écran récapitulatif
⬜ Identité        2 apparences à comparer, vous choisissez
⬜ Outils          les choix techniques
```

### 2. The four blocks

For each block: ask its questions, then rephrase in 2 lines (« ✔ Compris : … ») and get confirmation. Key questions follow "Think before writing"; the others, common rule 5. Cite a question already settled by the argument or an earlier answer instead of asking it again.

1. « L'idée » (key questions): who the tool is for; what problem it solves and how the user copes today; what would make them say « ça m'aide vraiment ».
2. « Les écrans »: propose a list of screens deduced from the idea; the user adds, removes, renames. For each main screen: what people see there, what they do there. **Note each action** (book, pay, send, sign in, upload a file…): it is the source of step 3's deductions. Ask whether there is a restricted area (administration, customer account).
3. « L'apparence »: the tool's personality in 3 words (concrete suggested answers, free-form answer possible); 1 to 3 tools or sites whose look the user likes. Color codes and fonts come in step 6.
4. « Les contraintes »: personal or sensitive data; deadline; **being found** (on Google or by AI assistants: by whom, with which words; or internal tool).

Before handing back on a key question or a round, write `aidd_docs/tasks/in-progress.md` (common rule 16). When writing it for block 4, run in the same message `pulse-aidd reference us/regles-us.md regles-taches.md` (the "User story rules" and "Task rules", for step 3).

### 3. Deduce (without showing anything)

From the four blocks, deduce yourself:

- **The MVP** (MoSCoW): the shortest path that solves the main problem = « Indispensable »; the rest as « Essentiel », « Optionnel » or « En attente ».
- **The groups and US** ("User story rules" and "Task rules"), with a **user journey** and a **build order**.
- **The technical needs**, from the noted actions: accounts or restricted area → sign-in; booking, order, record, managed content → shared data; payment → payment service, in test mode; file upload → storage; emails or confirmations → email service; several languages → translation. Only what the user described: analytics, for example, waits for an explicit request.

For an ambiguity that changes the scope (one-off payment or subscription? one person or a team?): ask **a single** targeted question.

### 4. A single validation screen

Write the summary sentence yourself from the four blocks (for whom, what problem, what the tool changes), in the user's words; reuse as is a sentence already given by the argument or the starting documents. The user corrects it on this screen, like the rest.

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

Ask (AskUserQuestion): « Valider (Recommandé) » / « Modifier quelque chose ». For a change: apply the request, then show the screen again.

### 5. Write the documents

First, in one message, run `pulse-aidd reference memoire.md` (the "Project memory rules": glossary and decisions) and the templates used when writing: `pulse-aidd modele brief.md`, `pulse-aidd modele prd.md`, `pulse-aidd modele user-stories.md`, `pulse-aidd modele us.md` and `pulse-aidd modele aidd-memory-glossary.md`. Then write, applying "Who decided what" ("Think before writing" § 5):

- `docs/brief.md` (blocks 1 and 2) and `aidd_docs/memory/glossary.md` (the business words the user uses);
- `docs/prd.md`: objectives, users, MVP in MoSCoW, constraints (block 4), risks;
- `docs/user-stories.md` (US index) and one file `aidd_docs/tasks/<epic>/US-XXX-<nom>.md` per US; if the project memory names a ticketing tool, the tickets too ("Ticketing" of the "User story rules");
- block 3's answers in the brief's « Décisions prises » section, on one line « Apparence souhaitée : <3 mots> ; références : … », for step 6.

The « À confirmer » lines go to the brief's « Hypothèses à vérifier ». Run `pulse-aidd verifier-brief`: state each finding in one sentence, with its consequence; then, if there are findings, ask (AskUserQuestion) « Compléter maintenant (Recommandé) » / « Continuer, on verra plus tard ». If the user continues: note these points in the brief's « Questions ouvertes ».

In the `pulse_profil` block of `CLAUDE.md`, write « - **Rythme** : rapide » (add the line if missing), and say so: « J'ai réglé la réalisation sur le rythme rapide : l'essentiel des tests, et un seul test complet par vous à la fin de chaque user story. Dites « rythme complet » si vous voulez tout le détail. »

Run `pulse-aidd memoire`, then `pulse-aidd travail-fini`.

### 6. The visual identity

Announce: « Maintenant, l'apparence : vous allez en voir deux et choisir. » Run `pulse-aidd etape ui --sans-noyau`, then apply the `identite` section with **2 directions** (instead of 2 or 3), without its end-of-command block; at step 2 of `identite`, start from block 3's answers and ask only for what is missing. The code does not exist yet: the next step applies the identity to it.

### 7. The tools (technical choices)

Announce: « Dernière étape : les outils. » Run `pulse-aidd etape tech --sans-communes` and apply its "Process" section exactly, without its end-of-command block. Step 3's needs answer the questions of its approach: ask only the remaining ones.

### End

4-line summary: what goes into the first version, the chosen look, the chosen stack, what is left for the user to do (accounts to create, go-live).

Finish with the end-of-command block. Next step: `/pulse:spirc version` (specs and plans of the whole first version prepared together, then built in a row), or `/pulse:spirc <première US Indispensable du parcours>` for a single US. Also mention, for once the plan is written, `/pulse:implement <US-XXX> <tâche>` to build it step by step. Suggest `/clear` first, to restart from a light conversation.

## Examples

- `/pulse:nouveau "un carnet de commandes pour ma boulangerie"`: an empty folder is prepared first; then four series of questions, a single recap screen to validate, and the choice of look and tools.
- `/pulse:nouveau docs/depart/`: the user's documents (specifications, mockups) are read first; only unanswered questions are asked.
- `/pulse:nouveau` in a project already started: the offer to resume where it stands with `/pulse:init`, or to start from scratch with the user's approval.

## Command references

!`pulse-aidd contexte nouveau`
