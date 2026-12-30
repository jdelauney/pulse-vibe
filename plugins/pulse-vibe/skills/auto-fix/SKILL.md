---
description: Faire passer au vert tous les contrôles automatiques du code (syntaxe, règles d'écriture, types, formatage), en confiant les corrections à des agents en parallèle
argument-hint: "[--detail]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte auto-fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd reference *) Bash(pulse-aidd qualite *) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Bash(git status *) Bash(git diff *) Read Glob Grep Edit(aidd_docs/tasks/**)
---

# /pulse:auto-fix – Fix automatically detectable errors

## Goal

Eliminate **all** the errors the project's automatic checks detect (syntax, lint, types, formatting), keeping the application's behavior intact. Sentence to say: « Ces outils relisent le code comme un correcteur d'orthographe. Je fais corriger chaque erreur par un assistant, puis je revérifie. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte auto-fix` and read its whole output, saved file included) throughout the command.

## Context

Option: `$ARGUMENTS` (`--detail`: show each error in the final report)

### Prerequisites

- `docs/technical.md` with its « Commandes du projet » section; otherwise propose `/pulse:tech` and stop.
- Note the files already modified (`git status --short`): at the end, show only what this command changed.

## Process

### 1. Diagnose

Run the checks and collect **all** errors (file, line, code, message):

1. the **automatic checks** of « Commandes du projet » in `docs/technical.md`: formatting first if it exists, then the others (lint, types…), each command exactly as written, from the project root;
2. `pulse-aidd verifier` (secrets and environment files tracked by Git).

- No check command in « Commandes du projet » (all « aucune »): say that only `pulse-aidd verifier` could run and propose adding some with `/pulse:tech`.
- A command fails because its tool is not installed: propose the « installer » command of « Commandes du projet », run after agreement.
- Handle a **secret error** (`pulse-aidd verifier`) with the user, never through an agent: put the key in the local environment file described by « Secrets et variables d'environnement »; if the key was sent to the remote repository, revoke it at the provider.
- No error: say so, and finish.

### 2. Distribute

Group the errors by file, then the files by folder or feature:

- give each agent **5 files at most**, and **each file to a single agent**;
- run the **`pulse:fixer`** agents in parallel (several Agent calls in the same message), each with this message:

```
Correction automatique : <fichier1>, <fichier2>…
Revérification : <commande de « Commandes du projet », limitée à ces fichiers si l'outil le permet>

<chemin/fichier1>:
- [<outil>/<code>] <message exact> (ligne 42)
- [<outil>/<code>] <message exact> (ligne 15)

<chemin/fichier2>:
- [<outil>/<code>] <message exact> (ligne 2)
```

**Errors in more than two files: entrust the fixes to the agents.** In one or two files, or agent unavailable (say so): fix them yourself following `pulse-aidd agent fixer`. The agent loads the stack pack itself; without an agent: `pulse-aidd pile contexte fix` before writing code.

### 3. Re-check

Run the checks of step 1 again.

- Errors remain: repeat step 2 with **only** these, **3 cycles** at most, then stop and report what remains. Give those reported as « cause ailleurs » to the agent of the file that contains the cause.

### 4. Report

```
🔧 Correction automatique
Erreurs corrigées : <n> · restantes : <m> · cycles : <k>/3
Fichiers modifiés : <liste>   (git diff --stat)
```

If fixed files belong to a plan's task (files the task lists): add a line to that plan's journal (date, task, upcoming commit, « correction automatique : <n> erreurs <outil> »), committed with the fixes.

For each remaining error: explain it simply and propose the action (ex. « une fonction attend un nombre et reçoit un texte : à décider avec vous, car corriger change le comportement »). With `--detail`: the list of all fixes.

Finish with the end-of-command block. Next step: `/pulse:review` for an independent review if a task is in progress, otherwise `/pulse:commit` (message `style:` or `fix:` depending on the fixes).

## Examples

- `/pulse:auto-fix`: the checks find 12 errors, several assistants fix them at the same time, everything is re-checked, and the report gives the count.
- `/pulse:auto-fix --detail`: the same work, with the list of each fix in the report.

## Command references

!`pulse-aidd contexte auto-fix`
