---
description: Mesurer et améliorer la vitesse vécue par les visiteurs - chargement simulé en plusieurs passages (médiane), données des vrais visiteurs, 3 priorités corrigées avec avant/après, mesure réelle, budget et suivi automatique ; et la vitesse d'une partie du code, mesurée avant et après chaque optimisation
argument-hint: "[mesurer | corriger | suivre | code <cible>] (vide : mesurer)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd avant-commit) Bash(pulse-aidd contexte perf) Bash(pulse-aidd contexte perf --partie *) Bash(pulse-aidd perf *) Bash(pulse-aidd modele perf/performance.md) Bash(pulse-aidd modele lexique.md) Bash(pulse-aidd modele confidentialite.md) Bash(pulse-aidd qualite *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile contexte perf-code) Bash(pulse-aidd agent perf-auditor) Write(docs/performance/code-*.md) Bash(pulse-aidd sonder *) Bash(git status *) Bash(git log *) Bash(git branch --show-current) Read Glob Grep Write(docs/performance.md) Edit(docs/performance.md) Edit(docs/technical.md) Write(docs/lexique.md) Edit(docs/lexique.md) Bash(pulse-aidd etape *) Bash(pulse-aidd contexte commit) Bash(pulse-aidd contexte deploy) Bash(pulse-aidd contexte fix) Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd contexte cicd) Bash(pulse-aidd sessions *) Bash(pulse-aidd copier-env *) Bash(pulse-aidd revue *) Bash(pulse-aidd reference *) Bash(pulse-aidd verifier) Bash(pulse-aidd seo *) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd installer-ci) Bash(pulse-aidd installer-hook) Bash(pulse-aidd modele *) Bash(pulse-aidd agent *) Bash(pulse-aidd guide) Bash(pulse-aidd pile contexte *) Bash(git diff *) Bash(git remote -v) Bash(git remote get-url *) Bash(pulse-aidd preuve *) Bash(pulse-aidd verifier --index) Bash(pulse-aidd menage) Bash(pulse-aidd menage ecarter *) Bash(pulse-aidd menage garder *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd tests *) Bash(pulse-aidd pret-production) Bash(pulse-aidd verifier-plan *)
---

# /pulse:perf – Speed as visitors experience it

## Goal

Let the user live what their visitor lives, then improve it, with figures to back it up. Opening sentence: « Imaginons un visiteur sur téléphone, en 4G moyenne. Voici ce qu'il vit en ouvrant votre site. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte perf` and read its whole output, saved file included) throughout the command.

Only for `mesurer` and `corriger`, run `pulse-aidd reference perf/performance.md` (for `corriger`, `pulse-aidd reference perf/performance.md perf/corriger.md`) in the message of `pulse-aidd perf cle` (prerequisite 4) and apply it ("the reference" below): the **source** of each figure (§ 3), the **median** and instability (§ 4), outside speed § 8 (Boundaries).

## Context

Requested action: `$ARGUMENTS`

### Choose the action

| Action (its section bears its name) | The user's question |
|---|---|
| `mesurer` (default) | « Mon site est-il rapide ? » |
| `corriger` | « Que faut-il changer, et ça a marché ? » |
| `suivre` | « Mes vrais visiteurs vivent-ils la même chose, et comment le garder ? » |
| `code <cible>` | « Cette partie est lente : peut-on l'accélérer, chiffres à l'appui ? » |

### Prerequisites

1. `docs/technical.md`: stack, « Commandes du projet », « Hébergement et mise en ligne » (line « Site en ligne »). Missing: suggest `/pulse:tech` and stop.
2. The site to measure, built for production (except for `code`):
   - **online**: the address in « Adresses » of `CLAUDE.md` or in « Site en ligne »;
   - **otherwise, locally**: run the « Construire » command, then serve the result in production mode per the stack pack instructions or the stack's official documentation (development mode distorts the figures), in the background on a free port; note its process number, "End" stops it.
   - Neither an online site nor code to build: suggest `/pulse:deploy` or the plan's first task, and stop.
3. `docs/performance.md`, if it exists: read it (tracked pages, budget, last measurement, priorities).
4. **The source** (except for `code`): run `pulse-aidd perf cle`.
   - Key present and site online: PageSpeed Insights.
   - Otherwise, offer (AskUserQuestion): « Mesurer sur ce poste, sans clé (Recommandé pour commencer) » / « Créer ma clé Google d'abord (5 minutes) ». To create the key: `pulse-aidd reference perf/cle.md`, one step at a time; the user pastes the key into their system's window themselves. If a key appears in the conversation, apply "Compromised key" from that reference.
   - Measurement on this machine: say once that it compares only with another one from this machine.

## Process

### mesurer

1. **The pages.** « Pages suivies » exists in `docs/performance.md`: reuse it, and suggest adding a page only if a new page template has appeared. Otherwise: find the public pages (`sitemap.xml`, home page links, « Organisation des fichiers » of `docs/technical.md`, stack pack instructions), propose 3 to 5 pages, **one per page template** (home, list, detail, public form), and have the list validated (AskUserQuestion, « Recommandé » on the proposal). Pages reserved for signed-in people are not measured: say so.
2. **Announce the duration**: about 30 seconds per run, 3 runs per page.
3. **Measure**: `pulse-aidd perf mesurer <adresse>[,<adresse>…] --passages 3 --json docs/performance/mesures/<AAAA-MM-JJ>.json` (add `--source local` for a measurement on this machine; `--appareil ordinateur` only on request). If the day's file already exists, add the suffix `-2`, `-3`. A page marked « Instable »: measure it again alone with `--passages 5` before discussing it.
4. **Real visitors** (key present, site online): `pulse-aidd perf terrain <adresse du site>`. « Pas encore de données »: normal for a recent or little-visited site; suggest `/pulse:perf suivre` for a real measurement.
5. **Choose 3 priorities at most**, from the median run's diagnostics, the reference (§ 5) and the stack pack instructions: largest gain first; count a diagnostic present on several pages once; mention the framework's normal baseline without making it a priority.
6. **Present**, in this order:
   1. one verdict sentence per page, with the lights for main content (LCP), stability (CLS) and blocking (TBT);
   2. source and reliability (« Simulation de Google, téléphone moyen en 4G lente, médiane de 3 passages, écart 0,2 s »);
   3. real visitors, in a separate table, if there are any;
   4. the 3 priorities: what the visitor lives, the cause in simple words, the element named in plain language, the expected gain, who decides;
   5. as secondary: weight and number of requests, accessibility and technical SEO scores (automatic checks only), server response;
   6. the "accurate sentence about Google" (reference, § 1).

   For the « Développeur » profile: add the diagnostic identifiers and raw values.
7. **Lexicon**: LCP, CLS, INP, Core Web Vitals, simulation (lab), real visitors (field), with the reference's images.
8. **Write `docs/performance.md`** (missing: show `pulse-aidd modele perf/performance.md` only when writing it): « Pages suivies », « Dernière mesure », « Vrais visiteurs », « Priorités », one « Historique » row. Keep the existing budget. Show the summary before writing.

Next step: `/pulse:perf corriger` if there is a priority, otherwise `/pulse:perf suivre`.

### corriger

Follow `perf/corriger.md`, loaded at the start with the reference; for a site measured online, it chains `pulse-aidd etape commit --sans-communes` and `pulse-aidd etape deploy --sans-communes`.

### suivre

Offer three optional parts, one by one (AskUserQuestion).

1. **Real measurement with visitors.** With a stack pack: `pulse-aidd pile recette mesure-reelle`; otherwise, the official documentation of the stack and of the `web-vitals` library. Present the options with their limits; the user chooses. Update the site's privacy notice (template: `pulse-aidd modele confidentialite.md`) with the chosen tool and what it collects. The code then goes through `/pulse:commit` and `/pulse:deploy`.
2. **Real visitor trend** (key present, site online): `pulse-aidd perf terrain <adresse du site> --historique`. Summarize in one sentence per measurement.
3. **Budget and automatic check.**
   - Propose a budget from the last measurement (`pulse-aidd reference perf/budget.md`), have it validated, write it in « Budget » of `docs/performance.md`, then check it: `pulse-aidd perf budget <dernière mesure.json> docs/performance.md`.
   - Offer the automatic speed check: `pulse-aidd reference perf/ci-vitesse.md`, run when offering it.
   - Show the complete CI file, write it with agreement, try both commands locally, then commit and send it (`pulse-aidd etape commit --sans-communes` and `pulse-aidd reference regles-taches.md regles-realisation.md`, two calls in the same message; argument `push`). Update « Mesure réelle et suivi » of `docs/performance.md` and the CI line of `docs/technical.md`.

### code

At the start, in the message that reads `docs/technical.md`, run `pulse-aidd reference perf/mode-code.md perf/code.md` and follow the first with the rules of the second.

### End

Stop the local server started for the measurement, and only it (its process number). Finish with the command's end block, citing the source and median of the measurements presented.

## Examples

- `/pulse:perf`: 3 to 5 pages of the site measured as on an average phone, one verdict sentence per page and 3 priorities at most, recorded in `docs/performance.md`.
- `/pulse:perf corriger`: the user chooses the priorities; after the fix, the before/after comparison announces only what is really better.
- `/pulse:perf code src/features/factures`: the speed of this part measured first, a single optimization proposed, then kept only if the figures justify it.
- `/pulse:perf suivre`: a budget proposed from the last measurement, then, if the user accepts, an automatic weekly check.

## Command references

!`pulse-aidd contexte perf --partie 1`

!`pulse-aidd contexte perf --partie 2`
