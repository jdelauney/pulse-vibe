---
name: skill-manager
description: Create, edit, audit, or prune Claude, Codex, and Cursor skills/rules. Use for SKILL.md, .cursor/rules, AGENTS.md, frontmatter, references, scripts, and skill discovery.
---

When the project has its own skill conventions (`CLAUDE.md`, `AGENTS.md`), they override the structure and length advice below. In this repository, skills under `plugins/` follow the section template and the `allowed-tools` rules of `CLAUDE.md`.

## Target

- One job. Imperative. Every line changes behavior.
- Body under ~40 lines unless the job is genuinely multi-branch.
- Description 50–300 chars: capability first, then `Use when` + trigger words.
- No README, changelog, or theory. No restating model defaults.
- References only for platform or schema detail the body cannot hold. Name the file and when to open it.
- User-only workflows: `disable-model-invocation: true`.

## Write

1. Confirm 2–3 trigger prompts with the user.
2. Pick the platform. Default from the path: `.claude` → Claude, `.agents` → Codex, `.cursor` → Cursor. Ask if unclear.
3. Write frontmatter, then the body: inspect → act → return → stop.
4. Run `bun "${CLAUDE_SKILL_DIR}/scripts/inspect-description.ts" <skill-root>`. Always pass the root: without it, the script inspects only `~/.agents/skills`.

Personal skills live in `~/.agents/skills/<name>/`. Platform layout and frontmatter: [claude-code.md](references/claude-code.md), [codex.md](references/codex.md), [cursor.md](references/cursor.md). Description rules: [description-recommandation.md](references/description-recommandation.md). Vocabulary for choosing how a skill is invoked, splitting it, or sharing reference between skills: [skill-writing-glossary.md](references/skill-writing-glossary.md).

## Audit

For each line: would removing it change behavior? Delete no-ops, duplicates, and stale rules. State the positive target; keep prohibitions only as hard guardrails.

Online research: Context7 for current technical docs; web search for broader research.

Compat: expose a personal skill to Claude Code with a symlink from `~/.claude/skills/<name>` to `~/.agents/skills/<name>`. Do not symlink `~/.cursor/skills`.
