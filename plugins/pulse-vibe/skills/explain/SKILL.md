---
description: Expliquer simplement un fichier, une fonction ou une ligne de code, avec une question pour vérifier
argument-hint: "[fichier | fichier:ligne | nom de fonction | question]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte explain) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd pile reference *) Edit(docs/lexique.md) Write(docs/lexique.md) Read Glob Grep Bash(git status *) Bash(git diff *)
---

# /pulse:explain – Understand the code

## Goal

Explain a file, a function or a line of code simply, then ask a question to check what the user understood. Purpose: learn to **read** code, to review what the AI produces.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte explain` and read its whole output, saved file included) throughout the command.

**Read-only** on the code: write only in the lexicon `docs/lexique.md`, without asking for authorization.

## Context

What to explain: `$ARGUMENTS`

### Choose the target

- A file, `fichier:ligne`, a function name, or a question about the project's code: explain that, citing the code that answers.
- A general question about a notion (« c'est quoi une API ? »): answer in two sentences, then suggest `/pulse:learn <notion>`, which teaches it and records it in the notebook.
- Empty argument: take the most recently modified file (`git status`, `git diff --stat`) and suggest it, or ask what to explain.

## Process

### How to explain

1. **In one sentence**: « Ce fichier / cette fonction sert à… », from the app user's point of view.
2. **By blocks**: split into logical blocks (10 at most for a long file). For each block, cite a short extract (8 lines at most) then explain what it does, simply. For a line or a short function, explain line by line.
3. **Connect to the basic notions** when they appear, with their analogy:
   - variable / constant (« une boîte avec une étiquette »);
   - condition (« un aiguillage »);
   - loop (« répéter pour chaque élément d'une liste »);
   - function (« une recette qu'on peut réutiliser »);
   - event (« réagir à un clic, une saisie »);
   - array, object (« une liste, une fiche avec des champs »);
   - data storage (« un carnet où l'appli range ce qu'elle doit retenir »);
   - request and waiting for the response (« demander quelque chose à un serveur et attendre qu'il réponde »).
4. If a security problem or a bug is spotted along the way, report it in one line, leave the code as is and suggest typing `/pulse:review`.

### To finish

Ask **one checking question**, multiple choice (AskUserQuestion, 3 possible answers), about what was just explained, for example « Que se passe-t-il si le champ titre est vide ? ». After the answer, confirm or correct kindly, then offer to explain something else.

Right answer on a lexicon term: move its status to « maîtrisé ». New term met in the explanation: add it to the lexicon (common rule § 1).

The end-of-command block is optional.

## Examples

- `/pulse:explain src/panier.js`: what this file is for in one sentence, then block by block, and a multiple-choice question to check.
- `/pulse:explain "pourquoi ce bouton attend avant d'afficher la liste ?"`: the answer with the image of a request sent to a server, waiting for its response.
- `/pulse:explain` without argument: the last modified file is suggested to the user.

## Command references

!`pulse-aidd contexte explain`
