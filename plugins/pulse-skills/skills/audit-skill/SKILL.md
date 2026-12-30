---
description: Auditer une skill, un dossier de skills ou un plugin selon les règles d'optimisation ; les constats s'écrivent dans un rapport, les skills auditées restent telles quelles
argument-hint: "[chemin d'une skill, d'un dossier de skills ou d'un plugin] (par défaut : les skills et agents du projet, .claude/)"
disable-model-invocation: true
allowed-tools: Bash(pulse-skills contexte audit-skill) Bash(pulse-aidd skill mesurer *) Bash(pulse-aidd skill verifier *) Bash(pulse-aidd skill empreinte *) Bash(pulse-skills modele audit-skill/*) Bash(pulse-skills reference *) Bash(pulse-skills agent skill-auditor) Bash(pulse-skills declenchement preparer *) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd reference gestes.md) Bash(pulse-aidd reference secrets/fuite.md) Read Glob Grep Write(docs/audits-skills/**)
---

# /pulse-skills:audit-skill – Audit skills

## Goal

Say whether one or more Claude Code skills follow rules K1 to K14, and what each fix would gain. The result is a report in `docs/audits-skills/`; the skills stay as is.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-skills contexte audit-skill` and read its whole output, saved file included) throughout the command.

- Apply the "Skill rules" (same context): each finding cites its rule `K<n>`.
- Write only in `docs/audits-skills/`.
- Explain each technical term the first time, in simple words: « une skill (une compétence que Claude Code charge : un dossier avec son fichier `SKILL.md`) », « la description (la phrase qui dit à Claude quand utiliser la skill) », « le contexte (le texte que Claude garde en tête pendant le travail) », « les jetons (l'unité que compte Claude, environ 2,4 caractères en français, 2,8 en anglais) ».

## Context

Target: `$ARGUMENTS` (empty = the project's skills and agents, `.claude/`).

Files of this command: [assets/rapport.md](assets/rapport.md).

The target can be a skill (its folder or its `SKILL.md`), an agent (`agents/<nom>.md`), a folder of skills, a project's `.claude/` folder or a whole plugin.

## Role

- The main conversation orchestrates and keeps all the rest of the flow.
- The agent **`pulse-skills:skill-auditor`** judges the skills read-only (duplicates, usefulness, loading, validations, recipient).

## Process

### 1. Choose the target

- With an argument: that target.
- Without argument: the project's skills and agents, `.claude/`. Offer to add the user's personal skills, stored in `~/.claude/skills/` (AskUserQuestion: « Seulement celles du projet (Recommandé) » / « Aussi mes skills personnelles »). Each target gets its report.

### 2. The findings by script

For each target, run these commands and read each output in full. These outputs are the proof of the findings: pass them to the assistants (step 4).

1. `pulse-aidd skill mesurer <chemin>`, then read its first line:
   - `introuvable:` with an argument: the given path does not exist. Say so and ask for the right path.
   - Without argument, `introuvable: .claude`: the project has no skill yet. Say so simply, offer to audit the personal skills or another path, or to create one (suggest typing `/pulse-skills:skill-creator`), and stop without a report.
   - `hors-format:`: this file is not a Claude Code skill. Say so and stop.
   - `skills: 0`: this target contains no skill. Say so in one sentence; if no target remains, offer the personal skills, another path, or to create one (suggest typing `/pulse-skills:skill-creator`), and stop without a report.
   - `mode: resume`: a large folder, one line per skill. Each assistant reads the detail of its batch with `pulse-aidd skill mesurer <chemin d'une skill>`.
2. `pulse-aidd skill verifier <chemin>`. With `mode: resume` (large folder): the count per rule, then the first findings, blocking ones first; each assistant asks for the detail of its batch's skills. With `installe: oui` at the top: the skill comes from an installed plugin. Continue the audit, and say that fixes are made in the plugin's source folder, because an update replaces the installed folder.
3. `pulse-aidd skill empreinte <chemin>`: the fingerprint, size and date of each file, to know later whether the files changed since the audit. With `mode: resume` (large folder), the output gives only the skills that fit, each one whole; for each skill missing from the output, run `pulse-aidd skill empreinte <chemin de cette skill>`.

### 3. The observed usage, with the user's agreement

Offer to count each skill's launches in the history of this computer's Claude Code conversations (`~/.claude/projects/`, last 90 days). Say in one sentence that nothing is sent elsewhere and that Claude Code will ask permission to read this folder (AskUserQuestion: « Oui, lire l'historique (Recommandé) » / « Non, auditer sans l'usage »).

- Yes (agreement given): run `pulse-aidd skill usage` (or `pulse-aidd skill usage --depuis <AAAA-MM-JJ>` for another period). Keep the `usage:` lines of the audited skills (name alone or `<plugin>:<nom>`), the `periode:` line and the `note:` line, which says that the assistants' history is not read. A skill missing from the lines is « non observée sur la période »: it stays in place. An incident, security, recovery or migration skill keeps its place, even with no launch. With `historique: absent`: the usage is « non lu (historique absent) ».
- No: the usage is « non lu ».

### 4. The judgment, in batches

Split the skills into batches of 5 skills at most, each audited agent with the skill that calls it; launch the batches in parallel, in the same message. For each batch, use the Agent tool with **`pulse-skills:skill-auditor`** in `audit` mode. The message gives:

- the `audit` mode and the paths of the batch's skills (the assistant reads the files itself);
- the lines of `mesurer` and `verifier` that concern the batch, with `descriptions-total:` and the `recoupement:` lines (in `mode: resume`, the summary lines);
- the `usage:`, `periode:` and `note:` lines, or « non lu »;
- whether the target is in a Pulse plugin (`pulse`, `pulse-next`, `pulse-skills`).

If the assistant is unavailable, judge by strictly following the method and format of `pulse-skills agent skill-auditor`, read-only.

### 5. The report

Start from the template `pulse-skills modele audit-skill/rapport.md` and write `docs/audits-skills/<nom>-<AAAA-MM-JJ>.md`, in French:

- one report per target: `skills-projet` for `.claude/`, `skills-personnelles` for `~/.claude/skills/`, the plugin's name for a plugin, the skill's name for a single skill;
- if a report with the same name and day exists: replace it;
- the findings of the script and of the assistants, sorted by severity, blocking ones first, each with its fix and its estimated gain.

For a single skill that Claude can launch (`invocable: oui` from `pulse-skills declenchement preparer <dossier>`), offer to try its description (AskUserQuestion: « Essayer le déclenchement (Recommandé) » / « Pas maintenant »). If yes:

1. Write, from the description and the examples, 6 phrases the user would say for this job and 4 similar phrases that belong to another job.
2. Show them, correct them with the user, then save them in `docs/audits-skills/<nom>-phrases.json`.
3. Say that each phrase is a real call to the model, then run `pulse-skills declenchement lancer <dossier> --phrases <fichier>` (Claude Code asks for agreement).
4. Add the trial's summary to the report, under K2.

### 6. Present

- The summary: number of skills audited, of blocking findings, of points to fix and of advice.
- The 3 findings that matter most, each in one everyday sentence, with what the fix brings.
- The estimated gain if everything is fixed, and the link to each report.

End with the end-of-command block. Next step: to apply a skill's fixes with a plan to validate, suggest typing `/pulse-skills:optimize-skill <chemin>`.

## Examples

- `/pulse-skills:audit-skill`: the skills of the user's project are examined; the user chooses whether their launches are counted; a report says what to fix and what it gains.
- `/pulse-skills:audit-skill .claude/skills/rediger-devis`: the audit of a single skill.
- `/pulse-skills:audit-skill plugins/mon-plugin`: all the skills and agents of a plugin, with the duplicates between skills.

## Command references

!`pulse-skills contexte audit-skill`
