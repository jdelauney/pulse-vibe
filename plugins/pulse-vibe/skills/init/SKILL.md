---
description: Démarrer ou reprendre un projet Pulse - prépare le dossier (CLAUDE.md, mémoire, Git), montre où en est le projet et guide vers la prochaine étape, en boucle
argument-hint: "[nom du projet]"
disable-model-invocation: true
model: sonnet
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd memoire --controle) Bash(pulse-aidd memoire --a-revoir) Bash(pulse-aidd contexte brainstorm) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte nouveau) Bash(pulse-aidd contexte init) Bash(pulse-aidd etat *) Bash(pulse-aidd contexte memory) Bash(pulse-aidd contexte tech) Bash(pulse-aidd contexte ui) Bash(pulse-aidd etape *) Bash(pulse-aidd agent designer) Bash(pulse-aidd agent memory-compactor) Bash(pulse-aidd agent ui-critic) Bash(pulse-aidd reference *) Bash(pulse-aidd copies) Bash(pulse-aidd autorisations) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd comparer *) Bash(pulse-aidd guide) Bash(pulse-aidd identite *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd memoire) Bash(pulse-aidd nouveau *) Bash(pulse-aidd verifier-brief) Bash(pulse-aidd perf *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile police *) Bash(pulse-aidd pile squelette *) Bash(pulse-aidd piles) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd seo *) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd sonder *) Bash(pulse-aidd travail-fini *) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd maquettes verifier *) Bash(pulse-aidd maquettes capturer *) Bash(pulse-aidd ecran mesurer *) Bash(pulse-aidd textes verifier *) Bash(pulse-aidd contraste *) Bash(pulse-aidd brandkit *) Read Glob Grep Bash(git --version) Bash(node --version) Bash(git config user.name) Bash(git config user.email) Bash(git config --global user.name *) Bash(git config --global user.email *) Bash(git init *) Bash(git status *) Bash(git add *) Bash(git commit -m *) Bash(git rev-parse *) Bash(git log *) Bash(git remote -v) Bash(git remote get-url *) Bash(git branch --show-current) Bash(git branch --list *) Bash(git branch -r *) Bash(git branch --merged*) Bash(gh auth status*) Bash(glab auth status*) Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Write(docs/brief.md) Edit(docs/brief.md) Write(docs/prd.md) Edit(docs/prd.md) Write(docs/user-stories.md) Edit(docs/user-stories.md) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(git diff *) Bash(git fetch origin) Bash(pulse-aidd revue *) Edit(./CLAUDE.md) Write(docs/technical.md) Edit(docs/technical.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Write(docs/design.md) Edit(docs/design.md) Write(docs/design/**) Edit(docs/design/**) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd autorisations --bac-a-sable) Edit(./README.md)
---

# /pulse:init – Start and find your bearings

## Goal

The method's **entry point**, in an empty folder, an existing project or mid-work. It runs in a loop:

```
read the state → decide the next step → show the screen → act on the answer → reread the state …
```

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte init` and read its whole output, saved file included) throughout the command.

Loop rules:
- **Stay brief**: a short screen, a single recommended action.
- **Cite only** `/pulse:*` **commands that exist**.
- **Wait for an explicit answer** from the user before starting anything.
- **Reread the state** after each action.

## Context

Argument received (project name, optional): `$ARGUMENTS`

## Process

### 1. Read the state (display nothing)

**Environment**: `git --version`, `node --version`, `git config user.name`, `git config user.email`.

**Project state**: run `pulse-aidd etat`. It reads the project files and Git, and answers in `clé: valeur` lines: `prochaine` (the advised command), `raison`, `regle`, `fondation` (present if something remains to prepare), `attente`, `ancien` and `dossier` (present if a decision is pending), `aussi` (useful alternatives), `etapes` (method progress) and `mvp` (completed tasks of the « Indispensable » US).

**Existing project**: code is present (source files, dependency manifest, tool configuration, in any language) without a Pulse `CLAUDE.md`: apply § 4 "Take over an existing project", then follow the `pulse-aidd etat` verdict (`/pulse:tech`, then `/pulse:memory creer`). Observe the stack in the code, without asking for it.

### 2. Decide (the first rule that applies)

1. **Git absent** → stop: explain that Git records version history, give https://git-scm.com/downloads. **Node.js absent, or version below 22.19** (`node --version`) → stop the same way: explain that Node.js runs Pulse's guardrails (secrets, risky commands) and its tools (speed, SEO), give https://nodejs.org (LTS version, 22.19 or later), then ask the user, once Node.js is installed, to **close and restart Claude Code** (not just the terminal) and rerun `/pulse:init`.
2. **Otherwise, apply the `pulse-aidd etat` verdict**: the `prochaine` line is the recommended action, with its `raison`; the `aussi` lines give 1 or 2 alternatives. With `ancien: oui`, first ask whether the pending decision is still relevant; if not, clear it (`pulse-aidd travail-fini <dossier>`, with the value of the `dossier` line; without that line, `pulse-aidd travail-fini`). When a `fondation` line is present, the action happens right here (§ 4):

   | `fondation` | Action in this command |
   |---|---|
   | `dossier` | "Prepare a new project" (empty or nearly empty folder) or "Take over an existing project" (code is present) |
   | `profil` | the level question (`pulse-aidd reference preparer-projet.md`, point 2), then fill in the `pulse_profil` block of `CLAUDE.md`; block absent: only then read the template (`pulse-aidd modele CLAUDE.md`) and add the block in « Communication » of « Contraintes » |
   | `memoire` | `pulse-aidd etape memory --sans-communes` (action `creer`) |
   | `git` | `pulse-aidd reference preparer-projet.md`, point 5 (a history specific to the project); if the repository exists with no version, make the first commit: add the files by name, show the list, then `git commit -m "chore: initialisation du projet avec Pulse"` |
   | `pile` | `pulse-aidd etape tech --sans-communes`; if `docs/technical.md` already contains « Pile retenue » and « Commandes du projet », point 2 of its "Write" step is enough |

   Handle an `aussi` line starting with `/pulse:init` here, once per session: "Set the permissions", "Link the project" or "Bring the project checks up to date" (§ 4). The user can decline a point: continue whatever the answer.
3. **After go-live** (`regle` R21 to R24): also propose `/pulse:status`, which looks at CI, SEO and Search Console.

### 3. Show the screen

Display the **banner** ("Banner" template) only on the session's first screen.

**Empty or nearly empty folder** (`fondation: dossier`, no code): write only « 👋 Bienvenue ! On commence par votre idée. », then go to "Prepare a new project": its first question stands in for the screen.

Otherwise, show:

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

`✅` done · `⚠️` present but to rework (always with its cause) · `❌` missing · the current step in square brackets.

Then ask (AskUserQuestion): the recommended action (`prochaine`) first with « (Recommandé) », 1 or 2 alternatives from the `aussi` lines, and « M'expliquer la méthode ». The user can also answer freely.

### 4. Act on the answer

#### Prepare a new project (empty or nearly empty folder)

1. Run `pulse-aidd reference preparer-projet.md` and apply it. Keep technical questions for `/pulse:tech`.
2. **Choose the path** (AskUserQuestion): « Démarrer vite avec /pulse:nouveau (Recommandé) »: a single conversation for the idea, screens, look and constraints, then the visual identity and tools, up to the first US ready to implement; or « Parcours complet, étape par étape »: brief, PRD, technical choices, identity, user stories, each with its in-depth interview. Quick start: run `pulse-aidd etape nouveau --sans-communes`, then apply exactly its sections "1. Announce the path" to "7. The tools", and its "End" except the end-of-command block; cite an idea already given instead of asking again. Full: resume the loop (next step: `/pulse:brainstorm`).

#### Set the permissions

**Set the permissions**: run `pulse-aidd reference autorisations.md` and apply it (file [.claude/settings.json](.claude/settings.json), created if missing; keep existing rules, add only the missing ones).

#### Link the project

Run `pulse-aidd reference depot-distant.md` and follow its section "1. Link the project to a remote repository".

#### Take over an existing project (code without Pulse)

1. Explain: « Votre projet a déjà du code. Je vais lui ajouter les règles et la mémoire de Pulse, en gardant tout ce qui existe. »
2. If `CLAUDE.md` exists **without** Pulse: keep and complete it. In that case, read the template (`pulse-aidd modele CLAUDE.md`), show the sections to add (« Résumé du projet » with its addresses, « Stack technique » with its markers, « Architecture » with the memory and its markers, « Commandes », « Contraintes ») and get agreement before adding them. Keep the existing rules; point out any contradiction and let the user decide.
3. Run `pulse-aidd nouveau "<nom>" --ici --oui --sans-git` to create the other missing items (it keeps all existing files).
4. Only if there is no remote repository: "Link the project".
5. Recommended next step: `/pulse:tech` (document the tools observed in the code), then `/pulse:memory creer` (the conventions and pitfalls specific to the code).

#### Bring the project checks up to date

When an `aussi` line proposes updating the project checks: run `pulse-aidd reference init/controles.md` and apply each of its points whose sign shows in the project.

#### Run a step of the method

To go **straight on** to the chosen step: run `pulse-aidd etape <commande> --sans-communes` (e.g. `pulse-aidd etape brainstorm --sans-communes`), then apply its "Process" section exactly, **except** its end-of-command block. Then **reread the state** and show the next screen.

After a long step (brainstorm, spirc), propose instead: « Faites `/clear` puis lancez `<commande>` : vous repartirez avec une conversation légère. »

#### « M'expliquer la méthode »

When the user asks for it, run `pulse-aidd reference cycle.md`, then show its path (its block, then its last two lines: `/pulse:spirc` and the anytime commands), in 9 lines at most, the current step in square brackets. Then show the screen again.

### End

When the user stops the loop (or after a step was run), finish with the end-of-command block; the next step is the one on the screen.

## Examples

- `/pulse:init` in an empty folder: Pulse asks for the idea in one sentence and the user's level, prepares the folder, then proposes a quick start.
- `/pulse:init` mid-work: the « Votre projet » screen shows where the user stands and proposes the next step; nothing starts without an answer.
- `/pulse:init` in a project that already has code: Pulse's rules and memory are added, and everything existing is kept.

## Command references

!`pulse-aidd contexte init`
