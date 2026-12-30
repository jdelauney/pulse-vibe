---
description: Choisir la pile technique à partir du besoin (ou documenter celle d'un projet existant), comparer 2 à 3 options vérifiées sur la documentation officielle, et produire docs/technical.md, le bloc Pile technique de CLAUDE.md, la mémoire technique et la mise en place
argument-hint: "[contrainte ou préférence technique (facultatif)]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte tech) Bash(pulse-aidd etape tech --sans-communes) Bash(pulse-aidd etape cicd --sans-communes) Bash(pulse-aidd etape commit --sans-communes) Bash(pulse-aidd etape deploy --sans-communes) Bash(pulse-aidd reference *) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd piles) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd sonder *) Bash(pulse-aidd verifier) Bash(pulse-aidd guide) Bash(pulse-aidd etape pr --sans-noyau) Bash(pulse-aidd etape pr --sans-communes) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git remote -v) Bash(git remote get-url *) Bash(pulse-aidd revue *) Bash(pulse-aidd travail-fini) Write(aidd_docs/tasks/in-progress.md) Edit(aidd_docs/tasks/in-progress.md) Write(docs/technical.md) Edit(docs/technical.md) Edit(./CLAUDE.md) Edit(./README.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Bash(pulse-aidd pile contexte tech) Bash(pulse-aidd etape auto-fix --sans-noyau) Bash(pulse-aidd etape fix --sans-noyau) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd autorisations --bac-a-sable)
---

# /pulse:tech – Technical choices

## Goal

Build the stack **from the need** (brief, PRD), or **observe** it in an existing project's code, in simple language. The decision belongs to the user. Then write:

- `docs/technical.md`, **all** the sections of its template;
- the block of the « Stack technique » section of `CLAUDE.md` (between `<!-- pulse_pile:debut -->` and `<!-- pulse_pile:fin -->`);
- `aidd_docs/memory/technical.md` and the hard-to-undo decisions;
- the **setup** of the skeleton, with the user's agreement.

Say: « On comprend d'abord le besoin, et on choisit les outils **après**. Le plus simple qui répond au besoin est le meilleur choix. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte tech` and read its whole output, saved file included) throughout the command. After a compaction, then run `pulse-aidd etape tech --sans-communes` (all its sections apply; each output in full, saved file included), and the references of the current step: path B up to step 6, `pulse-aidd reference tech/choix-techniques.md`.

New project: apply the "Choose the tech stack" method, loaded at the top of path B, throughout that path.

## Context

Stated constraint or preference (optional): `$ARGUMENTS`

### Prerequisites

- `CLAUDE.md` is required. Otherwise, propose `/pulse:init`.
- `docs/prd.md` is strongly advised (the MVP scope guides the choice). If missing: propose `/pulse:prd`; if the user prefers to continue, accept and point out the gap.
- If `docs/technical.md` exists: ask whether to **revise** it (a need changed) or **keep** it.
- **Code already exists** (source files, dependency manifest, tool configuration, in any language): **existing project**, path A. Otherwise, **new project**, path B.

## Role

The main conversation asks the questions, builds the options, writes the documents and prepares the setup. `general-purpose` agents (step 4), with `model: "sonnet"`, verify the options, one each, in parallel.

## Process

### 1. What is already known

Read `docs/brief.md`, `docs/prd.md`, `aidd_docs/memory/`, the `pulse_profil` block of `CLAUDE.md` (technical experience) and the code if any. Note **yourself** what they already say about the need: users and volume, data sharing, accounts and roles, sensitive data, external services, platform, SEO, budget if given, experience, constraints. Ask only for what is missing.

### A. Existing project: document the observed stack

1. **Observe** (Glob, Grep, Read): languages, dependency manifests and their versions, frameworks, data storage and its schema, sign-in mechanism, server code, hosting and CI configuration, declared scripts, example environment files, folder organization and naming conventions. Back each stack element with a real file, cited.
2. **Project commands**: list only those the project declares (install, run locally, test, automatic checks: lint / format / types, build, audit dependencies, deploy); « aucune » for an absent one.
3. **Code in service, old or never wired**: apply `pulse-aidd reference tech/code-existant.md`.
4. **Verify the uncertain points** in the official documentation of the observed technologies: version maintained or not, access control mechanism, secrets management.
5. **Present** the observed stack in 5 to 8 lines, with the gaps found (no automatic check, access control only in the browser, secret in the code…). Propose a technology change only if the need requires it, explaining the cost (rewrite). Ask « C'est bien ça » / « Corriger quelque chose ».
6. Go to step 6 ("Write"): under the title « Pile retenue », write the line « Projet existant : pile observée » (progress tracking marker); if a change was decided: « Projet existant : pile observée, changement décidé ».

### B. New project: build and compare the options

Before the first question: run `pulse-aidd reference tech/choix-techniques.md` and apply it throughout path B.

#### 2. The remaining questions (in rounds)

Apply "Questions to ask" of the method.

**Level « Jamais programmé »**: for volume, platform and offline use, take the most common answer according to the brief and PRD (about a hundred users, phone and computer, connected browser) and announce it in one sentence: « J'ai supposé … Dites-le si c'est différent. » Still ask the constraints question.

#### 3. Build 2 or 3 options

**Stack packs**: run `pulse-aidd piles`, which also shows, for each pack, what to verify and say before the choice: apply it at steps 3 and 4. An installed pack whose stack covers the needs becomes a full option, verified like the others: « Pile Pulse <nom> : code de départ vérifié, recettes prêtes et pièges connus déjà traités ; c'est l'option qui demande le moins d'essais pour obtenir un code juste. » No pack installed and a web application with accounts and shared data needed: add a line saying that the `pulse-next` plugin (ready-to-use Next.js stack) exists, installable with `/plugin install pulse-next@pulseia`.

**Direct route**: an installed pack covers the needs, and its stack contradicts no imposed or refused technology: build only that option, and state its cost before the choice (over budget: say so and let the user decide). In other cases: 2 or 3 options per "Build 2 to 3 options", the pack among them if it fits.

#### 4. Verify

Apply "Verify the options" of the method.

#### 5. Choose

Present each option as a card ("Present an option"), the comparison table on request, and **recommend** one in one sentence. Before the question, write `aidd_docs/tasks/in-progress.md` (common rule 16): the options (one line each) and the recommendation. Once the choice is made, clear this file with `pulse-aidd travail-fini` (as a step of `/pulse:nouveau` or `/pulse:spirc`: rewrite it instead for that command, at its next step). Ask (AskUserQuestion): « Option A (Recommandé) » / « Option B » / (« Option C ») / « Revoir un besoin ». Direct route: « Cette pile (Recommandé) » / « Voir d'autres options » / « Revoir un besoin »; « Voir d'autres options » resumes step 3 with 2 or 3 options, verified at step 4. The decision belongs to the user.

### 6. Write (existing or new project)

At the start of this step, in the message of the first call made after the choice: `pulse-aidd modele tech/technical.md` and `pulse-aidd reference memoire.md` ("Project memory rules").

1. **`docs/technical.md`** from the template, all sections filled in (« aucune » or « sans objet » when nothing applies). It states what is retained; needs, compared options and reasons stay in the conversation and in the memory (point 3):
   - « Pile retenue », with **versions**. **Stack pack chosen** (or already declared): write (or keep) the line `**Pack de pile Pulse** : <id>`, then run `pulse-aidd pile contexte tech` (a separate call, output read in full): its stack values (versions, organization, commands, setup) fill the following sections;
   - « Organisation des fichiers »: **the single reference** that the spec, plan and code will follow. Existing project: the **observed** organization (real folders, naming conventions, where the interface, data access, server code and schema live). New project with a pack: the pack's values. New project without a pack: run `pulse-aidd reference qualite/organisation.md` when writing this section, then decide the organization from it, adapted to the conventions in the retained technology's official documentation (which prevail): retained **tier** and its reason, folder tree, naming convention and exceptions imposed by the language, **suffixes** used, test location. Code reused from another project: decide the organization the same way, then file and convert the reused code into it (classes, folders by component level);
   - « Commandes du projet »: new project, the commands the skeleton will provide according to the official documentation; « aucune » for an absent one;
   - « Tests automatiques » in « Pile retenue »: existing project: the observed tool, or « aucun »; stack pack: the one in its values; otherwise, per "Choose the test tool" in the method. Its installation is part of « Mise en place »; its command fills « Tester » (without the tests that open a browser) and « Tester de bout en bout (navigateur) »;
   - « Données et contrôle d'accès »: say **where access is verified server-side** (or « données sur l'appareil, sans partage » if so);
   - « Secrets et variables d'environnement »: the variable **names**, never their values;
   - « Mise en place »: the step-by-step actions before the first task (accounts to create, skeleton initialization per the official documentation, additions to `.gitignore` and `.env.example`).
2. **`CLAUDE.md`** (markers absent: first add the template's « Stack technique » section with its markers (`pulse-aidd modele CLAUDE.md`, only at that point), rest of the file intact): replace **only** the content between the two `pulse_pile` markers (including the sentence « Pile non choisie… ») with: a short summary of « Pile retenue » (5 lines at most), the commands of « Commandes du projet » (one per line, « aucune » if absent), then the line « Détails : `docs/technical.md` ».
3. **`aidd_docs/memory/technical.md`**: one dated line per decision in « Décisions techniques » (the choice and its reason after « Pourquoi : », rejected options included, then the source: decision format of the memory rules). The stack stays in `docs/technical.md` and the « Stack technique » block.
4. **Hard-to-undo decisions** (language or framework, data storage, sign-in mechanism, hosting of personal data): propose a decision file (`pulse-aidd modele aidd-memory-decision.md`, only then) if the 3 conditions of the memory rules are met. Show before writing.
5. Run `pulse-aidd memoire`.

### 7. Setup

First the permissions (those for the commands of « Commandes du projet », and the rule that prevents reading key files): run `pulse-aidd reference autorisations.md` and apply it.

Existing project: only complete `.gitignore`, `.env.example` and `README.md` (`pulse-aidd reference readme-projet.md#5`) if gaps were found (with agreement), then go to step 8.

New project: present « Mise en place » in 3 to 5 lines, then ask (AskUserQuestion): « Préparer le code de départ maintenant (Recommandé) » / « Plus tard, avec la première tâche ».

- **Now**:
  1. Apply the steps of « Mise en place » in `docs/technical.md`.
  2. Complete `.gitignore` for the stack (installed dependencies, built files, caches, local environment files) and `.env.example` with the variable **names**, without values. Display their templates only when the file is missing: `pulse-aidd modele gitignore.template`, `pulse-aidd modele env.example.template`.
  3. Verify that the "run locally" command works; correct « Commandes du projet » and the `pulse_pile` block if the skeleton provides others.
  4. **The theme**: if `docs/design.md` exists, turn its identity into theme values in the code (its section « Dans le code »), with agreement.
  5. Complete `README.md` (`pulse-aidd reference readme-projet.md#5`), then explain in a few lines what was added. Guide step by step the actions that fall to the user (create an account, enter a secret key in the local file).
  6. **Online from day one**: if the retained host publishes from a remote repository, propose (AskUserQuestion) « Mettre en ligne la page de départ maintenant (Recommandé) » / « Plus tard ». Explain: « Mettre en ligne une page presque vide, c'est découvrir aujourd'hui les réglages de l'hébergeur, plutôt qu'à la fin, avec tout le projet en jeu. » If the user accepts: commit the skeleton with the "Process" section of the commit step: `pulse-aidd etape commit --sans-communes`, `pulse-aidd reference regles-taches.md`, `pulse-aidd reference regles-realisation.md` (three separate calls, each output read in full); message `chore: squelette du projet`; no plan task, so nothing to review or tick. Then apply the section "3. First go-live" of `pulse-aidd etape deploy --sans-communes`; it ends with `pulse-aidd sonder`.
- **Later**: state it in « Mise en place » (« À réaliser avec la première tâche du premier plan »): installation will happen with that task.

### 8. Validate

Summary in 6 lines: retained stack (and stack pack if any), hosting, services, estimated cost, setup done or left for the user to do (with the site address if already online), and « Déjà actif »: only the checks really in place (for example the secrets check before each commit). Ask « Valider » / « Modifier quelque chose ».

« Commandes du projet » changed during setup: rerun `pulse-aidd autorisations` and propose the missing rules.

Finish with the end-of-command block. Next step: existing project: `/pulse:memory creer` (the conventions and pitfalls specific to the code). New project:
- `docs/design.md` absent: propose `/pulse:ui identite`, specifying that it is **optional** (« Définir l'apparence de votre outil maintenant permet aux user stories, specs et plans de s'y conformer »);
- `docs/design.md` present, or identity declined: `/pulse:us` (then `/pulse:spec`, which builds on these choices), or `/pulse:spirc` to chain the steps.

If a remote repository is linked (`git remote -v`), the skeleton is in place and no CI exists: also mention `/pulse:cicd` (optional) to check each push automatically.

## Examples

- `/pulse:tech` in a new project: a few questions about the need, then 2 or 3 options compared with a recommendation (or the stack of a suitable installed pack, other options on request); the user chooses, and `docs/technical.md` is written.
- `/pulse:tech` in a project that already has code: the tools in use, summarized in a few lines, to confirm or correct before writing.
- `/pulse:tech "données hébergées en France"`: this constraint guides the proposed options.

## Command references

!`pulse-aidd contexte tech`
