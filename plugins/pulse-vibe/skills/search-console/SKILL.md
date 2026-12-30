---
description: Relier le site à Google Search Console (et Bing), puis lire ce que Google voit vraiment, en lecture seule — chiffres, requêtes à potentiel, pages oubliées, indexation — et suivre l'évolution tous les 28 jours
argument-hint: "[relier | lire [28j|3m] | suivre | inspecter <adresse>] (détecté si vide)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd contexte search-console) Bash(pulse-aidd contexte search-console --partie *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd sonder *) Bash(pulse-aidd search-console lire*) Bash(pulse-aidd search-console suivre*) Bash(pulse-aidd search-console inspecter *) Bash(pulse-aidd search-console proprietes*) Bash(pulse-aidd search-console connecter *) Bash(git status *) Bash(git log *) Bash(pulse-aidd travail-fini) Write(aidd_docs/tasks/in-progress.md) Edit(aidd_docs/tasks/in-progress.md) Edit(docs/technical.md) Write(docs/referencement/**) Edit(docs/referencement/**) Bash(pulse-aidd etape *) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte fix) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd revue *) Bash(pulse-aidd verifier) Bash(pulse-aidd seo *) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd agent *) Bash(pulse-aidd qualite *) Bash(pulse-aidd perf *) Bash(pulse-aidd guide) Bash(pulse-aidd pile contexte *) Bash(git diff *) Bash(git remote -v) Bash(git remote get-url *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd tests *) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *)
---

# /pulse:search-console – What Google sees of the site

## Goal

Give the user the dashboard Google offers them, in three stages: **link** the site (once), **read** what Google sees of it, **track** the change every 28 days. Everything is read-only, with the user's own rights. Say first: « Search Console, c'est le tableau de bord que Google vous tend : ce qu'il a trouvé sur votre site, et ce que les gens ont tapé pour vous trouver. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte search-console` and read its whole output, saved file included) throughout the command.

## Context

Requested action (optional): `$ARGUMENTS`

### 0. Prerequisites and choice of action

1. Check that the site is online: « Site en ligne » line of `docs/technical.md` (or « Adresses » section of `CLAUDE.md`). Absent or « pas encore en ligne »: suggest `/pulse:deploy`, and stop.
2. Check that the address is the **final** one (the domain customers will see). Domain change planned soon: suggest linking after it.
3. Without argument, choose the action:
   - « Référencement » section absent from `docs/technical.md`, or Search Console noted « à relier » → `relier`;
   - no report in `docs/referencement/` → `lire`;
   - last report 28 days old or more → `suivre`;
   - more recent last report → give the date of the next advised report (written at the end of the last report), then offer (AskUserQuestion): « Inspecter une page », « Relire quand même (Recommandé si vous venez de corriger quelque chose) », « Rien pour l'instant ».

At the first use, announce the calendar: first data in 2 to 3 days, first real report 28 days after linking, then every 28 days.

Only for `lire`, `suivre` and `inspecter`, run `pulse-aidd reference search-console/search-console.md` ("the reference" below) as soon as the action is known, in the message of the step's first command.

## Process

### 1. `relier` – one step at a time

When the action is `relier`, run `pulse-aidd reference search-console/relier.md` and follow its steps 1a to 1g, recording progress per its "Progress" section. After a compaction, reload `pulse-aidd reference search-console/relier.md`; a credentials file is always given by its path, never by its content. Two actions specific to this command:

- 1b, to put the tag online: `pulse-aidd etape commit --sans-communes` and `pulse-aidd reference regles-taches.md regles-realisation.md` (two calls in the same message; argument `push`), then `pulse-aidd etape deploy --sans-communes` (update).
- 1c, when a step is waiting (DNS propagation): besides the progress, record it in `aidd_docs/tasks/in-progress.md` (common rule 16, template `pulse-aidd modele in-progress.md`), then clear it with `pulse-aidd travail-fini` once the property is verified.

### 2. `lire [28j | 3m]`

1. Data source:
   - saved connection → `pulse-aidd search-console lire --periode <28j|3m> --ecrire`;
   - otherwise, guide the export (reference, § 2.1), ask for the archive's path, then `pulse-aidd search-console lire --fichier <chemin> --ecrire`; suggest the connection only if the user wants to avoid exporting each time.
2. The script writes `docs/referencement/search-console-<date>.md` and the snapshot `docs/referencement/donnees/<date>.json`. If a report from the same day already exists: ask before replacing it.
3. By exit code (table in the reference, § 2): 6 → « pas encore de données, c'est normal », return date; 2, 3, 4, 5 → explain simply and offer the listed next step.
4. Present the report: first « En bref », then the **3 priority actions**. Check each action against the real code (does the page answering the query exist? what is its title?); if the code shows a better one, reword or replace the action, and update the report (format: `pulse-aidd modele search-console/rapport-search-console.md`, only when a section must be rewritten). Follow each quoted figure with its meaning and what to do, or « rien à faire, c'est normal ».
5. Present the inspected pages as a sample; the full view is the interface's « Indexation des pages » report.
6. Recall what the API does not show: generative AI report and « Search generative AI » setting (reference, § 6), and Bing's « AI Performance » report, to open in its interface.
7. On the first write to `docs/referencement/donnees/`, if the repository is public: suggest adding this folder to `.gitignore` (queries may contain personal data).
8. Suggest committing: `/pulse:commit`.

### 3. `suivre`

1. Saved connection: `pulse-aidd search-console suivre --ecrire` compares the last 28 days with the 28 before. Otherwise: the user exports the new period, then `pulse-aidd search-console suivre --fichier <chemin> --ecrire` compares it with the last snapshot.
2. Connect the differences to the site's changes: `git log --since=<début de la période précédente> --oneline`, the plan journals, and the previous report's journal. Fill in the « Journal des changements du site » section of the new report (date, page, change). Difference without a known change: say so and cite the possible causes (seasonality, Google update, competition), without asserting one.
3. Suggest adding an **annotation** in the Search Console chart for each important change (date and short text, visible to all users of the property).
4. The 3 priority actions, as for `lire`.

### 4. `inspecter <adresse>`

1. Take the full address of a page of the site. Without a saved connection: offer the read-only connection (`pulse-aidd reference search-console/relier.md#1f`), or guide the inspection in the interface (bar at the top of Search Console).
2. `pulse-aidd search-console inspecter <adresse>`, then explain the state (reference, § 4): what it means, and what to do.
3. Recall that this is the already indexed version, and that indexing is requested in the interface, page by page (reference, § 4).

### 5. Close

Turn the chosen actions into requests (`/pulse:spirc "…"` or `/pulse:seo textes <page>`).

End with the end-of-command block; « Prochaine étape » gives the date of the next advised report (`/pulse:search-console suivre`, in 28 days) or the first action to carry out.

## Examples

- `/pulse:search-console relier`: one step at a time, the user adds their site to Search Console with their Google account, then declares the sitemap.
- `/pulse:search-console lire`: a short report in `docs/referencement/`, with the 3 priority actions explained simply.
- `/pulse:search-console` without argument, 28 days after the last report: the comparison with the previous period, connected to the changes made to the site.

## Command references

!`pulse-aidd contexte search-console --partie 1`

!`pulse-aidd contexte search-console --partie 2`
