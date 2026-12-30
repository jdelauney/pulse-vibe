---
description: Raconter l'idée par un entretien guidé et approfondi (arbre de décisions), produire le brief et le glossaire du projet
argument-hint: "[votre idée en une phrase | vos documents]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte brainstorm) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd memoire) Bash(pulse-aidd verifier-brief) Bash(pulse-aidd pile reference *) Bash(pulse-aidd travail-fini) Bash(pulse-aidd pile contexte *) Read Glob Grep Write(docs/brief.md) Edit(docs/brief.md) Write(aidd_docs/tasks/in-progress.md) Edit(aidd_docs/tasks/in-progress.md) Write(aidd_docs/memory/**) Edit(aidd_docs/memory/**) Edit(./CLAUDE.md) Write(docs/lexique.md) Edit(docs/lexique.md)
---

# /pulse:brainstorm – From the need to the brief

## Goal

Reach a **shared understanding** of the idea, then write it down:

- `docs/brief.md`: the idea told **in simple words**, as a story (domain storytelling);
- `aidd_docs/memory/glossary.md`: the business words, **as the interview goes**;
- the decisions made, in the memory (one line, or a decision file if it meets the 3 conditions).

Talk about the **business**: technical matters (database, framework, detailed screens) come later.

## Rules

Apply the "Pulse common rules" (already loaded, at the end of this file; only if a compaction summary replaced them: run `pulse-aidd contexte brainstorm` and read its whole output, saved file included) throughout the command. Likewise apply the "Project memory rules" (same place).

### Interview principles

Apply "Think before writing" (same place): ask the branches marked **key** below as key questions (free-form answer, examples, rephrase and challenge); the others in multiple-choice rounds.

#### 1. A decision tree, explored in rounds

Treat each decision as a branch. Some depend on others (discuss cancellations once you know who books). The **frontier** is every question whose prerequisites are settled.

- One round = the frontier: key questions first, one per message, then the secondary questions in one AskUserQuestion call. If more than 4 remain, ask the most consequential and defer the rest to the next round.
- Secondary questions follow common rule 5; the recommended answer's description says why.
- If a question depends on another question in this round, defer it to the next round.
- After each round: **rephrase in 1 or 2 lines** what is decided (« ✔ Décidé : … »), show progress in one line (« Ronde 3 · encore environ 2 sujets à éclaircir »), recompute the frontier, then ask the next round.

Adapt these typical starting branches to the answers.

| Typical round | Branches |
|---|---|
| 1 | **key** the idea in one sentence (if the argument is empty) · **key** the actors · **key** how it works today and what gets stuck · **key** what would make them say « ça m'aide vraiment » in a month |
| 2 | **validation of the story** (first draft, see § 3) · known constraints (personal data, deadline) |
| 3 and + | the grey areas the story reveals: **key** the central business rule, then secondary rules, edge cases, ambiguous words |

**Work in progress**: after each round or key question, update `aidd_docs/tasks/in-progress.md` (common rule 16) with the decisions made, the words decided and the next question. Delete it (`pulse-aidd travail-fini`) after writing the brief.

#### 2. Search before asking

- Before each round, consult what exists: `docs/`, `aidd_docs/memory/` (above all `glossary.md` and `project.md`), and the code if any; ask the user for the rest. In a project that already contains code, hand the search to the **`pulse:explorer`** subagent and continue meanwhile: defer only the questions that depend on its answer.
- **Keep to the complexity the user mentioned.** If they never spoke of user accounts, the story contains none; you may ask.

#### 3. The story (domain storytelling)

As soon as the idea, the actors and the current situation are known, **write a first draft** (5 to 12 lines):
`Il était une fois **{{Nom}}**, {{ce que c'est}}…` then bullets `L'acteur → action → objet`, with sub-bullets for details. Use fictional, plausible examples (names, objects and situations from the user's trade).

Validating the story is a question of the next round: « Est-ce bien ça ? » → « Oui, c'est ça (Recommandé) » / « Il manque quelque chose » / « Quelque chose est faux ». Then pick out of the story the **grey areas** that change the tool's behavior: the branches of the following rounds.

#### 4. The business words (living glossary)

- **Check against the glossary**: if the user uses a word in another sense than `glossary.md`, point it out at once. « Votre glossaire définit "<mot>" comme X, mais vous semblez parler de Y. Lequel est le bon ? »
- **Sharpen vague words**: when a word is vague or serves two things, propose a precise term. « Vous dites "<mot>" : <sens A>, ou <sens B> ? »
- **Test with concrete scenarios**: invent realistic edge cases that force the boundaries to be defined. « <Un acteur> fait <une action>, puis l'annule juste avant <l'échéance> : que se passe-t-il ? »
- **Write as you go**: as soon as a word is decided, add or correct it in `aidd_docs/memory/glossary.md` (format of the memory rules; file missing: create it from `pulse-aidd modele aidd-memory-glossary.md`, run when writing the first word). Say so in one line: « 📖 Ajouté au glossaire : **<mot>**. »

#### 5. Decisions

When an answer settles a structuring question, note it in the decision list (§ "End of the interview"); propose a **decision file** only if the 3 conditions of the memory rules are met (template: `pulse-aidd modele aidd-memory-decision.md`, run when writing the file).

#### 6. Keep the user at ease

- Use simple words. Note any technical question that comes up for `/pulse:spec`, which will ask it.
- **After the 4th round**, add a question to the round: « On continue d'approfondir ? » → « Continuer (Recommandé) » if structuring branches remain, or « Rédiger le brief maintenant »; the remaining topics then become « Questions ouvertes » of the brief.

## Context

Idea received as argument (optional): `$ARGUMENTS`

### Prerequisites

- If `CLAUDE.md` does not exist: suggest `/pulse:init` first. If the user prefers to continue, accept.
- If `docs/brief.md` exists: ask whether to **complete** it or **start from scratch**. To complete, start from the existing brief's « Questions ouvertes ».
- **Starting documents** (as argument, or `docs/depart/`): apply `pulse-aidd reference documents-depart.md`; ask only for what these documents do not say.

## Process

### End of the interview

The interview is over when **the frontier is empty** or when the user chooses to stop.

1. Present a short **recap**: the summary sentence, the story, the decisions made (« ✔ … »), the words added to the glossary, the questions still open.
2. **Summary sentence**: write it yourself from the validated story (for whom, what problem, what the tool changes), in the user's words, and show it in the recap; reuse as is a sentence already given by the argument. When showing the recap, run `pulse-aidd modele brief.md` in the same message. Then ask (AskUserQuestion): « Rédiger le brief (Recommandé) » / « Je veux corriger quelque chose ».

### Write

1. Write `docs/brief.md` from its template: the summary sentence, the problem, the actors, the validated story, the decisions (« Décidé par vous » / « Proposé par Pulse, accepté »), the « Hypothèses à vérifier », the questions still open (checkboxes), what success looks like. For vocabulary, the brief **refers to the glossary**.
2. Check that `aidd_docs/memory/glossary.md` contains every decided word.
3. Memory: complete the « Vision » section of `aidd_docs/memory/project.md` (summary, target audience, main problem) and add one line per structuring decision under « Décisions importantes », in the decision format of the memory rules (date, « Pourquoi : », source). Show these lines before writing them.
4. Update the description of « Résumé du projet » in `CLAUDE.md` if it still contains `{{…}}`.
5. Run `pulse-aidd memoire` so that the next session loads the glossary.

### Validate

Run `pulse-aidd verifier-brief`: state each finding in one sentence, with its consequence. Show the summary sentence and the story. Ask for validation (AskUserQuestion: « Valider » / « Modifier quelque chose »). « Modifier quelque chose »: correct, then ask for validation again. Put the points left aside in « Questions ouvertes ».

Finish with the end-of-command block. Next step: `/pulse:prd`, to decide what goes into the first version.

## Examples

- `/pulse:brainstorm "réserver un créneau chez mon coiffeur"`: questions in small series, a first story of the idea to validate, then `docs/brief.md` written with the user's approval.
- `/pulse:brainstorm` when `docs/brief.md` exists: the question « compléter ou repartir de zéro ? », then the interview resumes on the questions left open.

## Command references

!`pulse-aidd contexte brainstorm`
