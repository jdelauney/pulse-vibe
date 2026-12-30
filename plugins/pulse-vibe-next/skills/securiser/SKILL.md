---
description: Mettre la sécurité d'une application Next.js existante au niveau du pack - relever, comparer, corriger avec votre accord, prouver sur une construction de production, puis rendre une fiche
argument-hint: "[relever] (par défaut : tout le parcours ; relever = seulement l'état des lieux, sans rien modifier)"
disable-model-invocation: true
allowed-tools: Bash(pulse-pile-next contexte securiser) Bash(pulse-aidd reference fichiers-projet.md) Bash(pulse-aidd reference cycle.md) Bash(pulse-aidd reference gestes.md) Bash(pulse-aidd reference secrets/fuite.md) Bash(pulse-aidd pile reference *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile contexte *) Bash(pulse-aidd agent fixer) Bash(pulse-aidd agent implementer) Bash(pulse-aidd defauts*) Bash(pulse-aidd sonder *) Bash(pulse-aidd verifier) Bash(npm run check) Bash(npm run typecheck) Bash(npm test) Bash(npm run build) Bash(npm run test:e2e) Bash(npm ci --dry-run *) Bash(npm audit *) Bash(git status *) Bash(git diff *) Bash(git log *) Bash(git ls-files *) Bash(git grep -n *) Bash(git grep -l *) Read Glob Grep Write(docs/securite-next.md)
---

# /pulse-next:securiser – Bring security up to the pack's level

## Goal

Bring a Next.js application already built with the pack (even an old version) to the current pack's security level, without breaking anything: each protection added is proven on a local production build. The user gets a short sheet, `docs/securite-next.md`: what is protected, the choices made, the accepted risks and the checks to redo online.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-pile-next contexte securiser` and read its whole output, saved file included) throughout the command.

- Wait for the user's approval of the step 3 list before any change. `relever` stops after step 3.
- Each fix has its test, or its proof by `sonder`; a fix without proof stays « à vérifier » in the sheet.
- Stop any server started by the command at the end, and only that one (step 5).

## Context

Requested action: `$ARGUMENTS` (empty = the full path)

If `docs/technical.md` does not declare the pack (« **Pack de pile Pulse** : next »): say so, and suggest `/pulse:security`, which applies to any technology. Pack references, each read in full at its step: `pulse-aidd pile reference grille-securite.md` (17 points, proofs, accepted choices), `pulse-aidd pile reference migrations.md` (upgrade notes, each with its sign), `pulse-aidd pile reference fiche-securite.md` (template of the sheet).

## Role

- The main conversation surveys, compares, presents, proves and writes the sheet.
- Fixes go to `pulse:fixer` (5 files at most per request) or to `pulse:implementer` (a broader migration note), through the Agent tool with `model: "sonnet"`; agent unavailable: `pulse-aidd agent fixer` (or `implementer`), then apply its instructions in this conversation.

## Process

1. **Survey** (read-only):
   - the original version: the signs of each note of `migrations.md`, present or absent;
   - the recipes applied: their characteristic files (`pulse-aidd pile recette <nom>` gives the list);
   - the external services: CSP sources in `next.config.ts`, `remotePatterns`, scripts, embedded frames, pop-up windows (payment, sign-in through another site);
   - the service routes (`app/api/**/route.ts`: cron, webhook, health) and the content shared by link;
   - `npm test` (with `tests/securite.test.ts` if it exists), `pulse-aidd defauts`, `npm ci --dry-run --ignore-scripts`, `npm audit --omit=dev --audit-level=high`.
2. **Compare** with the grid (`grille-securite.md`): for each of the 17 points, "in place" (with its proof), "to fix" (the migration note or the fix), or "choice to make". `tests/securite.test.ts` absent: its migration note is the first fix.
3. **Present** to the user, in simple words and one short list: what is already protected; what will be fixed, in order; the choices that are theirs, each with its consequence (HSTS `includeSubDomains` or `preload`, COEP, recipe `csp-stricte`); the accepted risks and why ("Accepted choices" of the grid). Ask for their approval, fix by fix or for the whole list.
4. **Fix**, in short tasks: one migration note or one grid point per request to the agent, with the files, the test that proves the fix and the command to run. After each group: `npm run check`, `npm run typecheck`, `npm test`.
5. **Prove** on a local production build:
   - `npm run build`, then the production server in the background (`npm run start -- --port <port>`) on a free port, chosen at each try; note its process number;
   - `pulse-aidd sonder http://localhost:<port> --entetes` on `/`, a file of `/_next/static/` (read in the home page's code), `/favicon.ico`, `/robots.txt` and an unknown address: check the eight headers everywhere, without `x-powered-by`;
   - stop this server and its child processes (on Windows: `taskkill /PID <numéro> /T /F`; elsewhere: `kill` of the group), then `npm run test:e2e`, which starts its own server.
6. **Deliver** the sheet `docs/securite-next.md` from `fiche-securite.md`, then the end-of-command block. Tell the user to redo the sheet's check on the site's address after the go-live (a single `strict-transport-security` line).

## Examples

- `/pulse-next:securiser`: the full path, fixes after the user's approval.
- `/pulse-next:securiser relever`: the survey alone, without changing anything.

## Command references

!`pulse-pile-next contexte securiser`
