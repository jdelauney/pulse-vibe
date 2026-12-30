---
description: Mettre en place les contrôles automatiques - secrets, règles du code, tests et construction vérifiés à chaque envoi et sur chaque proposition de version parallèle, adaptés au fournisseur du dépôt distant ; puis, au choix, protéger la branche principale
argument-hint: "[proteger] (vide : installer ou mettre à jour les contrôles automatiques)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd etape fix --sans-noyau) Bash(pulse-aidd etape auto-fix --sans-noyau) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd perf installer) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Read Glob Grep Bash(git status *) Bash(git remote -v) Bash(git remote get-url *) Bash(git branch --show-current) Bash(git log *) Bash(git rev-parse *) Bash(git add *) Bash(git commit -m *) Bash(node scripts/verifier.js) Bash(gh auth status*) Bash(gh run list*) Bash(gh run watch*) Bash(gh run view*) Bash(glab auth status*) Bash(glab ci status*) Bash(glab ci view*) Edit(docs/technical.md) Write(docs/performance.md) Edit(docs/performance.md) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd verifier) Bash(pulse-aidd agent fixer) Bash(pulse-aidd contexte fix) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd etape *) Bash(pulse-aidd agent *) Bash(git diff *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd sonder *) Edit(./README.md)
---

# /pulse:cicd – Automatic checks (CI)

## Goal

Explain in two sentences: « L'intégration continue (CI), c'est un contrôle qualité automatique : à chaque envoi et sur chaque proposition de version parallèle, le fournisseur du dépôt vérifie que les secrets restent hors du code, que chaque scénario prévu en test automatique a bien son test, que les dépendances n'ont pas de faille grave connue, que le code respecte les règles et que l'appli se construit. Une croix rouge vous prévient avant que l'erreur n'arrive sur le site. »

**Continuous deployment (CD)**, the automatic go-live at each push, is set up with `/pulse:deploy`.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte cicd` and read its whole output, saved file included) throughout the command.

## Context

Argument: `$ARGUMENTS`

### Choose the action

| Argument | Action |
|---|---|
| empty | Install the CI, or update it if it exists (§ 1 to 6), then offer the protection (§ 7) and the dependency updates (§ 8) |
| `proteger` | Only protect the main branch (§ 7); the CI must already exist |

### Prerequisites

- `docs/technical.md` is required (« Commandes du projet », « Hébergement et mise en ligne »): otherwise, suggest `/pulse:tech` and stop.
- A linked **remote repository** (`git remote -v`): only if missing, run `pulse-aidd reference depot-distant.md` and apply its § 1; stop as long as it is missing (the CI runs there).
- The stack's **skeleton** in place (« Mise en place » of `docs/technical.md` done, the files it announces present): otherwise, offer « Installer seulement le contrôle des secrets maintenant » / « Attendre la première tâche du plan (Recommandé) ».
- Uncommitted changes: suggest typing `/pulse:commit` first; the CI commit contains only the CI.
- CI provider (file location and format, triggers, steps, repository settings): take every syntax, action name or menu from its **official documentation** (common rule 15).

## Process

### 1. Choose the CI tool

- The one in « Hébergement et mise en ligne » of `docs/technical.md` (line « Contrôle automatique avant mise en ligne (CI) ») if filled in.
- Otherwise, that of the remote repository's provider, deduced from `git remote get-url origin`: GitHub → GitHub Actions; GitLab → GitLab CI/CD. Propose it in one sentence (« c'est la CI intégrée à votre dépôt : déjà prête et gratuite pour un petit projet »), with « Autre outil » as the alternative.
- A CI already exists (file of the chosen tool, for example `.github/workflows/*.yml` or `.gitlab-ci.yml`): read it and offer to **complete** it, keeping its content.
- The « Auditer les dépendances » line of « Commandes du projet » is missing (older `docs/technical.md`): add it from the stack's official documentation (its package manager's vulnerability audit tool). No audit tool in the stack: « aucune ».

### 2. Prepare

Run `pulse-aidd installer-ci`: it copies `scripts/verifier.js` (secrets, and scenarios without a test in finished US) and `scripts/ci-verifications.exemple.yml` (the list of steps, to translate for the chosen tool).

Also run `pulse-aidd installer-hook`: the same secrets check runs before each commit, including those made outside Claude Code (editor, terminal). If the project already has its pre-commit checks (Husky…), follow the displayed message to add the line there.

### 3. Write the CI file

- **Triggers**: each push to the main branch, and each merge request (PR / MR) towards it.
- **Steps**: those of `scripts/ci-verifications.exemple.yml`, in its order, with the commands of « Commandes du projet », skipping those set to « aucune ». Node.js stays available for `node scripts/verifier.js`, even if the stack uses another language. The dependency audit (« Auditer les dépendances ») fails the CI on a vulnerability of high or critical severity.
- **Pinned versions** for each action or image used, as for a library (common rule 8).
- **Secrets outside the file**. If the build needs an environment variable, write only its **name**; the user enters the value themselves in the repository settings (« secrets » or « variables » of the CI), guided step by step, never in the conversation.
- Show the complete file, explain each block in one line, then write it after approval. Then delete `scripts/ci-verifications.exemple.yml`.
- **Speed** (optional): only if `docs/performance.md` contains a « Budget » section, offer the speed check: `pulse-aidd reference perf/ci-vitesse.md`, then note the chosen method in « Mesure réelle et suivi » of `docs/performance.md`.

### 4. Try locally first

Run `pulse-aidd preuve lancer --portee suite --construire`, then the dependency audit and `node scripts/verifier.js`: the same checks as the CI. On an error: fix it before the push (`pulse-aidd etape auto-fix --sans-noyau` for lint and types, `pulse-aidd etape fix --sans-noyau` for a test), or stop and explain it.

### 5. Commit and send

- Commit `ci: contrôles automatiques à chaque envoi et sur chaque proposition` (`scripts/verifier.js`, the CI file): `git add` these files, `pulse-aidd verifier --index`, then `git commit -m "<sujet>"`.
- Announce: « Claude Code va vous demander l'accord pour envoyer : c'est ce qui met le fichier de CI sur le dépôt distant. » Then send it (`git push`).
- Only if the commit or push is refused, run `pulse-aidd reference git.md` and follow "When a check refuses the commit" (§ 3) or "Send (push)" (§ 4).
- Update the line « Contrôle automatique avant mise en ligne (CI) » of « Hébergement et mise en ligne » in `docs/technical.md` (tool, file, what it checks), in the same commit or a `docs: CI` commit.

### 6. See the first run

- Show where to follow the result: the CI tab on the repository's website, or on the command line if the tool is connected (GitHub: `gh run list --limit 1`, then `gh run watch`; GitLab: `glab ci status`).
- **Green check mark**: explain that it will now appear at each push and on each merge request.
- **Red cross**: read the failed step's log (GitHub: `gh run view --log-failed`), explain it simply, fix (`pulse-aidd etape fix --sans-noyau`), commit and send again. Two attempts at most, then stop and suggest typing `/pulse:get-help`.
- **CI green**: add its badge to `README.md` (`pulse-aidd reference readme-projet.md`, § 3), commit `docs: badge de la CI`.

### 7 and 8. Protect the main branch, update the dependencies (optional)

Offered once the CI is green, or at the start with `proteger` (§ 7 only): run `pulse-aidd reference cicd/protection.md` only then, in the same message as `readme-projet.md` (§ 6), and follow it.

### End

End with the end-of-command block. Next step: `/pulse:deploy` if the app is still to go live, otherwise resume the work in progress (`/pulse:status`).

## Examples

- `/pulse:cicd`: an automatic check written for the user's repository, first tried on their computer, then sent; they then see the green check mark or the red cross.
- `/pulse:cicd proteger`: step-by-step guidance so that only versions with green checks join the main branch.

## Command references

!`pulse-aidd contexte cicd`
