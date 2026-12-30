# Pulse project memory

Project memory (`aidd_docs/memory/`, committed to Git) is what the AI must know **at every session**: the choices made, the business terms, the pitfalls already met.

## How it loads

```
aidd_docs/memory/*.md            → loaded automatically at every session (memory block of CLAUDE.md)
aidd_docs/memory/internal/**     → read only when the task requires it
aidd_docs/memory/external/**     → read only when the task requires it
```

The memory block of `CLAUDE.md` sits between `<!-- pulse_memoire:debut -->` and `<!-- pulse_memoire:fin -->`. **Only the automatic fill writes it**, when each session opens or on request with `pulse-aidd memoire`.

## Where each piece of information goes

| Information | Destination | Loaded |
|---|---|---|
| Vision, audience, MVP scope, stable product rules, project tools (ticketing tool) | `aidd_docs/memory/project.md` | every session |
| Project-specific code conventions, specific security, technical pitfalls and lessons, technical decisions (the stack: « Stack technique » block of `CLAUDE.md` and `docs/technical.md`) | `aidd_docs/memory/technical.md` | every session |
| Business terms and their shared definition | `aidd_docs/memory/glossary.md` | every session |
| A decision hard to undo (see the 3 criteria below) | `aidd_docs/memory/internal/decisions/NNNN-titre.md` | on demand |
| A useful external document (a service's docs, anonymized client feedback) | `aidd_docs/memory/external/<nom>.md` | on demand |
| A useful but rarely needed detail (long procedure, history of a choice), with a pointer line in the loaded file | `aidd_docs/memory/internal/<sujet>.md` | on demand |
| A replaced or removed fact | `aidd_docs/memory/internal/archive.md` | on demand |
| The detail of the need, screens, tasks | **outside memory**: `docs/` (brief, PRD, US, spec, plan) | — |

A small decision takes **one line**, in « Décisions importantes » of `project.md` or « Décisions techniques » of `technical.md`, in the format `- AAAA-MM-JJ · <décision>. Pourquoi : <raison>. (<source : US, personne, correction ou fichier>)`. If it also has a decision file, the line points to it.

## Writing rules

- **What the code does not show**: an intent, a choice and its *why*, a convention, a pitfall. Point to the file rather than copying code, a schema or the file tree.
- **One fact, one place**: if it already exists elsewhere (memory or `docs/`), point to it.
- **Short**: brief bullets, file and code names in backticks. Files loaded at every session stay under **200 lines and 14,000 characters in total**: at 95% of either limit, startup and `pulse-aidd memoire` report it; then offer `/pulse:memory compacter`, whose agent tightens the memory and moves detail to `internal/` or `docs/`.
- **Current state only**: filled sections, every `{{…}}` replaced, established facts rather than wishes. Correct or delete information that has become false.
- **Real secrets and personal data stay out of memory**: key, password, client name or email.
- **In French**, explaining each technical term.
- **The user approves** each addition or change: show the proposed line and its destination before writing.
- **Two contradictory facts** (memory or `docs/`): show them to the user, who decides.

## The glossary (`glossary.md`)

- **Decide**: when several words mean the same thing, keep the best one and list the others under « À éviter ».
- **Short definitions**: one or two sentences, what the thing **is**, rather than what it does.
- **Only this project's business terms**; general technical terms (variable, database, API) stay out.
- **Only the meaning of words**: technical details go in the spec.
- Entry format:

```
**<Mot du métier>** :
<Ce que la chose est, en une ou deux phrases.>
_À éviter_ : <autres mots employés pour la même chose>
```

## Decisions (ADR)

Offer a decision file **only if all three conditions are met**:

1. **Hard to undo**: changing one's mind later would be costly.
2. **Surprising without context**: someone reading the code would wonder « pourquoi ont-ils fait ça ? ».
3. **Result of a real choice**: one option picked among real alternatives, for precise reasons.

Otherwise, one line in the « Décisions » section, or nothing at all.

Examples worth a decision: « Les données restent dans le navigateur (pas de compte) », « Pas de paiement en ligne : facture envoyée par email », « Données hébergées dans la région exigée par la loi applicable ».

Numbering: take the highest number in `internal/decisions/` and add 1 (`0001-…`, `0002-…`). Create the folder only at the first decision.

A convention verifiable in the code can carry its check: `pulse-aidd reference regles-controlees.md`.
