---
description: Mettre l'appli en ligne et la mettre à jour automatiquement à chaque envoi, puis passer en mode production (variables, services, retour arrière ; les contrôles automatiques se mettent en place avec /pulse:cicd)
argument-hint: "[premiere | production] (détecté automatiquement si vide)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd contexte *) Bash(pulse-aidd etape *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd verifier) Bash(pulse-aidd installer-ci) Bash(pulse-aidd sonder *) Bash(pulse-aidd seo *) Bash(pulse-aidd perf *) Bash(pulse-aidd secrets inventaire*) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd installer-hook) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(git status *) Bash(git ls-files *) Bash(git grep -n *) Bash(git remote -v) Bash(git remote get-url *) Bash(gh auth status*) Bash(glab auth status*) Bash(git log *) Bash(git branch --show-current) Bash(git branch -m main) Bash(git rev-parse *) Bash(node scripts/verifier.js) Edit(docs/technical.md) Edit(./CLAUDE.md) Edit(./README.md) Edit(aidd_docs/tasks/**) Write(docs/performance.md) Edit(docs/performance.md) Bash(pulse-aidd sessions *) Bash(pulse-aidd revue *) Bash(pulse-aidd agent fixer) Bash(pulse-aidd guide) Bash(pulse-aidd pile contexte *) Bash(git diff *) Bash(git add *) Bash(git commit -m *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pret-production) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd tests *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd ecran mesurer *)
---

# /pulse:deploy – Go live

## Goal

Put the app online, and make the chain understood:
**commit → push to the remote repository → the host detects the new version → it puts it online by itself.**

Analogy to give: « C'est comme un document partagé qui se met à jour tout seul : chaque fois que vous envoyez une nouvelle version sur le dépôt distant, le site se met à jour en quelques minutes. C'est le déploiement continu (CD). »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte deploy` and read its whole output, saved file included) throughout the command.

## Context

Requested mode: `$ARGUMENTS`

### 0. Prerequisite: the go-live is chosen

Read the « Hébergement et mise en ligne » section of `docs/technical.md`: host, remote repository, CI if any. Also read « Commandes du projet » (especially « construire » and « déployer ») and « Secrets et variables d'environnement ».

- `docs/technical.md` missing, or host / remote repository still to choose (empty or « aucune »): explain that this choice comes first, suggest `/pulse:tech` and stop, before any installation or configuration.
- For the chosen host, remote repository or CI: take every label, menu or configuration file name from **their official documentation** (common rule 15); unreachable: say so and guide from what the user sees on screen.

## Process

### 1. Checks before sending (always)

1. Git repository present, otherwise suggest `/pulse:init`.
2. Branch: `git branch --show-current`. If it is `master`, propose `git branch -m main` and explain that `main` is the published branch.
3. Everything is committed: if `git status --short` lists files, suggest typing `/pulse:commit` first.
4. Secrets: `pulse-aidd verifier` from the project root. If it fails, explain each problem simply and fix it before going further.
5. Project checks (automatic checks, the « Tester » command and the « Construire » command of « Commandes du projet »): `pulse-aidd preuve etat --exiger suite --exiger construction`; if its code is not 0 (proof red, stale, missing or without a build), `pulse-aidd preuve lancer --portee suite --construire`. An error or a failing test blocks the push: apply `pulse-aidd etape fix --sans-noyau` (a specific test or error) or `pulse-aidd etape auto-fix --sans-noyau` (many lint or type errors). No check or test command: report it and offer to add some with `/pulse:tech`.
6. Security, before the **first** go-live (no remote repository, `premiere` mode, or « Site en ligne » line of `docs/technical.md` still empty): apply `pulse-aidd reference security/rapide.md` exactly (read-only). A ⛔ blocks the go-live: fix it first (an exposed key: immediately apply `pulse-aidd reference secrets/fuite.md`). Show the ⚠️ with their proposed fix, then continue.

### 2. Choose the mode

Before **each** push of this command, first go-live and production included, announce the approval with the sentence of section 4, point 1.

- `premiere`, or **no remote repository** (`git remote -v` empty) → **First go-live** (section 3).
- `production`, or a project that stores data or uses secrets (« Données et contrôle d'accès », « Secrets et variables d'environnement ») without `scripts/verifier.js` → **Production mode** (section 5), after section 4 if commits remain to be sent.
- Otherwise → **Update** (section 4).

When starting a mode, run what it applies, in one message:
- **First go-live**: `pulse-aidd reference deploy/premiere.md` and, with a stack pack, `pulse-aidd pile contexte deploy-premiere`. Only without a linked remote repository, also `pulse-aidd reference depot-distant.md`.
- **Production mode**: `pulse-aidd reference deploy/production.md` and, with a stack pack, `pulse-aidd pile contexte deploy-production`. CI still to be installed: its point 1 applies the **cicd** step (`pulse-aidd etape cicd --sans-communes`).
- **Environment variables** (production, or a first go-live that needs them): `pulse-aidd reference deploy/variables.md`, when reaching the point that cites it.
- **Update**: section 4 is enough.

### 3. First go-live

Apply `deploy/premiere.md` in order (3a, 3b, 3c), then go to section 6.

### 4. Update

1. **Commits to send** (in `git status --porcelain=v2 --branch`: line `# branch.ab +N -M` with N greater than 0, or no `# branch.upstream` line: untracked branch): announce: « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met votre travail sur le dépôt distant, d'où l'hébergeur le publie. » Then `git push` (after the checks of section 1). Everything already sent: say so, and go to point 3.
2. Say that the host publishes the new version by itself, and where to follow progress (its list of deployments).
3. Once the host has finished publishing, run `pulse-aidd sonder <adresse du site>` (« Adresses » section of `CLAUDE.md`), with `--texte` followed by a text the new version displays, then `pulse-aidd seo <adresse du site> --essentiel` (❌ = go-live to fix, as in the first go-live). Give the user the address so they can look at what is new.
4. If this version changes a page of « Pages suivies » in `docs/performance.md`, suggest `/pulse:perf mesurer` in one line (a few minutes).

### 5. Production mode (« pour de vrai »)

Apply `deploy/production.md` in order (points 0 to 8), then go to section 6.

### 6. Close

If a « Mettre en ligne… » task is `[ ]` or `[~]` in a plan of `aidd_docs/tasks/`: set it to `[x]`, add a line to that plan's journal, commit `docs: plan à jour`, announce « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met votre travail sur le dépôt distant, d'où l'hébergeur le publie. », then `git push`.

Site on its final address, « Être trouvé » of `docs/prd.md` set to yes (or missing), and « Référencement » section of `docs/technical.md` missing: suggest `/pulse:seo lancer` (it checks the essentials and links Search Console). If the stack pack provides an IndexNow submission: do it here, once the go-live proofs are obtained (last paragraph).

After the first go-live, or if `docs/securite.md` is missing: suggest `/pulse:security audit` (full audit and burglar test): the site is now open to everyone.

End with the end-of-command block, giving the site address, the result of `pulse-aidd sonder` and that of `pulse-aidd seo --essentiel` (the ✅ or ❌ lines they display) as go-live proofs.

## Examples

- `/pulse:deploy` the first time: the checks, then step-by-step guidance at the host; at the end, the site address and the proof that it responds.
- `/pulse:deploy` afterwards: the latest version is sent, the host publishes it by itself, and what is new is checked online.
- `/pulse:deploy production`: an automatic check before each go-live, secret keys and settings saved at the host, and monitoring of the site.

## Command references

!`pulse-aidd contexte deploy`
