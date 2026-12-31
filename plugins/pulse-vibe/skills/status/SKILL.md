---
description: Où en suis-je ? Étapes faites, tâches à faire, en cours et terminées, état Git, dossiers à part en cours et prochaine étape conseillée, la même que /pulse:init ; propose de supprimer les dossiers à part déjà rassemblés
argument-hint: "[ligne | ligne retirer]"
disable-model-invocation: true
model: haiku
effort: low
allowed-tools: Bash(pulse-aidd contexte status) Bash(pulse-aidd etat *) Bash(pulse-aidd reference *) Bash(pulse-aidd bilan) Bash(pulse-aidd modele *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd sessions *) Bash(pulse-aidd travail-fini *) Bash(pulse-aidd realisation fin) Read Glob Grep Bash(git status *) Bash(gh pr view*) Bash(glab mr view*) Bash(gh run list*) Bash(glab ci status*)
---

# /pulse:status – Where do I stand?

## Goal

Answer « Où en suis-je ? »: steps, tasks, Git state, separate folders and the advised next step.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte status` and read its whole output, saved file included) throughout the command.

This command **reads and summarizes**. It changes only five things, each time with the user's agreement: it clears work in progress that no longer applies (line `ancien: oui` of `pulse-aidd etat`), removes the marker of an interrupted implementation (line `realisation: perimee`), deletes worktrees whose work is already merged, deletes an already merged branch (§ Worktrees) and, with the `ligne` argument, sets the status line (§ The status line).

## Context

Argument: `$ARGUMENTS` (empty: the dashboard; `ligne` or `ligne retirer`: the status line).

## Process

1. **Dashboard**: run `pulse-aidd etat --tableau`. Its lines give the whole dashboard, with no other reading except step 2: progress (`etapes`, `mvp`), next step (`prochaine`, `raison`, `regle`, `aussi`), work in progress (`attente`, `ancien`, `dossier`, `questions`, `realisation`), then one line per item of the format below (`projet`, `pile`, `rythme`, `groupe`, `tache`, `plan`, `git`, `sessions`, `worktree`, `branche-fusionnee`, `menage`, `ci`, `en-ligne`, `referencement`, `seo-suivi`, `revue`, `securite`, `memoire`). With the `questions` key, read only the « Questions en attente » section of the plans to name the US. With a `tableau: illisible` or `suivi: illisible` line: say so in one line with the given reason, mark the items concerned « illisible », and keep the next step.
2. **CI**: if `ci:` is not `aucune` and the tool is signed in, read the last run (`gh run list --limit 1`, or `glab ci status`). A failed last run becomes the next step when `regle` is R21 to R24 (the verdict then moves to « Aussi »), otherwise the head of « Aussi »: `/pulse:fix` with the failed step's message. Always show a failed CI, even during an implementation.
3. **Interrupted implementation**: with the line `realisation: perimee` (stopped for several hours without finishing), say so in one sentence and ask (AskUserQuestion) « La reprendre : tapez `/pulse:spirc US-XXX` (Recommandé) » (or `/pulse:implement US-XXX <Tn>` when the marker names a task) / « La considérer comme terminée » (`pulse-aidd realisation fin`).

### Reply format

```
📍 Projet : <projet> (pile : <pile>)
⏸️ En attente : <décision en attente> — reprendre avec <commande>   (ligne absente s'il n'y a pas de travail en cours)
❓ <N> questions vous attendent — répondre avec /pulse:spirc US-XXX   (ligne absente quand la clé `questions` est absente)

Méthode : ✅ init · ✅ brief · ✅ PRD · ⬜ technique · ⬜ design (facultatif) · ⬜ user stories · ⬜ spec · ⬜ plan
Rythme   : <rythme> (à changer : « rythme rapide », « rythme complet » ou « demande-moi le rythme à chaque fois »)
Groupes  : <groupe 1> : US-001 (spec ✅ plan ✅) · US-002 (spec ✅ plan ⬜) · <groupe 2> : US-004 (spec ⬜)

Tâches – US-XXX <titre>   (lignes `tache`, titre de la ligne `plan`)
  À faire  : T4 …, T5 … (n)
  En cours : T3 … 
  Terminé  : T1 …, T2 … (n)
  Première version (US Indispensables) : 2/6 tâches terminées

Git      : 3 fichiers modifiés non enregistrés · dernier commit « feat(T2): … »   (ligne `git`)
Dossiers à part : us-003-filtre 🔄 en cours (2 enregistrements à rassembler) · us-001-creer ✅ rassemblé, peut être supprimé (ou « aucun »)
Ménage   : 2 fichiers à regarder (debug.png, essai.js) – `/pulse:commit` vous demandera quoi en faire   (ligne `menage` ; absente sans elle)
Sessions : 1 autre session ouverte sur ce dossier (ou « aucune autre »)
Parallèle: US-004 peut avancer en même temps que US-003 (ou ligne absente)
En ligne : https://… (ou « pas encore »)
Référencement : relié le … · dernier rapport le … · prochain conseillé le … (ou « à relier », la prochaine étape dit comment reprendre ; ligne absente avec `en-ligne: non`)
Contrôles: ✅ automatiques à chaque envoi (GitHub) · dernier passage ✅ (ou ⬜ pas encore en place · ❌ dernier passage en échec)
Revue    : T2 – ✅ Validé (date)
Sécurité : dernier audit le … (ou « pas encore »)   (ligne `securite`)
Contrôles: 2 pannes de Pulse ces 7 derniers jours – `/pulse:get-help` prépare une demande d'aide   (ligne `pannes` ; absente sans elle)
Mémoire  : ✅ branchée · glossaire 8 mots · 1 décision (ou « ⚠️ non branchée »)

➡️ Prochaine étape conseillée : <prochaine> — <raison>
   Aussi : <lignes aussi, séparées par « · »>   (ligne absente s'il n'y en a pas)
```

The advised next step is that of the `prochaine`, `raison` and `aussi` lines, SEO tracking signals included (rule R24: `/pulse:seo lancer`, `/pulse:search-console relier`, `/pulse:seo audit`, `/pulse:search-console suivre`), then the CI of step 2. With `ancien: oui`, first ask whether the work in progress is still relevant; if not, clear it (`pulse-aidd travail-fini <dossier>`, with the value of the `dossier` line; without that line, `pulse-aidd travail-fini`).

### Worktrees

After the display, for each `worktree` line, by case:

- **`fusionne=oui modifies=0`**: ask (AskUserQuestion) « Supprimer les dossiers à part déjà rassemblés (Recommandé) » / « Les garder », naming them. If yes, for each: `git worktree remove .claude/worktrees/<nom>` then `git branch -d <branche>` (never `--force` or `-D`: if Git refuses, say so and leave it there). With `sessions` above 0, recall in the question that a session may still be working in that folder.
- **`fusionne=non`**: keep it, and report it with how to resume: « travail en cours dans le dossier à part `us-xxx-<nom>` : `/pulse:spirc US-XXX` (Pulse propose d'y revenir) pour continuer et le rassembler ».
- **`fusionne=oui` with changes**: keep it; report it (« des changements y restent, non enregistrés »).

A `branche-fusionnee` line (merged `feat/us-…` branch without a separate folder; a merge accepted on the site shows only after `git pull`): propose deleting that branch (`git branch -d`, never `-D`).

A merge request still open for a completed plan (`gh pr view`, `glab mr view`): remind the user that it awaits acceptance on the repository's site.

**Parallel work**: when the advised next step concerns a US whose `plan` line cites a `parallele` US still to do, with no `en-cours` task or `worktree` line, add under the « Prochaine étape » line: « 💡 En parallèle, dans une deuxième session Claude Code : `/pulse:spirc US-004` (Pulse proposera un dossier à part) ».

The format above replaces the end-of-command block.

On request (« où perd-on du temps ? », « le bilan des US », « peut-on se fier aux tâches terminées ? »): `pulse-aidd bilan`, presented in one line per US, then what it shows (the US that needed the most corrections, inconclusive tests). Give its `fiabilite` line in one sentence, with its own reservation: « 18 tâches suivies, 2 où une erreur est apparue ensuite » ; « non mesurée » or no reported error is said as such, never as a success. Specify that only errors that went through `/pulse:fix` count.

### The status line (argument `ligne`)

With `ligne` or `ligne retirer`: run `pulse-aidd reference status/ligne.md` and apply it, instead of the dashboard.

## Examples

- `/pulse:status`: a dashboard in a few lines (method, tasks, commits, live site) and the advised next step.
- `/pulse:status ligne`: progress permanently displayed at the bottom of the screen, after the user agrees.
- A separate folder already merged: the command proposes deleting it, and waits for agreement.

## Command references

!`pulse-aidd contexte status`
