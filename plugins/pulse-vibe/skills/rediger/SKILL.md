---
description: Écrire les textes de vos pages (accueil, à propos, services…) dans la voix du site, sans tics d'écriture IA, puis les intégrer si vous le souhaitez
argument-hint: "[page] [--humaniser]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte rediger) Bash(pulse-aidd textes *) Bash(pulse-aidd qualite *) Bash(pulse-aidd reference *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd agent redacteur) Read Glob Grep Write(docs/voix.md) Edit(docs/voix.md) Write(docs/textes/**) Edit(docs/textes/**)
---

# /pulse:rediger – Write the page copy

## Goal

Give each page a French text in the site's voice, with true facts, without AI writing tics. Sentence to say: « On fixe d'abord la voix du site, puis on écrit la page avec vos faits ; le contrôle me signale les répétitions et les tournures à relire, puis je reprends le texte dans la voix du site. »

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte rediger` and read its whole output, saved file included) throughout the command, with "Write the page copy" (same place).

## Context

Request: `$ARGUMENTS` (a page, then `--humaniser` to rewrite its current text)

## Role

The main conversation sets the site's voice, prepares the page sheet with the user, reviews the text and integrates it if the user wishes. The `pulse:redacteur` agent writes the text in `docs/textes/<page>.md`.

## Process

### 1. The voice

If `docs/voix.md` exists, read it and go to step 2.

Otherwise, prepare it from the template `voix.md`:
1. Prefill it from `docs/brief.md`, the glossary (`aidd_docs/memory/glossary.md`) and the three personality words of `docs/design.md`, if they exist.
2. Ask the remaining questions, one at a time: « vous » or « tu », and the three tone traits (AskUserQuestion, suggested answers); the site's promise in one sentence and the words to avoid (free answer, as text).
3. Show the file; write it to `docs/voix.md` after the user's approval.

### 2. The page

1. The target page: the argument, otherwise a question (AskUserQuestion) with the project's known pages (specs, page code).
2. With `--humaniser`: read the page's current text (or the given file) and go to step 3.
3. Otherwise, one question at a time: the page's goal; its audience; the expected action (the targeted button or gesture); the available facts (figures, names, places, examples). An unknown fact will be marked « [à compléter] » in the text.

### 3. The writing

Launch the `pulse:redacteur` subagent with the page sheet (goal, audience, expected action, facts), the path `docs/textes/<page>.md` and, for `--humaniser`, the original text. Without subagents available: run `pulse-aidd agent redacteur`, read its instructions and write the text yourself.

### 4. The review

1. Rerun `pulse-aidd textes verifier docs/textes/<page>.md`. If errors remain after the writer's three rounds, show them to the user (sentence and instruction): they choose to fix, or to keep the finding with its reason.
2. Review the rules listed under « À relire » per the "Manual review" section of the writing rules; fix each sentence that does not meet them; record what was checked in the file's « Contrôle » section.
3. Present the text, its measurements (sentence length, short sentences, connectors), the kept warnings and the « [à compléter] » marks. Offer to adjust a sentence or a section.

### 5. The choice

Ask (AskUserQuestion):
- **« Garder le document »**: the text stays in `docs/textes/<page>.md`, ready for later.
- **« Intégrer dans la page »**: before writing the code, run and apply `pulse-aidd qualite clean-code` and `pulse-aidd qualite composants` (one call each, same message, read in full). With a stack pack, also apply the context's "Stack pack" section, including the stack sheet to load before writing code; without a pack, follow the page organization described in `docs/technical.md`. Then run the project's checks (« Commandes du projet » of `docs/technical.md`) and show the page to the user.

End with the end-of-command block. Next step: another page with `/pulse:rediger <page>`, otherwise `/pulse:commit`.

## Examples

- `/pulse:rediger accueil`: a few questions about the page (for whom, which button, which facts), then a text to review; the user then chooses to set it aside or put it in the page.
- `/pulse:rediger a-propos --humaniser`: the page's current text is rewritten in the site's voice, without typical AI phrasing.
- `/pulse:rediger services` the first time: the site's voice (« vous » or « tu », tone, promise) is set with the user before writing the page.

## Command references

!`pulse-aidd contexte rediger`
