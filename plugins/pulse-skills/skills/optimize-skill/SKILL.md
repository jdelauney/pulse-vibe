---
description: Optimiser une skill Claude Code (moins de texte chargé) en gardant sa qualité, avec un plan à valider et une relecture avant / après
argument-hint: "<chemin d'une skill> (vide : la question vous le demande)"
disable-model-invocation: true
allowed-tools: Bash(pulse-skills contexte optimize-skill) Bash(pulse-aidd skill mesurer *) Bash(pulse-aidd skill verifier *) Bash(pulse-aidd skill empreinte *) Bash(pulse-skills modele audit-skill/*) Bash(pulse-skills reference *) Bash(pulse-skills reference optimize-skill/*) Bash(pulse-skills agent skill-auditor) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd reference gestes.md) Bash(pulse-aidd reference secrets/fuite.md) Read Glob Grep Write(.claude/skills/**) Edit(.claude/skills/**) Write(docs/audits-skills/**) Edit(docs/audits-skills/**)
---

# /pulse-skills:optimize-skill – Optimize a skill

## Goal

Lighten a Claude Code skill (less text loaded, so fewer tokens at each launch) while keeping the quality of what it produces. The summary is added to the audit report, in `docs/audits-skills/`.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-skills contexte optimize-skill` and read its whole output, saved file included) throughout the command.

- Apply the "Skill rules" (same context): each point of the plan cites its rule `K<n>`.
- Keep each key question, validation, stop point, refusal and guardrail of the skill (K12). A text moved to `references/` loads at the step it serves, with its condition (K6).
- Change only what the user validated, after the backup (step 5).
- Explain each technical term the first time, in simple words: « une skill (une compétence que Claude Code charge : un dossier avec son fichier `SKILL.md`) », « la description (la phrase qui dit à Claude quand utiliser la skill) », « le contexte (le texte que Claude garde en tête pendant le travail) », « les jetons (l'unité que compte Claude, environ 2,4 caractères en français, 2,8 en anglais) ».

## Context

Skill: `$ARGUMENTS`, its folder or its `SKILL.md` (empty: ask which one, listing the project's, Glob `.claude/skills/*/SKILL.md`).

Optimize one skill at a time. For an audit without changes: `/pulse-skills:audit-skill`.

## Role

- The main conversation orchestrates and keeps all the rest of the flow.
- The agent **`pulse-skills:skill-auditor`** judges read-only: the audit of the skill, then the before / after comparison.

## Process

### 1. Check the target

1. Run `pulse-aidd skill mesurer <chemin>` and read its first line: `introuvable:` → the path does not exist, say so and ask for the right one; `hors-format:` → it is not a Claude Code skill, say so and stop; several `skill:` lines → ask which one to optimize.
2. Run `pulse-aidd skill verifier <chemin>`. With `installe: oui` at the top (path under `plugins/cache/`, the folder where Claude Code stores installed plugins): leave the skill as is, because the plugin's next update would erase the change. If the plugin's source folder is known (local catalog of `~/.claude/plugins/known_marketplaces.json`), give it; otherwise, say that the fix is made by the plugin's author. Then stop. Next step: suggest typing `/pulse-skills:optimize-skill <chemin dans le dossier source>` from that folder.
3. Run `pulse-aidd skill empreinte <chemin>`: the fingerprint of each file, then the `suivi-git:` line (`oui`: the skill is tracked by Git; `non`: not yet, or outside any repository; `ignore`: excluded by Git).

These three outputs are the "before" measurement: keep them for the summary.

### 2. The audit

- If a report of the day exists (`docs/audits-skills/<nom>-<AAAA-MM-JJ>.md`, named after the skill) and its « Empreinte » section gives, for each file, the same fingerprint as step 1: reuse it, and say so.
- Otherwise: use the Agent tool with **`pulse-skills:skill-auditor`** in `audit` mode, with the skill's path, the lines of `mesurer` and `verifier`, the usage « non lu », and whether the skill is in a Pulse plugin (`pulse`, `pulse-next`, `pulse-skills`). Then write the report from `pulse-skills modele audit-skill/rapport.md`, in French. If the assistant is unavailable, judge by strictly following `pulse-skills agent skill-auditor`, read-only.
- This audit is short (without the observed usage). For a full audit, suggest typing `/pulse-skills:audit-skill <chemin>`.

### 3. The plan, point by point

Run `pulse-skills reference optimize-skill/plan.md` and read its output in full. Draw a numbered plan from the report, following this reference. Add this plan to the report (« Plan d'optimisation »). If the report has no finding: say that the skill is already optimized, and stop.

### 4. The user's validation

Show the plan: each point in one everyday sentence, with its gain, and the link of each file touched (common rule 19). Validate (AskUserQuestion: « Tout appliquer (Recommandé) » / « Une partie » / « Rien »). « Une partie »: ask for the numbers, as text. « Rien »: leave the plan in the report, and stop.

### 5. The backup, always

Before any change, copy the skill's whole folder, with the original names of its files, outside the skill folders, so that Claude Code does not load the copy:

- project skill (in the project's folder): `docs/audits-skills/sauvegardes/<nom>-<AAAA-MM-JJ>/`, written without asking, file by file (Read then Write);
- personal skill (`~/.claude/skills/`), or any skill outside the project: `~/.claude/skills-sauvegardes/<nom>-<AAAA-MM-JJ>/`; say in one sentence that Claude Code asks for agreement for this write.

A binary file (image, font, PDF: recognized by `binaire` in the `reference:` lines of `pulse-aidd skill mesurer`, or by its extension) cannot be copied by Read then Write: list it, and tell the user that it is not in the backup and stays as is, because the optimization leaves it untouched (« copiez-le vous-même si vous le souhaitez »).

If a backup of the same day already exists: keep it without rewriting it, because it holds the state before the day's first optimization.

### 6. Apply

- Apply the validated points, and only them. In the project's `.claude/skills/`, writing needs no request; elsewhere (personal skills, plugin), Claude Code asks for agreement for each file: say so once.
- In a Pulse plugin: also follow the repository's `CLAUDE.md` (ceiling of `budget-contexte.test.js` lowered with the measurement and the reason, tests).
- Run `pulse-aidd skill mesurer <chemin>` and `pulse-aidd skill verifier <chemin>`, then fix each new blocking finding at once.

### 7. The before / after review

Use the Agent tool with **`pulse-skills:skill-auditor`** in `avant-apres` mode, with the `model` parameter set to `opus` (the comparison needs the finest judgment). The message gives two paths, the before (the backup) and the after (the skill), and the applied points.

- `Verdict : aucune perte`: go to the summary.
- `Verdict : pertes (<n>)`: restore each loss following the proposed fix, once, then review a second time with the same assistant (same mode, same model).
- If losses remain after the second review: stop, and state each loss in everyday words (what the skill did before, what it no longer does). Choose (AskUserQuestion: « Remettre la sauvegarde (Recommandé) » / « Garder ainsi »). « Remettre la sauvegarde »: copy each file of the backup back to its place in the skill (a binary file, left untouched, is still in place); a file added by the optimization is removed with the user's agreement (Claude Code asks for it). « Garder ainsi »: the losses go at the top of the summary.

Skill changed during this step: rerun `mesurer` and `verifier`; the summary gives these last measurements.

If the assistant is unavailable, make the comparison by strictly following the `avant-apres` mode of `pulse-skills agent skill-auditor`, read-only.

### 8. The summary

If the description of a skill that Claude can launch changed, and `docs/audits-skills/<nom>-phrases.json` exists: rerun `pulse-skills declenchement lancer <dossier> --phrases <fichier>` (agreement requested) and compare its summary with the audit's.

Add to the report the « Bilan avant / après » of `plan.md`: the sizes and findings before and after, the review's verdict, the points applied and left. Present:

- the gain: characters and estimated tokens saved, at launch and at each read;
- the review's verdict;
- the link of the report and that of the backup (to delete once the user is happy with the result).

End with the end-of-command block. Next step: with `suivi-git: oui` (step 1), once the user is happy with the result, suggest deleting the project's backup before the commit (under `docs/`, it would be committed with the skill; Claude Code asks for agreement to delete it), then suggest typing `/pulse:commit` to commit the optimized skill; otherwise, suggest typing `/<nom>` with a real example, to try it.

## Examples

- `/pulse-skills:optimize-skill .claude/skills/rediger-devis`: a plan in 4 points (« le détail des remises lu seulement quand il y a une remise : 3 000 caractères en moins à chaque devis »), the user validates, the skill is lightened, then reviewed to check that no question or verification was lost.
- `/pulse-skills:optimize-skill ~/.claude/skills/resumer-reunion`: a personal skill; its backup goes to `~/.claude/skills-sauvegardes/`, before any change.

## Command references

!`pulse-skills contexte optimize-skill`
