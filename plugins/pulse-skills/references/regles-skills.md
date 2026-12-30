# The skill rules (K1 to K14)

Used by `/pulse-skills:skill-creator`, `/pulse-skills:audit-skill`, `/pulse-skills:optimize-skill` and the agent `pulse-skills:skill-auditor`. These rules hold for any Claude Code skill: of the project (`.claude/skills/`), of the user (`~/.claude/skills/`) or of a plugin (`skills/`, with its `agents/`). Another format (Cursor rules, `AGENTS.md`) is « hors format ».

## Read a rule

- **Level**: *universal* = holds for any skill; *convention* = recommended: advice, or to fix in a Pulse plugin (`pulse`, `pulse-next`, `pulse-skills`).
- **Severity**: *blocking* (« bloquant ») = wrong or risky skill, to fix before use (code 1 of `pulse-aidd skill verifier`); *to fix* (« à corriger ») = measurable loss of quality or context; *advice* (« conseil ») = improvement.
- **Check**: *script* = `pulse-aidd skill verifier <chemin>` gives the findings, `pulse-aidd skill mesurer <chemin>` gives the sizes; *judgment* = the question to settle by reading the skill.
- **Estimated tokens**: characters ÷ 2.8 in English, ÷ 2.4 in French.
- **Blocking**, in all: description missing or over 1,024 characters (K2); sensitive action allowed in advance or pattern too broad (K4); end of the Process beyond the first 5,000 estimated tokens, without a reload line (K5); command output over 30,000 characters not read in full from the saved file, file beyond the Read tool (K7); tool cited in an agent's instructions but unavailable to it (K11).

## K1 – One skill, one job

Universal · to fix · judgment, helped by the script.

Give each skill a single job, stated by its name and description. Merge two skills that do the same job; if they partly overlap, write in each what sets it apart.

- Script: `recoupement:` of `mesurer` on a folder (6 or more identical lines between two skills).
- Judgment: "Which other skill already does this job? Is this one still useful?" With the observed usage (`pulse-aidd skill usage`, after the user's agreement), a skill with no recorded launch is reported « non observée sur la période » and stays in place; an incident, security, recovery or migration skill keeps its place, even with no launch.
- Before → after: `/pulse:implement` without a task repeated the loop of `/pulse:spirc` → implement does one task, and refers to spirc for the rest.

## K2 – The description: capability, then triggers

Universal · blocking if missing or over 1,024 characters; to fix without « À utiliser quand » for a skill the model can invoke; advice beyond 300 characters permanently loaded · script and judgment.

Start with what the skill does, in one sentence. If the model can launch the skill: add « À utiliser quand … » (or "Use when …") and the user's words. Aim for 50 to 300 characters. The description of a skill the model can invoke, and of each agent, stays permanently loaded. For a skill only the user launches: describe the capability in few words. Put a description that contains « : » in quotes.

- Script: presence, length, « À utiliser quand », unquoted colon; unreadable frontmatter = missing description.
- Judgment: "Do the user's phrases trigger this skill, and only this one?"
- Before → after: agent descriptions « … Utilisé par /pulse:review et /pulse:spirc » (1 KB permanently loaded) → "… read-only (Pulse commands)".

## K3 – Who launches the skill

Convention · advice (to fix in a Pulse plugin) · script (presence of `disable-model-invocation`) and judgment.

Put `disable-model-invocation: true` on a skill that writes, sends, costs or loads a lot of context: the user launches it with `/<nom>`. A skill without side effects, useful to the model in the middle of work, stays invocable by it, with a description that triggers it (K2). A skill that another one calls as a step stays invocable by the model, or loads through a tool (in Pulse: `pulse-aidd etape <commande> --sans-communes`).

- Before → after: `/pulse:explain`, if invocable, would have loaded 27 KB at each « explique » during an implementation → launched by the user.

## K4 – Precise permissions

Universal · blocking (sensitive action allowed in advance, pattern too broad); to fix (`Write`, `Edit(**)`: no precise path) · script and judgment.

Write precise patterns in `allowed-tools`: `Bash(git status *)`, `Write(docs/**)`. Leave to Claude Code's approval request: pushes (`git push`), deletions (`rm`, `git clean`, `git branch -D`), merges, forced pushes, configuration changes (`git config`, `git remote`, `.claude/settings.json`) and production actions (go-live, secrets). Each command the skill or its references have run, sensitive actions aside, is covered by a pattern, and each pattern is used.

- Script: patterns too broad (`Bash`, `Bash(*)`, `Bash(git *)`, `Bash(pulse-aidd *)`…) and patterns that cover a sensitive action.
- Before → after: `Bash(git branch -M main)` in deploy, which overwrites an existing `main` → `git branch -m`, which fails cleanly.

## K5 – Structure and compaction

Position of the Process: universal, blocking (to fix with a reload line placed early) · section structure: convention · script and judgment.

Place the Process early: its end fits in the first 5,000 estimated tokens of `SKILL.md`, because a compaction keeps only the start of this file. Otherwise, write in that start a line that mentions compaction and cites the command that shows the instructions again (its `SKILL.md`; in Pulse, its step with `--sans-communes`). Recommended structure, section titles in English: Goal, Rules, Context, Role (optional), Process, Examples, Command references. A dynamic injection (``!`commande` ``) closes the file, after the Process, followed by a fallback line ("If this context is missing, run … and read its output").

- Script: `processus-fin:` of `mesurer`; sections present; injection placed before the end of the Process.
- Judgment: "After a compaction, does the skill know what to do?"
- Before → after: 22.9 k of common rules injected before the Process → injection `!pulse-aidd contexte <commande>` as the last section, Process within the first tokens.

## K6 – Load at the step that needs it

Universal · to fix · judgment, helped by the sizes of `mesurer`.

Keep in `SKILL.md` the flow and what serves at each launch. Put the detail of a mode or step in `references/`, loaded at the step it serves, with its condition ("For a first go-live: read `premiere.md`"). Store the templates in `assets/`, read when writing.

- Judgment: "Does this text serve at each launch? If not, at which step?"
- Before → after: `/pulse:deploy` loaded the first go-live and production at each update (52,861 bytes) → one reference per mode, read in that mode (21,766 bytes).

## K7 – Under the reading limit

Universal · blocking beyond what a tool shows; to fix: long but complete read, injection too long, truncated rule · script and judgment.

Claude Code saves a command output over 30,000 characters to a file and shows a preview of it: blocking, or to fix (a cost) if the line that cites the command says to read this saved file in full. A file read by the Read tool passes whole up to 2,000 lines and about 25,000 tokens: blocking beyond, to fix beyond 30,000 characters. An injection (``!`commande` ``) loads whole, at each launch: to fix beyond 30,000 characters. In each case, split into separate calls. Read the rules in full, without `head`, `tail` or a pipe that cuts them.

- Script: each file of `references/` and `assets/` (JSON, YAML, CSV data: to fix; « lu par le script seul » or "read only by the script" next to its link: nothing), each injection and each cited `pulse-aidd` display command (other injection: « non mesurée »); `head` or `tail`.
- Judgment: the other cited commands (output under 30,000?).
- Before → after: the reviewer read the security checklist through `| head -60` (S10 to S13 left unread) → one command per family, read in full.

## K8 – One fact, one place

Universal · to fix · script (`recoupement:` on a folder) and judgment.

Write a rule shared by several skills in a common reference, and refer to it from each skill. Keep a rule specific to one skill in that skill's `references/`.

- Before → after: delegation to the implementer copied in spirc and implement (2.2 KB each) → `references/deleguer.md`, read by both.

## K9 – Positive instructions

Universal · advice from 3 negative phrasings in a file · script (count) and judgment.

Say what to do. Keep a prohibition for security or the irreversible, with its alternative ("To undo sent work: `git revert`, the history stays intact").

- Before → after: "Never use `--force`", repeated in four commands although the guardrail refuses it → removed.

## K10 – Deterministic work in a script

Convention · advice (to fix in a Pulse plugin) · judgment.

Give a script the checks, counts, file moves and Git actions. The script refuses beforehand rather than undoing afterwards, and exits with a clear code: 0 done, 1 usage, 2 refused before any change, 3 failure recovered (previous state restored). The skill runs the script and follows its verdict.

- Before → after: `/pulse:pr` moved the commits by hand → `pulse-aidd deplacer-commits <branche>`, which checks before and after.

## K11 – The agents

Cited tools: universal, blocking · the rest: convention · script and judgment.

Give each agent the tools its instructions cite (between backticks, or with the word "tool"): listed in `tools` if the agent has this field (`*`: all), and absent from `disallowedTools`. Convention: `model` written (`haiku`, `sonnet`, `opus`) and a "Use Bash only for …" list that names each command. The delegation message gives paths, not copies. A proof produced by an agent (tests run, check passed) is reused by the next ones.

- Before → after: designer and ui-critic had to run `pulse-aidd contraste`, absent from their Bash list → added.

## K12 – Validations kept

Universal · to fix; in a before / after review, a loss is fixed before the summary · judgment.

Shorten a skill while keeping each key question, validation, stop point and guardrail. Ask one key question at a time, the recommended option first.

- Judgment: "Compared with before, does the skill ask the same questions, at the same stops, with the same refusals?"
- Before → after: `/pulse:us` asked its key questions in a block → one by one, as free answers, none removed.

## K13 – Speak to the recipient

Convention · advice (to fix in a Pulse plugin) · judgment.

Write the instructions in English, and everything the user reads (questions, messages, reports, description in the command menu) in French, or in the other language the skill declares for its recipient. An English skill says so in its rules ("Write everything the user reads in French"). Use the recipient's register. For Pulse: a person without programming experience, addressed as « vous », short sentences, everyday words; an unavoidable technical term is explained in simple words the first time (« la description, la phrase qui dit à Claude quand utiliser la skill »).

- Before → after: « sous-agent » in the pages the user reads → « assistant ».

## K14 – Measure before and after

Universal · to fix · script (`mesurer`).

Measure before and after each change: size loaded at launch, size of each form read (reference, injection, command output). Lower the size ceiling with the gain; raise it only with the measurement and the reason.

- Before → after: "lighter" → `/pulse:tech` loaded 81,629 bytes, 43,337 after (−47%), test ceiling lowered to the measurement.
