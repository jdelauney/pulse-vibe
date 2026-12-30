---
description: Ouvrir dans le navigateur la visite de votre application - ce qu'on peut y faire, comment ça se passe, quelles informations sont reliées, avec la source de chaque fait et les écarts entre documents et code
argument-hint: "[US-XXX | rapide] (facultatif : la visite sur cette fonctionnalité, ou sans les vues rédigées)"
disable-model-invocation: true
model: sonnet
effort: medium
allowed-tools: Bash(pulse-aidd contexte overview) Bash(pulse-aidd overview *) Bash(pulse-aidd reference *) Bash(start "" *.html) Bash(open *.html) Bash(xdg-open *.html) Write(aidd_docs/overview.brouillon.json) Read Glob
---

# /pulse:overview – The tour of the application

## Goal

Open in the browser a page that answers: **what can be done in the application, how does it happen, and which pieces of information are connected?** Each fact says where it comes from and whether it is described in the documents, found in the code or to be confirmed; the page shows the gaps between what was intended and what is built.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte overview` and read its whole output, saved file included) throughout the command.

This command **only reads**: `pulse-aidd overview` stores the page in the Git folder. The only file written in the project is the draft `aidd_docs/overview.brouillon.json`, deleted by `pulse-aidd overview vues` as soon as it is read. Secret settings files (`.env`) are never read.

## Context

Argument: `$ARGUMENTS` (empty: the whole tour, views written for all features and all actions, in batches; `US-XXX`: the tour opened on this feature, its views and the sequences of its actions written; `rapide`: the facts only, without writing).

## Process

1. **Collect and open**: run `pulse-aidd overview --redaction` (with `US-XXX`: add `--us US-XXX`; in `rapide` mode: without `--redaction`), then open the page per "Open a page" (in the command's context). The output gives the path (« Page de la visite : <chemin> »), the number of facts per level, the gaps and the written views to redo. The page fills in by itself during the writing. In `rapide` mode, go to step 5.
2. **Summary**: run `pulse-aidd overview collecter --pour-claude` (with `US-XXX`: `--pour-claude US-XXX`). Its output gives the facts to cite, the views expected in this batch and, on the last line, what remains for the next batches.
3. **Write**: load `pulse-aidd reference overview/redaction.md` in the same message as step 2, then write `aidd_docs/overview.brouillon.json` with all the expected views, each element sourced.
4. **Validate**: run `pulse-aidd overview vues`. Code 2: rewrite only the refused elements, as a correction draft (`redaction.md`), and rerun the command; two corrections at most in total, then keep what is accepted.
   **Next batch**: as long as the summary announces remaining views, run `pulse-aidd overview construire --redaction` (the page fills in), then return to step 2 adding `--suite` to the `collecter` command, until « c'est le dernier lot ». Run all the batches in a row without asking.
5. **Finish**: run `pulse-aidd overview construire --fini`; the open page shows the written views.
6. **Say** in three sentences at most: the final reply is the « À dire, tel quel » line of step 5, copied word for word, and nothing else. Page not opened: end its last sentence with « , en double-cliquant sur `<chemin de la page>` ».

Without a brief (« Aucun brief » line at step 1), the page opens almost empty: go to step 5, then suggest `/pulse:brainstorm` to tell the idea, or `/pulse:nouveau` for a brand new project.

The sentences of step 6 replace the end-of-command block. Rerunning the command rereads the project: written views whose sources have not changed are kept, the others are marked « à revoir » and rewritten.

## Examples

- `/pulse:overview`: the tour opens in the user's browser; they go through their features, the steps and the project's information, and each fact says where it comes from.
- `/pulse:overview US-003`: the tour opens on this feature's sheet, and Pulse writes its detailed views, without those of the others.
- `/pulse:overview rapide`: the tour opens with the collected facts only, in a few seconds.
- A spec example that no test checks: it appears under « Écarts », so that the user sees it before the go-live.

## Command references

!`pulse-aidd contexte overview`
