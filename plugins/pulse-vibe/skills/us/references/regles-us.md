# User story rules (`/pulse:us`, `/pulse:spec`, `/pulse:nouveau`)

## Format

Each US follows the US file template (`pulse-aidd modele us.md`):

- **Identifier**: `US-001`, `US-002`… in build order; when adding to an existing US index, continue after the highest existing number.
- **File**: `aidd_docs/tasks/<epic>/US-XXX-<nom>.md`, `<nom>` taken from the short title.
- **Sentence**: « En tant que {{acteur}}, je souhaite {{action + objet}} afin de {{objectif}} ».
- « Taille » (S, M; split a size L US) and « Dépend de » (the US that must exist first, or « — »).
- « Règle(s) métier »: the rule the example illustrates.
- « Exemple concret » with **realistic, fictional** data (plausible names and situations from the user's trade), rather than « élément A ».
- « Critères d'acceptation »: 2 to 4, each named (« Cas nominal », « Cas d'erreur ou cas limite », alternative case, access), in the format « **Étant donné** contexte, **lorsque** action, **alors** résultat attendu ». **At least one** covers an error or an edge case (empty field, text too long, item not found, unauthorized access).
- « Hors périmètre de cette US »: what it deliberately leaves out.

## INVEST

Each criterion's threshold → otherwise:

- **Independent**: buildable and testable alone, once its « Dépend de » are finished; dependencies in one direction only → regroup or split again.
- **Negotiable**: the need in the end user's words, instead of « base de données », « API », « composant » → rewrite from the end user's point of view.
- **Valuable**: its « afin de » brings a value the end user recognizes → merge it with the US it serves.
- **Estimable**: size S or M without a major unknown → the unknown becomes a question for the user.
- **Small**: one actor, one action (a sentence without « et » or « ou »), at most 4 criteria and one business rule → split it.
- **Testable**: each criterion describes a result **visible** to the end user → rephrase it as an observable result.

## Well filed, and access US

- The US serves its group's goal; otherwise, move it or propose another group.
- Data shared between several people: access US, who sees what (« En tant que <acteur>, je vois seulement mes propres <éléments> »). They will carry the security.

## Definition of Ready

Save a US only when **ready**: it passes INVEST; its criteria are written, including at least one error or edge case; its dependencies are noted (« Dépend de », or « — »); **no blocking question** remains. Then tick its « Prête » section.

## Ticketing

Save per the « Outil de ticketing » line of `aidd_docs/memory/project.md`:

- **always** the files: the US index `docs/user-stories.md` (per its template, each group sorted in build order, with the link to each file) and the files `aidd_docs/tasks/<epic>/US-XXX-<nom>.md`;
- **tool given** (GitHub Issues, Jira, Linear…): also one ticket per detailed US, in build order, with the sentence, the criteria and the link to the file; GitHub Issues through `gh issue create`, another tool through its connector (MCP) if available, otherwise say so and keep the files alone. Copy each ticket's link to the « Ticket » line of its US;
- **line missing**: keep the files, and offer to add the line to the project memory (`/pulse:memory`).
