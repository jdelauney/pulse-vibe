# Write the page copy

A page text (home, about, services, presentation of an offer) is written in French, in the voice of `docs/voix.md`.

## What makes a good page text

- **One idea per section.** The title states the benefit, in the audience's words.
- **The first sentence carries the most useful fact**: what the reader gets, for whom, where, at what price or within what time.
- **Each section leads to the expected action** (the button or gesture the page targets).
- **One concrete fact per section**: a figure, a name, a place, a lived example.
- **The voice of `docs/voix.md`**: the form of address (« vous » or « tu ») stays the same from start to end; the three tone traits are recognizable; the glossary's words name the things of the trade.
- **Sentences of varied lengths**: short ones to make a point, long ones to explain.

## The facts

The text uses only facts supplied by the user or present in the project (brief, glossary, existing pages). Write « [à compléter : …] » in place of a missing fact and ask the user for it. Never invent a figure, a customer review or a reference.

## The check

`pulse-aidd textes verifier docs/textes/<page>.md` applies the measurable rules of the AI writing tic detector (`skills/rediger/references/detecteur-tics-llm.json`, read by the script). Only the text between `<!-- texte -->` and `<!-- /texte -->` is checked.

- **Errors**: fixed before presenting the text, following the displayed instruction.
- **Warnings**: judged one by one; fixed, or kept with a reason (a proper noun after a colon, a word used in its precise sense).
- **A false finding** (a proper noun, a word taken literally such as « naviguez dans le catalogue ») is kept on its line, with its reason: `<!-- garder LEX-007 : sens littéral, menu du site -->`. The check then files it under « gardé », outside the error count.
- **After three rounds**, present the remaining errors to the user, with the sentence and the instruction: they choose to fix or keep.

## Manual review

These rules require judgment: the check lists them under « À relire ».

| Rule | The question to ask |
|---|---|
| SYN-004 « Placement de l'adjectif » | Would an adjective sound more natural before the noun (« un grand défi » rather than « un défi majeur »)? |
| LIM-003 « Phrases sans verbe » | Does the text have more than two sentences without a conjugated verb? |
| PAT-004 « Redondances » | Do two sections say the same thing in other words? Keep the more precise one. |
| INJ-003 « Registre » | Does the tone vary at least once every 400 words (a question to the reader, a very short sentence, an aside)? |
| BIA-003 « Ancrages concrets » | Does each 300-word section carry a situated fact (date, place, name, figure, example)? |

## Humanize an existing text

Keep the original's facts and intent, at 0.8 to 1.5 times its length. Apply the same check and the same review.
