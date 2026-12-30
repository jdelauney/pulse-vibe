---
description: Créer une skill Claude Code qui respecte les règles d'optimisation, après quelques questions sur son travail
argument-hint: "[ce que la skill doit faire] (vide : la première question vous le demande)"
disable-model-invocation: true
allowed-tools: Bash(pulse-skills contexte skill-creator) Bash(pulse-aidd skill mesurer *) Bash(pulse-aidd skill verifier *) Bash(pulse-skills modele skill-creator/*) Bash(pulse-skills reference *) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd reference gestes.md) Bash(pulse-aidd reference secrets/fuite.md) Read Glob Grep Write(.claude/skills/**) Edit(.claude/skills/**)
---

# /pulse-skills:skill-creator – Create a skill

## Goal

Write a Claude Code skill with the user: a single job, a clear description, precise permissions, a short flow, and the detail loaded when it serves. The result is an ordinary skill, which works without Pulse.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-skills contexte skill-creator` and read its whole output, saved file included) throughout the command.

- Apply the "Skill rules" (same context), K1 to K14, to the written skill.
- Write an ordinary skill, without `pulse-aidd`: its instructions cite the tools of Claude Code and of the project. In a Pulse plugin, also follow the repository's conventions (step 3).
- Ask only the questions that change what is built; reuse without asking what the argument or the project already says.
- Explain each technical term the first time, in simple words: « une skill (une compétence que Claude Code charge : un dossier avec son fichier `SKILL.md`) », « la description (la phrase qui dit à Claude quand utiliser la skill) », « les autorisations (les commandes que la skill lance sans vous demander) », « le contexte (le texte que Claude garde en tête pendant le travail) », « les jetons (l'unité que compte Claude, environ 2,4 caractères en français, 2,8 en anglais) ».

## Context

Request: `$ARGUMENTS` (empty: the first question asks for it).

Files of this command: [assets/SKILL.md](assets/SKILL.md) (the template of a skill).

Where to store a skill:

- in the project, `.claude/skills/<nom>/`: it follows the project; written without asking;
- for the user, `~/.claude/skills/<nom>/`: in all their projects, on this computer; Claude Code asks for agreement for each file;
- in a plugin, `<plugin>/skills/<nom>/`: Claude Code asks for agreement for each file.

## Process

### 1. Understand the job

Ask the substantive questions one at a time, in this order (common rules 4 and 5):

1. **The job**: what the skill does, from start to end, and what it returns (free answer, as text). If the answer describes two distinct jobs: propose two skills (K1).
2. **The phrases** the user will say to use it (free answer): they give the examples, and the triggers of the description if Claude can launch it.
3. **Who launches it** (AskUserQuestion, the answer recommended by its effects first, K3): « Vous seul, en tapant /<nom> » for a skill that writes, sends, costs or loads a lot; « Vous, et Claude quand la demande s'y prête » for a skill without side effects, useful in the middle of work.
4. **What it touches**: files read and written, commands run, online services (free answer). A push, a deletion, a configuration change or a go-live stays subject to the user's agreement (K4).
5. **Who it speaks to**: the language and tone of what it shows (AskUserQuestion: « En français, en vouvoyant (Recommandé) » / « En français, en tutoyant » / « En anglais »).
6. **Where to store it** (AskUserQuestion: « Dans ce projet, `.claude/skills/` (Recommandé) » / « Pour moi, dans tous mes projets » / « Dans un plugin »). « Pour moi »: `~/.claude/skills/<nom>/`; « Dans un plugin »: ask for the plugin's folder.

Then search the chosen location (Glob `<emplacement>/*/SKILL.md`, and the project's `.claude/skills/*/SKILL.md`) for a skill that already does this job; if there is one, say so (K1). Propose a short name, drawn from the job: lowercase letters, digits and hyphens, 64 characters at most. If the folder `<emplacement>/<nom>/` already exists: leave it as is and propose another name; to improve the existing skill, suggest typing `/pulse-skills:optimize-skill <chemin>`.

### 2. Propose the skill's plan

Show in a short list, with the link of each file to create (common rule 19):

- the name, the location, and the proposed description (K2);
- who launches it, and the permissions: one precise pattern per command run (`Bash(git status *)`, `Write(docs/**)`); sensitive actions go through agreement (K4);
- the steps of the Process, one line each;
- what goes in `references/` (the detail of a mode or step, read at the step it serves, K6), in `assets/` (the file templates) and in a script (work that is counted, checked or moved, K10).

Validate (AskUserQuestion: « Écrire cette skill (Recommandé) » / « Changer quelque chose »). « Changer quelque chose »: adjust, then show the plan and have it validated again.

### 3. Write

Run `pulse-skills modele skill-creator/SKILL.md` and start from this template:

- **Frontmatter**: `name`; `description` in the user's language, starting with what the skill does, then, if Claude can launch it, « À utiliser quand … » with the user's phrases; 50 to 300 characters; in quotes if it contains « : »; `disable-model-invocation: true` if only the user launches it; `allowed-tools` from the plan.
- **Body**: Goal, Rules, Context, Process, Examples, Command references. Write the instructions in English; what the skill shows (questions, messages, reports) and the user's phrases stay in the chosen language and tone, and a rule of the skill says so (K13). The Process ends within the file's first 5,000 estimated tokens (about 14,000 characters in English), because a compaction (the automatic summary of a long conversation) keeps only the start of a skill (K5). In the written skill: one key question at a time, the recommended answer first (K12); positive instructions (K9).
- **References**: the detail of a mode or step in `references/<fichier>.md`, with its condition in the Process ("For a first time: read `references/premiere.md`"); each file under 30,000 characters (K7).
- **Script**: in `scripts/`, it refuses beforehand rather than undoing afterwards, and exits with a clear code (0 done, 1 usage, 2 refused before any change, 3 failure recovered); the skill runs it with a precise pattern in `allowed-tools` (K10).

In a Pulse plugin (its `.claude-plugin/plugin.json` is named `pulse`, `pulse-next` or `pulse-skills`): also follow the repository's `CLAUDE.md` (Pulse structure, command context injected as the last section, ceilings of `budget-contexte.test.js`, wiki page, README and command memo).

### 4. Check and measure

1. Run `pulse-aidd skill verifier <chemin>` and read its output in full; fix each blocking finding and rerun, until none is blocking (code 0). Also fix the points « à corriger » when the fix keeps the validated plan; otherwise, explain them. If a blocking finding remains after three passes: stop there, and show it to the user with the proposed fix.
2. Run `pulse-aidd skill mesurer <chemin>`: the size loaded at launch, the end of the Process, the largest read.

### 5. Present

- The link of each file written.
- What the skill loads: at each launch (characters and estimated tokens), and permanently if Claude can launch it (its description).
- How to launch it: `/<nom>` (in a plugin: `/<plugin>:<nom>`); if Claude can launch it, the phrases that trigger it. If the command does not appear, restart Claude Code.
- The summary of the check (blocking findings, points to fix, advice).

Offer a trial on a real example, and say that the user can then simply describe what is wrong, to get it fixed.

End with the end-of-command block. Next step: suggest typing `/<nom>` with a real example, to try it.

## Examples

- `/pulse-skills:skill-creator rédiger un devis à partir d'une demande client`: a few questions (the user's phrases, who launches it, where to store it), a plan to validate, then the skill written in `.claude/skills/rediger-devis/` and checked.
- `/pulse-skills:skill-creator`: Claude first asks what the skill must do.

## Command references

!`pulse-skills contexte skill-creator`
