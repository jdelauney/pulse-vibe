---
description: "Produire le PRD - le besoin, les objectifs et le périmètre de la première version, décidés avec vous : ce qui est indispensable, ce qui peut attendre"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte prd) Bash(pulse-aidd verifier-brief) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd travail-fini) Read Glob Grep Write(docs/prd.md) Edit(docs/prd.md) Edit(docs/brief.md) Write(aidd_docs/tasks/in-progress.md) Edit(aidd_docs/tasks/in-progress.md) Write(docs/lexique.md) Edit(docs/lexique.md)
---

# /pulse:prd – The product need and the MVP scope

## Goal

Produce `docs/prd.md`: what the tool must do, for whom, and above all **what goes into the first version (the MVP)** through MoSCoW prioritization.

Remind the user in one sentence: « La première version est la plus petite réellement utilisable. On vise petit et fini, plutôt que grand et inachevé. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte prd` and read its whole output, saved file included) throughout the command.

## Context

### Prerequisites

- `docs/brief.md` is required. If missing, suggest `/pulse:brainstorm`. If the user wants to go fast, offer an **express mode**: 3 key questions (the idea and the users; the current problem; the 5 things the tool must allow), asked one by one with examples, then continue.
- If `docs/prd.md` exists: ask whether to complete or redo it.

## Process

Apply "Think before writing" (end of file): the MVP cut and the definition « La première version est prête quand… » are **key questions**; propose the measurable objectives, constraints and out-of-scope items through multiple-choice questions.

### 1. List the features

From the brief's story, list the features, each in one sentence from the end user's point of view (« Créer une tâche avec un titre », « Filtrer les tâches terminées »).

### 2. Prioritize with MoSCoW (the heart of the step)

Explain the 4 categories in one line each:
- « Indispensable » (Must): the tool needs it to be useful: the MVP.
- « Essentiel » (Should): real added value, right after the MVP.
- « Optionnel » (Could): the icing on the cake.
- « En attente » (Won't, this time): good idea, for later.

**The user makes the first cut** (key question): « Si vous ne pouviez livrer que 3 choses dans quinze jours, lesquelles ? », with examples from other trades. Then **challenge** their cut against the list and the brief:
- a **blocking omission**: a feature without which their cut does not work (« sans "se connecter", "voir mes réservations" ne marche pas »);
- an « Indispensable » that may not be one (test question below);
- a feature of the brief missing from the list.

Then build the complete ranking from their cut, show it with the « Origine » column (« vous » / « Pulse »), and get it validated (AskUserQuestion).

**Size guardrail**: beyond 5 or 6 « Indispensable » features, say so frankly and propose which to move to « Essentiel ». Ask the test question: « Si cette fonctionnalité manquait, l'outil serait-il quand même utile ? »

**Work in progress**: as long as the MVP cut or the definition « La première version est prête quand… » awaits the user, keep `aidd_docs/tasks/in-progress.md` up to date (common rule 16). When writing it for the definition (step 3), run in the same message `pulse-aidd modele prd.md`, the template of `docs/prd.md`. Delete it (`pulse-aidd travail-fini`) after writing `docs/prd.md`.

### 3. Complete the rest of the PRD

Deduce everything possible from the brief, ask only for the rest:
- the vision (2-3 sentences) and the main problem;
- the users table;
- 1 to 3 **measurable objectives** (propose them, get them validated);
- the sentence « La première version est prête quand… »: **key question**, worded first by the user, then made verifiable with them (an observable fact, dated if possible);
- the constraints (personal data, deadline, devices); write the budget only if the user gave it: the cost of each option is shown when choosing the tools (`/pulse:tech`);
- « Être trouvé » (multiple-choice question): « Votre outil doit-il être trouvé sur Google ou par les assistants IA ? Par qui, avec quels mots ? »; an internal tool answers « non » (SEO will then only keep it out of Google);
- the out-of-scope items (what stays outside the tool);
- the risks;
- new « Hypothèses à vérifier » and « Questions ouvertes »: added to those of the brief (each in one place only); without a brief (express mode), in the PRD's risks.

### 4. Write and validate

Write `docs/prd.md` from its template. Run `pulse-aidd verifier-brief`: state each finding in one sentence, with its consequence. Show the MoSCoW table and the MVP definition, then ask for validation. Put the points left aside in the brief's « Questions ouvertes ».

Finish with the end-of-command block. Next step: `/pulse:tech` to choose the tools suited to the need (then, optionally, `/pulse:ui identite`, and `/pulse:us`), or `/pulse:spirc` to chain technical choices, user stories, spec, plan and implementation with validation points.

## Examples

- `/pulse:prd`: the list of what the tool must allow, then the question « si vous ne pouviez livrer que 3 choses dans quinze jours, lesquelles ? »; the user's choice becomes the first version.
- `/pulse:prd` without `docs/brief.md`: the suggestion of `/pulse:brainstorm`, or of an express mode in 3 questions.

## Command references

!`pulse-aidd contexte prd`
