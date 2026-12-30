---
description: Créer, actualiser, enrichir ou compacter la mémoire du projet (choix, mots du métier, pièges), chargée par l'IA à chaque session
argument-hint: "[creer | actualiser | compacter | retenir \"leçon ou décision\"]"
disable-model-invocation: true
model: haiku
effort: low
allowed-tools: Bash(pulse-aidd contexte memory) Bash(pulse-aidd agent memory-compactor) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd memoire) Bash(pulse-aidd memoire --controle) Bash(pulse-aidd memoire --a-revoir) Bash(pulse-aidd pile reference *) Read Glob Grep Bash(git status *) Bash(git log *) Bash(git diff *) Bash(wc -l aidd_docs/memory/*) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Edit(./CLAUDE.md)
---

# /pulse:memory – The project memory

## Goal

Say in 3 lines: « L'IA oublie tout d'une conversation à l'autre. La mémoire du projet lui rappelle à chaque session vos choix, vos mots et les pièges déjà rencontrés. Je vous montre chaque ajout avant de l'écrire. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte memory` and read its whole output, saved file included) throughout the command, with the "Project memory rules" (same place).

## Context

Requested action: `$ARGUMENTS`

### Choose the action

- `creer`: the memory is absent, incomplete or still the bare template.
- `actualiser`: verify that the memory still matches the project, then correct it.
- `retenir "…"`: note a lesson, a convention, a domain word or a decision.
- `compacter`: the memory loaded each session nears its size limit (reported at startup or by `pulse-aidd memoire`); an agent tightens and updates it.
- Empty argument: if `aidd_docs/memory/` is absent, do `creer`. Otherwise, ask (AskUserQuestion): « Noter quelque chose (retenir) » / « Vérifier qu'elle est à jour (actualiser) » / « Compléter ce qui manque (creer) »; if the size limit is reported, put « La resserrer (compacter) (Recommandé) » first.

Common prerequisite: `CLAUDE.md` must exist. Otherwise, propose `/pulse:init` and stop.

## Role

The main conversation reads the project, shows each addition or correction and writes after the user agrees. `pulse:memory-compactor` (action `compacter`) tightens the memory below the target and updates it.

## Process

### Action `creer`

**Project with code but no `docs/technical.md`**: create the missing files (step 2) and connect the memory (step 5); then propose typing `/pulse:tech` (it documents the tools observed in the code), and afterwards rerunning `/pulse:memory creer` for the conventions. Fill in the files right away (steps 1, 3 and 4) only if the user asks.

1. **Read the project**: `CLAUDE.md`, the documents in `docs/` (brief, PRD, user stories, spec, plan), `docs/technical.md` if it exists, the project code following its « Organisation des fichiers » (or, failing that, the observed code folders: sources, data schema, server code, configuration), `git log --oneline -20`. Ask only what these files do not say.
2. **Create what is missing**, keeping what exists as is. For each absent file, and only then, display its template and create the file from it: `aidd_docs/memory/README.md` (`pulse-aidd modele aidd-memory-readme.md`), `aidd_docs/memory/project.md` (`pulse-aidd modele aidd-memory-project.md`), `aidd_docs/memory/technical.md` (`pulse-aidd modele aidd-memory-technical.md`), `aidd_docs/memory/glossary.md` (`pulse-aidd modele aidd-memory-glossary.md`); create `aidd_docs/memory/internal/.gitkeep` and `aidd_docs/memory/external/.gitkeep` empty.
3. **Fill in** the created files, and those still the bare template (empty sections, `{{…}}`), from what was read, per the memory rules: vision and scope from the brief and PRD; in `technical.md`, the project-specific conventions, specific security and pitfalls, observed in the code and the plans' design (the stack stays in `docs/technical.md` and the « Stack technique » block); domain words from the brief and code. Write only what the files say and omit the rest (including the `{{…}}`); point out these gaps at the end. No specific convention observed: write in « Conventions propres au projet » the line `- Aucune convention propre relevée (AAAA-MM-JJ).`, so that the next advised step moves on.
4. **Show** the proposed content, file by file, in short form. Ask (AskUserQuestion): « Écrire tel quel (Recommandé) » / « Modifier quelque chose ».
5. **Connect the memory**: apply "Connect and synchronize" below.

### Action `actualiser`

1. **Run the checks**: `pulse-aidd memoire --controle` and `pulse-aidd memoire --a-revoir` (what they report, anchoring and archive: `pulse-aidd reference memory/controle-archive.md`). Put their findings, as is, at the start of the step 3 list, facts to review first.
2. **Then compare** each file of `aidd_docs/memory/` with the real project (`docs/`, code, `git log`), for what the checks do not see. Note:
   - a statement now false, or contradicted by the code or documents;
   - a file or command cited but not found;
   - a fact present in two places (keep a single place);
   - a choice, convention or pitfall visible in the project but absent from the memory;
   - a domain word used in `docs/` or the code but absent from the glossary, or used in two senses;
   - a leftover `{{…}}`, empty section or template comment;
   - a secret or real personal data (remove as a priority);
   - two facts that contradict each other, within the memory or between it and `docs/` (section « À trancher »: the user chooses);
   - a decision without a reason (five at most per pass: propose the reason from the documents and `git log`).
3. **Present** the findings as a short numbered list: file, finding, proposed correction; « À trancher » first, as questions.
   Empty list: say the memory is up to date, then go to "Connect and synchronize".
4. **Ask** (AskUserQuestion, multiple choice) which corrections to apply. Apply only those, line by line; a replaced or removed fact moves down to the archive (`controle-archive.md`).

### Action `retenir`

1. **Understand** what to retain (the argument, or failing that the current conversation). If unclear, ask **one** question.
2. **Set aside** what is outside the memory's role: a passing preference, a working note, something the code already shows, a secret. Explain it in one sentence.
3. **Choose the destination** with the table "Where each piece of information goes" of the rules. For a decision, verify the **3 conditions** of a decision file: only if they are met, prepare that file from its template (`pulse-aidd modele aidd-memory-decision.md`); otherwise, prepare a dated line.
4. **Check duplicates and contradictions**: if the memory already says the same, keep it as is; if it says the opposite, propose **replacing** the old line, which moves down to the archive with the date and reason (`pulse-aidd reference memory/controle-archive.md`).
5. **Show** the exact line (or decision file) and its destination. A decision follows the format of the rules (date, « Pourquoi : », source); a fact about a specific file carries its anchor `(fichiers : … ; AAAA-MM-JJ)`. Ask: « Ajouter (Recommandé) » / « Modifier » / « Abandonner ».
6. Write, then "Connect and synchronize".

### Action `compacter`

Limits of **200 lines** and **14,000 characters** in total for `aidd_docs/memory/*.md`, compaction proposed at **95%** of either, targets **140 lines** and **9,800 characters**.

1. **Verify that the current version is committed**, to be able to go back: if `git status --short -- aidd_docs/memory/` shows files, say in one sentence that memory changes are not committed yet, propose typing `/pulse:commit` first, and stop.
2. **Measure**: `pulse-aidd memoire` (total lines and characters) and `wc -l aidd_docs/memory/*.md` (excluding `README.md`).
3. **Delegate** to the **`pulse:memory-compactor`** subagent: the limits and targets (above), each file's line count and the character total. If unavailable, do the work yourself, following its instructions **strictly** (`pulse-aidd agent memory-compactor`), and say so.
4. **Present** in simple language: lines before → after, then the changes grouped (tightened, moved, corrected, archived), starting with removals and corrections; show `git diff --stat -- aidd_docs/memory/` and the created files. First report any removed secret or contradiction to settle (the user chooses, AskUserQuestion).
5. **Get validation** (AskUserQuestion): « Garder la mémoire compactée (Recommandé) » / « Voir le détail d'abord » / « Revenir à la version d'avant ». To go back: `git restore -- aidd_docs/memory/`, then delete the files the agent created (listed in its reply) and say which.
6. "Connect and synchronize", then next step: `/pulse:commit` (message `docs: mémoire compactée`).

### Connect and synchronize (end of each action)

1. Run `pulse-aidd memoire`.
2. If the output says **the memory block is absent** from `CLAUDE.md`: only then display the block template (`pulse-aidd modele claude-bloc-memoire.md`) and put it in the first of these places that exists: in place of the old section « Gestion de la mémoire (AIDD) », in the « Architecture » section, at the end of the file. Leave the rest of `CLAUDE.md` intact. Rerun `pulse-aidd memoire`.
3. If the output says **a single marker**: restore the marker pair as in the template, then rerun.
4. Verify that the displayed list matches the files of `aidd_docs/memory/`.
5. If the output reports the size limit and the action was not `compacter`: propose `/pulse:memory compacter`.

Explain in one sentence: « À la prochaine session, l'IA chargera automatiquement ces fichiers. »

Finish with the end-of-command block. Next step: the command the user was at (`/pulse:status` to find it).

## Examples

- `/pulse:memory retenir "les prix s'affichent toujours TTC"`: the exact line and its destination are shown; after « Ajouter », the AI will remember it each session.
- `/pulse:memory actualiser`: the list of points now false or missing; the user chooses which to correct.
- `/pulse:memory compacter`: the memory tightened, lines before → after; the user keeps it or returns to the previous version.

## Command references

!`pulse-aidd contexte memory`
