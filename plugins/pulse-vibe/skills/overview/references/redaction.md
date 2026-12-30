# Write the tour's views

Write the draft `aidd_docs/overview.brouillon.json` from the summary of `pulse-aidd overview collecter --pour-claude`; `pulse-aidd overview vues` then checks it: only elements whose every source exists reach the page, with a level computed by Pulse.

## Writing rules

- **One sentence per element**, in French, in everyday words, 80 characters at most (200 for the text of a tour step). The page describes the application in the third person: « Le client choisit un créneau », « L'application vérifie qu'il reste une place ».
- **One fact, one cited source.** Each element carries `sources`: identifiers from the summary (`regle:US-002-R1`) or lines of the project (`{ "chemin": "src/…/reserver.action.ts", "ligne": 12 }`, path relative to the project). Write only what these sources show; a fact without a source stays out of the draft.
- **`prevu`**: add `"prevu": true` to any element taken from a spec example or rule that the code does not show yet (a sequence deduced from the scenarios, a state only described).
- **Domain names**: reuse the words of the glossary and the US (« créneau », « réservation »); names of files, functions or tables stay in the sources.
- **The views to write**: only those of the summary's « Vues attendues » section (the current batch), with their identifiers. A view with nothing to show (a process without a sequence between two examples) stays out of the draft.

## Draft format

`{ "vues": [ vue, … ] }`. Each written element: `{ "libelle", "sources": [...], "prevu"? }` (the tour: `texte` instead of `libelle`).

| View | Fields | Content |
|---|---|---|
| Map (`"type": "carte"`, `"id": "carte"`) | `noeuds`: `{ id, zone, libelle, sources }`; `liens`: `{ de, vers, libelle, sources }` | `zone`: `personnes`, `parties` (of the application), `donnees` (stored information), `services` (external); `de`/`vers` = `id` of two nodes |
| Process (`processus:US-XXX`) | `us` (`US-XXX`); `enchainements`: `{ de, vers, libelle, sources, prevu }` | `de`/`vers`: identifiers of scenarios or criteria of this US, when one follows the other |
| Sheet (`fiche:US-XXX`) | `element` (`us:US-XXX`); `regle`: `{ libelle, sources }` | the rule that matters most, rewritten in one simple sentence |
| Tour (`visite:US-XXX`) | `titre`; `etapes` (3 to 8): `{ vue, elements, texte, sources }` | `vue`: `accueil`, `arborescence`, `processus`, `carte`, `cycle`, `sequence`, `trajet`, `donnees`, `fiche`, `ecarts`; `elements`: identifiers shown, the first is highlighted |
| Life cycle (`cycle:<table>`) | `objet` (identifier of the table or information), `titre`; `etats`: `{ id, libelle, sources }`; `transitions`: `{ de, vers, libelle, sources }` | a short state `id`, the value in the code (`confirmee`); `de`/`vers` = `id` of two states |
| Sequence (`sequence:<action>`) | `titre`; `messages`: `{ de, vers, libelle, sources }`, in order | `de`/`vers`: `personne`, `ecran`, `application`, `regles`, `base`, `service` |
| Data path (`trajet:<clé>`) | `champ` (identifier `champ:…`), `titre`; `etapes`: `{ role, libelle, sources }`, in order | `role`: `formulaire`, `action`, `regles`, `base`, `service` |
| Class names (`"type": "noms"`, `"id": "noms"`) | `noms`: `{ element, libelle, sources }` | `element`: identifier from « Classes à nommer »; `libelle`: what the class does, in domain words |

## Examples

Good (map): `{ "id": "mail", "zone": "services", "libelle": "Resend envoie les e-mails de confirmation", "sources": ["service:resend", "scenario:US-002-1"] }`
To redo: `{ "libelle": "Le module d'envoi gère les notifications" }` (no source, and « module », « gère les notifications » say nothing concrete).

Good (process): `{ "de": "scenario:US-002-2", "vers": "scenario:US-002-1", "libelle": "Si le créneau est plein, le client en choisit un autre", "sources": ["critere:US-002-2"], "prevu": true }`
To redo: the same sequence without `prevu`, when only the criterion says it.

Good (sheet): `"regle": { "libelle": "On ne réserve qu'un créneau qui a encore une place", "sources": ["regle:US-002-R1"] }`

Good (tour, one step): `{ "vue": "processus", "elements": ["us:US-002"], "texte": "Le client choisit un créneau ; s'il est plein, l'application le lui dit et il en choisit un autre.", "sources": ["scenario:US-002-2"] }`

Good (cycle): states `demandee` « Demandée », `confirmee` « Confirmée », transition `demandee → confirmee` « Une place est libre », each sourced by the status column (`{ chemin, ligne }`) or the rule.
To redo: a state « Archivée » that neither the code nor the documents cite.

Good (sequence): `personne → ecran` « choisit un créneau », `ecran → application` « envoie la réservation », `application → regles` « vérifie qu'il reste une place », `application → base` « garde la réservation », `application → service` « demande l'envoi de l'e-mail »; each message sourced by its line in the action or use case.

Good (names): `{ "element": "cas:ReserverCreneau", "libelle": "Réserver un créneau", "sources": ["cas:ReserverCreneau", "us:US-002"] }`
To redo: `{ "element": "stockage:DrizzleReservationRepository", "libelle": "Repository Drizzle des réservations" }` (code words, not domain words: « Garder les réservations dans la base »).

Good (data path): `formulaire` « Le client saisit son e-mail », `action` « L'adresse part avec la demande de réservation », `base` « Elle est gardée avec la réservation », `service` « Resend la reçoit pour envoyer la confirmation ».

## After `pulse-aidd overview vues`

- Code 2: the output lists the refusals, one per line, with the expected correction. Rewrite the draft with `"reprise": true` and **these elements only**, corrected, in their view (`type` and `id` repeated): accepted elements stay, an element with the same `id` (or the same `de` and `vers`) is replaced; supplied steps or messages replace the whole list (write it in full). Remove from the draft an element whose source still cannot be found.
- Code 1: the draft is unreadable (line and column are given); rewrite it in full.

