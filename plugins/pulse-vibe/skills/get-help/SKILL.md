---
description: Préparer une demande d'aide claire et sans secret, à transmettre à une personne qui programme (forum, communauté de la technologie, freelance) quand Pulse n'arrive pas à débloquer la situation
argument-hint: "[\"ce qui bloque\"] (facultatif)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte get-help) Bash(pulse-aidd reference *) Bash(pulse-aidd revue *) Bash(pulse-aidd pannes) Bash(pulse-aidd modele *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile contexte *) Read Glob Grep Bash(git status *) Bash(git log *) Bash(git diff *) Bash(git remote -v) Bash(git remote get-url *) Bash(git rev-parse *) Write(docs/aide/**) Edit(docs/aide/**) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd sonder *)
---

# /pulse:get-help – Prepare a help request

## Goal

When Pulse cannot unblock a situation, prepare a **help request** that someone who programs can understand in two minutes: the context, the exact error, what was already tried, a precise question. One explanatory sentence: « Une bonne demande d'aide obtient une réponse rapide : je rassemble pour vous tout ce qu'un développeur aurait besoin de savoir, sans vos secrets. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte get-help` and read its whole output, saved file included) throughout the command.

Write only the sheet `docs/aide/demande-<AAAA-MM-JJ>-<sujet>.md`, without publishing anything: the user chooses where to send it.

## Context

Description received (optional): `$ARGUMENTS`

## Role

The main conversation understands the blockage, cleans out the secrets, writes the sheet and helps choose where to send it; if there is code, the `pulse:explorer` agent searches the project (step 2).

## Process

### 1. Understand

Reuse what the conversation, the description received and the project already say (last blockage explained by `/pulse:fix`, `/pulse:review`, `/pulse:implement` or `/pulse:spirc`). Ask only what is missing: what the user wanted to do and what happens instead (free answer, as text), then, if a remote repository is linked, whether they agree to share its address (AskUserQuestion).

### 2. Gather

First collect the **decisive line** of the error (message, console or log) and the fixes already attempted in the conversation, which a subagent does not see, then the last review of the current task (`pulse-aidd revue <Tn>`) and Pulse's own failures (`pulse-aidd pannes`: copy its `panne` lines into the sheet when the blockage comes from Pulse). If there is code, pass these to the **`pulse:explorer`** subagent and give it the following searches (without code, do them yourself):
- the stack and its versions (« Pile retenue » of `docs/technical.md`, dependency file);
- the US and task concerned (`[~]` plan, US file);
- the plan's « Journal » and `git log --oneline -10`;
- the steps to reproduce from the spec, with fictitious data;
- the files concerned, with their role.

« Déjà essayé » combines the fixes collected in the conversation and what the explorer reports.

### 3. Clean

Replace every key, password, database address and piece of real data with a fictitious value (`sk_test_XXXX`, `client@example.com`), and say so in one line. Pulse's anti-secrets guardrail also checks the sheet when it is written. If the user pasted a real key or password, or if the guardrail blocks writing the sheet, the value is exposed: immediately apply `pulse-aidd reference secrets/fuite.md` before sending the request.

### 4. Write

Fill in the "help request" template and write `docs/aide/demande-<AAAA-MM-JJ>-<sujet>.md` (`<sujet>`: lowercase, no accents, words separated by hyphens, 40 characters at most). The **short message** at the top fits in 10 lines and stands on its own.

### 5. Where to ask

Propose (AskUserQuestion) where to send it:
- **the official community of the chosen technology** (forum, Discord, GitHub Discussions): find it in its official documentation and give the verified link;
- **a freelance platform**, for fast paid help;
- **someone they know** who programs: pass them the full sheet.

Explain in one line how to send it (copy the short message, attach or paste the full sheet). Remind the user that the sheet contains no secret and that they decide what they share.

End with the end-of-command block. Next step: once the answer is received, `/pulse:fix "<la piste proposée>"` to apply it with Pulse.

## Examples

- `/pulse:get-help "la page de connexion reste blanche"`: a few questions if needed, then a sheet ready to send, without the user's passwords or keys, and the choice of where to ask.
- `/pulse:get-help` without argument: the last blockage of the conversation is the starting point.

## Command references

!`pulse-aidd contexte get-help`
