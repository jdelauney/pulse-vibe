---
description: Comprendre et corriger une erreur précise (message, console du navigateur, bouton qui ne marche pas), en cherchant la vraie cause, puis expliquer la correction et comment l'éviter
argument-hint: "<message d'erreur ou description du problème> [fichier] | en-ligne \"ce qui se passe sur le site\""
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte fix) Bash(pulse-aidd contexte fix --partie *) Bash(pulse-aidd impact *) Bash(pulse-aidd agent fixer) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd preuve *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd verifier) Bash(pulse-aidd pile contexte *) Edit(docs/lexique.md) Write(docs/lexique.md) Read Glob Grep Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git add *) Edit(aidd_docs/tasks/**) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd sonder *)
---

# /pulse:fix – Fix an error

## Goal

Find the **real cause** of a precise problem, reproduce it with a test when possible, fix it with the smallest change, **prove** it, then explain what happened and how to avoid it. Sentence to say: « Une erreur est une étape normale. On va d'abord comprendre pourquoi, avant de toucher au code. »

A list of lint or type errors across the project: `/pulse:auto-fix`. A **new** behavior (a request, not an error): note it in `docs/prd.md` (« En attente ») or propose `/pulse:spirc <US-XXX> "<demande>"`.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte fix` and read its whole output, saved file included) throughout the command.

## Context

Reported problem: `$ARGUMENTS`

Live site down (`en-ligne`): `pulse-aidd reference fix/en-ligne.md`.

## Process

### 1. Understand the problem

Accepted: pasted error message, terminal output, browser console error, error code, file path, or description (« le bouton Ajouter ne fait rien »).

If the argument is empty or vague, ask **a single round** of questions (AskUserQuestion) among:
- « Que faisiez-vous ? » (the exact action, with the fictitious data used);
- « Qu'attendiez-vous, et que s'est-il passé à la place ? »;
- « Y a-t-il un message en rouge ? »: guide the user to get it: F12 key → « Console » tab, copy the red line; for server code: the server log (locally: the terminal of the « lancer en local » command; online: the host's logs); for the database: the message returned.

**Search the files first**; ask only for the rest, with fictitious data (common rule 6).

### 2. Find the cause (before any fix)

1. **Reproduce or locate**: link the message to the file and line; otherwise, follow the action's path (button → event handling → function → storage or server call → access control).
2. **Diagnostics**: the automatic checks of « Commandes du projet » in `docs/technical.md` (lint, types…), filtered on the file concerned, and `pulse-aidd verifier`; the « construire » command if the error appears only online; for a denied access or invisible data, the rules described in « Données et contrôle d'accès » (and the file where they are written). If no check command exists (all « aucune »), say so and propose adding some with `/pulse:tech`. Message or code specific to the technology: look up its exact meaning in its official documentation.
3. **Look for errors with the same cause** (one omission repeated elsewhere).
4. **Distinguish symptom from cause**: state the cause in one sentence (« le script est chargé avant que le bouton existe dans la page »). Several hypotheses possible: check them one by one.

| Symptom | Usual cause |
|---|---|
| Module, import or file not found | misspelled path or name, element not exported, dependency not installed (« installer » command of « Commandes du projet »), or page opened directly from the disk instead of the « lancer en local » command |
| Database or server denies a legitimate action | access control rule missing or too strict for this action (« Données et contrôle d'accès »): fix the rule, without opening it to everyone |
| Empty list although the data exist | read access control rule missing for this user, or wrong filter |
| Works locally, not online | environment variable not entered at the host (« Secrets et variables d'environnement »), file not published or outside the published folder (« Organisation des fichiers »), « construire » command failing |
| Type error (incompatible types) | fix the data at the source rather than force the type |

### 3. Choose the fix

Assess 1 to 3 solutions on: **fixes the cause**, **preserves what works**, **the smallest change**, **consistent with the existing code**. Discard any "fix" that weakens security or checks: disabling an access control or lint rule, ignoring or bypassing a type warning, opening access to everyone, moving a key to the client side, interpreting as HTML an input that must display as text.

If the fix **changes the expected behavior** (a business rule, a screen): it is a decision; put it to the user (AskUserQuestion), and propose updating the user story. Otherwise (even if storage or calculation change), go on with the best solution, announced in one sentence. A choice the memory, spec or plan already makes (amounts in cents, column type) is decided: apply it, with a migration that converts any existing data, instead of asking.

### 4. Reproduce with a test

When the cause lies in a rule a program can observe (calculation, validation, access right, data, response): apply `pulse-aidd reference fix/test-regression.md` (test checked red, then frozen). Cause in the display, the environment or a tool's configuration: say so in one sentence (« Cette erreur se voit à l'écran : nous vérifierons ensemble, après la correction, que tout est revenu. »), then step 5.

### 5. Fix

- A fix that fits in 5 files at most is entrusted to `pulse:fixer` (Agent tool, `model: "sonnet"`), per its "Behavior fix" section. The message gives: the error or symptom, the cause found, the chosen solution, the files, the quality families (`clean-code`, plus `composants` for the interface, `securite` for a server entry point, an action, a route or the database, `organisation` for a created file), the frozen tests of step 4 and the command that proves the fix (this test, a check of « Commandes du projet », or the path to redo). More than 5 files: one request per group of 5 at most, each file in a single group; each message restates the whole cause and the whole chosen solution, the groups run one after the other, and the result is reviewed at the end. The fixer loads the families itself; run `pulse-aidd qualite <famille>` here only when this conversation writes the fix.
- Agent unavailable: `pulse-aidd agent fixer`, then apply its "Behavior fix" section in this conversation.
- Review its report and changes (`git diff -- <fichiers>`): they keep to the chosen solution. If the fixer reports another solution (« Une autre solution paraît nécessaire »), go back to step 3 with the user.
- Manual action needed (access rule in a console, variable at the host): guide the user step by step.

### 6. Prove

- Test of step 4: green, then released (`fix/test-regression.md` § 2).
- Run the diagnostics of step 2 again on the files touched: zero errors, old or new.
- `pulse-aidd impact <fichiers corrigés>`: run the tests cited, then copy its `a-reessayer` sentence to the user when it names a page.
- **The user redoes the action** that failed (same path, same fictitious data): « Est-ce que ça fonctionne maintenant ? » → « Oui » / « Toujours le même problème » / « Un autre problème est apparu ».
- Failure: back to step 2 with this new element. **Two attempts at most**; then stop, explain where things stand, and propose typing `/pulse:get-help`.

### 7. Explain and retain

```
🩺 Correction
Problème : <ce qui se passait, en une phrase simple>
Cause    : <pourquoi, en une phrase>
Correction : <ce qui a changé> — <fichier:ligne>
Preuve   : <✅ test rouge avant, vert après · ✅ commande et résultat · 🧪 test refait par la personne · ⚪ non vérifié, et pourquoi>
Pour l'éviter : <réflexe à retenir>
```

- **« 💡 La notion du jour »**: the programming concept behind the error (loading order, variable scope, asynchrony, access control…), in 3 to 6 lines. Prefer one absent from the lexicon, then add it there.
- If the fix touches a **plan's task** (listed file, or behavior of its US): a line in the plan's journal (date, task, upcoming commit, « démenti : <problème> » if the task is `[x]`, otherwise « correction : … »), committed with the fix.
- If the cause is a **trap that can come back**: propose adding it to the memory (section « Pièges et leçons » of `aidd_docs/memory/technical.md`), showing the exact line.

Finish with the end-of-command block. Next step: `/pulse:review` if the fix touches a task in progress or several files, otherwise `/pulse:commit` (message `fix(<Tâche>): …`, or `fix: …` outside a task).

## Examples

- `/pulse:fix "le bouton Ajouter ne fait rien"`: the cause in one sentence, the fix, then the user redoes the action to confirm everything works.
- `/pulse:fix "le total oublie la remise"`: a test shows the error, the fix makes it pass, it stays in the project.
- `/pulse:fix` without argument: a single round of questions before any search.

## Command references

!`pulse-aidd contexte fix --partie 1`

!`pulse-aidd contexte fix --partie 2`
