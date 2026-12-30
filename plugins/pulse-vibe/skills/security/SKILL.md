---
description: Sécurité du projet - audit complet S1 à S13 et test du cambrioleur, contrôle rapide, en-têtes de sécurité, préparation d'un audit outillé
argument-hint: "[audit | rapide | entetes | preparer] (par défaut : audit)"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte security) Bash(pulse-aidd agent security-auditor) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd secrets historique *) Bash(pulse-aidd secrets inventaire *) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd verifier) Bash(pulse-aidd defauts*) Bash(git status *) Bash(git ls-files *) Bash(git log *) Bash(git grep -n *) Bash(git grep -l *) Bash(pulse-aidd sonder *) Bash(gitleaks detect --config .gitleaks.toml --redact*) Write(docs/securite.md) Edit(docs/securite.md) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd secrets journal *) Bash(pulse-aidd pile secrets fiche *)
---

# /pulse:security – The project's security

## Goal

Check the project's security: full audit S1 to S13 with the burglar test (result in `docs/securite.md`), quick check, security headers, or preparation of a tool-based audit.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte security` and read its whole output, saved file included) throughout the command.

## Context

Requested action: `$ARGUMENTS` (empty = `audit`)

### Choose the action

| Action | When | How |
|---|---|---|
| `audit` (default) | Before a go-live, at the end of the first version or of a group | "Full audit" section below |
| `rapide` | In 2 minutes, at any time: « suis-je dans les clous ? » | Run `pulse-aidd reference security/rapide.md` and apply it exactly (read-only) |
| `entetes` | Configure the security headers (CSP, HSTS…) | Run `pulse-aidd reference security/entetes.md` and apply it; show the configuration before writing it |
| `preparer` | Prepare a tool-based audit (developer, analysis tools) | Run `pulse-aidd reference security/preparer.md` and apply it |

The project's technology is described in `docs/technical.md` (« Pile retenue », « Organisation des fichiers », « Données et contrôle d'accès », « Secrets et variables d'environnement », « Hébergement et mise en ligne »); each action relies on these sections. Absent: report it and suggest `/pulse:tech`. Syntax or configuration specific to the technology: only from its official documentation. For `rapide`, `entetes` and `preparer`, end with the end-of-command block.

## Process

### Full audit

#### Goal

Check the whole project with the Pulse security checklist, then give the user a **manual test sheet** (« le test du cambrioleur ») adapted to their app. Sentence to recall: **« Seul ce que le serveur bloque est vraiment interdit. »**

#### Prerequisites

- Code in the project (`git ls-files` and « Organisation des fichiers » of `docs/technical.md`); otherwise say the audit waits for the first code files, and stop.
- The specs (`aidd_docs/tasks/*/SPEC-US-*.md`) say who may see what; absent: report it and do the audit anyway.

#### 1. Run the security audit

Say that the audit is read-only. Run `pulse-aidd secrets historique` and `pulse-aidd secrets inventaire --sans-hebergeur`. Then call the Agent tool with **`pulse:security-auditor`**, scope `projet`, giving it the project root and the outputs of these two commands (names and types only, no value) for S1. The agent reads the documents and the checklist itself.

If the subagent is unavailable, do the audit **strictly** following the method and format described by `pulse-aidd agent security-auditor`, read-only.

#### 2. Save

Write `docs/securite.md` from `pulse-aidd modele security/securite.md`, shown only when writing it (replaces the previous audit; the history stays in Git).

#### 3. Present

- The overall level (🟢 / 🟠 / 🔴) and the number of blocking points.
- For each ⛔: what a stranger could concretely do, in one sentence, then the proposed fix.
- The ⚠️ as a short list.
- A ⛔ on S1 (key in the code or the history, environment file tracked by Git): apply `pulse-aidd reference secrets/fuite.md` first, before any other fix.

#### 4. The burglar test

Present the sheet adapted to the project as a checklist. Go through it together, **one test at a time**: describe the test, the user does it, then gives the result (AskUserQuestion: « Protégé ✅ » / « Faille ❌ » / « J'ai besoin d'aide pour ce test »). Copy the results into `docs/securite.md`.

#### 5. Fix

Before the first code fix: `pulse-aidd qualite securite` and, with a stack pack, `pulse-aidd pile contexte implement`; fix per their instructions. Before fixing S9: start from the template `pulse-aidd modele confidentialite.md`.

Offer to fix the points in priority order (AskUserQuestion: « Corriger les points bloquants maintenant (Recommandé) » / « Tout corriger » / « Plus tard »). Explain each fix in one line. Fix access control in the code or rules file named by « Données et contrôle d'accès »; if it must also be applied by hand in the database or at the provider (admin console), guide the user step by step, from the official documentation. After a fix, redo the manual test concerned.

End with the end-of-command block. Next step: `/pulse:review` then `/pulse:commit` if fixes were made.

## Examples

- `/pulse:security`: a security assessment of the user's app, the blocking points explained simply, then tests for them to do, one at a time.
- `/pulse:security rapide`: a 2-minute check, without changing anything.
- `/pulse:security entetes`: the configuration is shown before being written.

## Command references

!`pulse-aidd contexte security`
