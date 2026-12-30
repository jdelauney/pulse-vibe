---
description: Écrire les user stories, rangées par groupe (un fichier par US, et le référentiel docs/user-stories.md), avec règles métier, exemples et critères d'acceptation (Étant donné / Lorsque / Alors), chacune vérifiée avant d'être déclarée prête, triées par ordre de réalisation, sauvegardées après validation
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte us) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd travail-fini) Read Glob Grep Write(docs/user-stories.md) Edit(docs/user-stories.md) Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md)
---

# /pulse:us – The user stories

## Goal

Produce the **US index** `docs/user-stories.md` (groups, overview, user journey) and **one file per user story** in its group's folder: `aidd_docs/tasks/<epic>/US-XXX-<nom>.md` ("Task rules"). Explain in two sentences:
« Une user story décrit un besoin du point de vue de l'utilisateur. Ses critères d'acceptation, écrits sous la forme Étant donné… Lorsque… Alors…, sont ce qui permettra de vérifier que l'IA a codé exactement ce que vous vouliez. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte us` and read its whole output, saved file included) throughout the command. Likewise apply the "User story rules" (same place).

## Context

### Prerequisites

- `docs/prd.md` is required (failing that `docs/brief.md`, and say so). Otherwise suggest `/pulse:prd`.
- If `docs/user-stories.md` exists: ask whether to complete or redo it. Completing keeps the numbers of the existing US. Redoing keeps the files of `aidd_docs/tasks/` that already have a spec or a plan: name them, and ask for the user's approval before redoing.

## Process

Apply "Think before writing" (end of file). Reuse the rules already decided (brief, glossary, PRD) without asking again.

**Clarify the scope**: secondary questions (what the end user does, what they see) follow common rule 5; the important edge cases are key questions (step 4). Leave technical choices to `/pulse:tech` and the plan.

### 1. Split into groups

Gather the PRD's « Indispensable », « Essentiel » and « Optionnel » features into **groups**: one group = one broad need of the end user (« Gérer les demandes », « Suivre les paiements »), holding several US. Aim for 2 to 6 groups for a first version; a group with a single US is possible. « En attente » items stay outside the groups.

For each group: a title, a one-sentence goal and a folder name `<epic>` ("File" under "Format" in the "User story rules"). Show the list of groups with their folders and get it validated (« Valider » / « Modifier les groupes ») before writing the US.

### 2. Write the user stories

For each « Indispensable » and « Essentiel » feature of the PRD, write one or more detailed US per the "Format" of the "User story rules", each in **its own file**. « Optionnel » ones appear only in their group's table, without a file (« Fichier » column: « — (détaillée lors de sa spec) »); `/pulse:spec` will write their file when they are handled.

### 3. Validate each US: INVEST and filing

Check each US against "INVEST" and "Well filed, and access US" of the "User story rules".

### 4. Decide the questions and sort

1. **Key questions** (1 to 2 per group, "Think before writing" § 1 to 4): the **edge cases** whose behavior changes what the end user experiences and that no document decides (a late cancellation, a duplicate, a refused access). Ask each one alone, in the conversation, as a free-form answer, as a concrete scenario (« Un client annule une heure avant le rendez-vous : que se passe-t-il ? »), followed by 2 or 3 examples from other trades; rephrase and challenge the answer, which gives the « alors… » of the error or edge-case criterion. Ask the other blocking cases (a detail, a default value, without which a criterion cannot be written) as secondary questions (common rule 5); a non-blocking case stays in the US's « Questions ouvertes ».
2. **Build order** (« Ordre de réalisation »): sort the US: first those others depend on, then by priority (« Indispensable », « Essentiel », « Optionnel »), then in user-journey order. Check that dependencies run in one direction only, without a loop.

### 5. Definition of Ready

Save a US only when ready ("Definition of Ready" of the "User story rules"); decide any remaining blocking question first (step 4).

### 6. Validate, then save

Before presenting the validation, write `aidd_docs/tasks/in-progress.md` (common rule 16) with the groups, the decisions made and the pending question; delete it (`pulse-aidd travail-fini`) once the US are saved. In the same message, before asking, run `pulse-aidd modele us.md` and `pulse-aidd modele user-stories.md` (the templates of the files to save).

1. **Present**, in the conversation: the group table, the user journey, the **build order**, each US summarized (sentence, size, dependencies, criteria), then **the business rules table** for all US: `| Règle | US | Origine |`, the origin being « Décidé par vous » (brief, PRD, key question) or « Proposé par Pulse ».
2. **Wait for explicit validation** (AskUserQuestion): « Valider et sauvegarder » / « Contester une règle proposée par Pulse » / « Modifier une US ». Decide a contested rule through a key question, then correct the US and present it again. Only the answer « Valider et sauvegarder » triggers the writing.
3. **Save** per "Ticketing" of the "User story rules".

Finish with the end-of-command block. Next step: `/pulse:spec <US-XXX>` (the first US of the build order).

## Examples

- `/pulse:us`: the proposed groups to validate, then each user story summarized with its criteria; after « Valider et sauvegarder », one file per user story and the US index `docs/user-stories.md`.
- `/pulse:us` when `docs/user-stories.md` already exists: the question « le compléter ou le refaire ? »; completing keeps the existing numbers.

## Command references

!`pulse-aidd contexte us`
