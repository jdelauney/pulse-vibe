---
name: <nom-de-la-skill>
description: "<Ce que la skill fait, en une phrase.> <Si Claude peut la lancer : À utiliser quand <les phrases de la personne>.>"
disable-model-invocation: true
allowed-tools: <un motif précis par commande lancée, par exemple Bash(git status *) Read Write(docs/rapports/**)>
---

# <Title of the skill>

## Goal

<The skill's job in two or three sentences: what it does, for whom, what it returns and where.>

## Rules

- Write everything the user reads in <the chosen language and tone, e.g. French, with « vous »>.
- <A rule that holds throughout the work, stated positively: what to do.>
- <A sensitive action (push, deletion, go-live): announced in one sentence, then left to Claude Code's approval request.>

## Context

Request: `$ARGUMENTS` (<what an empty request means>).

<The files read and written, with their path.>

## Process

### 1. <First step>

<What to do. One key question at a time, the recommended answer first.>

### 2. <Next step>

<What to do. For <precise case>: read `references/<fichier>.md`.>

### 3. Deliver the result

<What is shown at the end, and where the result is written.>

## Examples

- `/<nom-de-la-skill> <exemple de demande>`: <what happens>.

## Command references

- `references/<fichier>.md`: <its content, and the step that reads it>.
