# Generate an entity (`pulse-aidd pile entite`)

**All the code of one type of information of the spec, written at once**: filtered, sorted and paginated list, creation, modification, deletion, with their tests. The code is that of the recipe `liste`, generalized to 7 field types. Then write only the difference with the spec (business rule, label, special screen).

Prerequisites: the skeleton and the recipe `connexion` (each row belongs to the signed-in user); for `"acces": "admin"`, also the recipe `admin` (the site administration manages all rows).

## 1. The description

Write a JSON file from « Informations manipulées » of the spec, outside the code folders (for example `aidd_docs/tasks/<epic>/facture.entite.json`):

```json
{
  "domaine": "factures", "sujet": "facture", "pluriel": "factures",
  "libelle": "facture", "libellePluriel": "factures", "feminin": true,
  "route": "/factures", "titre": "client",
  "champs": [
    { "nom": "client", "libelle": "Client", "type": "texte", "obligatoire": true, "max": 120 },
    { "nom": "notes", "libelle": "Notes", "type": "texte-long", "max": 2000 },
    { "nom": "quantite", "libelle": "Quantité", "type": "nombre", "min": 0, "max": 9999 },
    { "nom": "montant", "libelle": "Montant", "type": "montant", "obligatoire": true },
    { "nom": "echeance", "libelle": "Échéance", "type": "date", "obligatoire": true },
    { "nom": "statut", "libelle": "Statut", "type": "choix", "valeurs": { "brouillon": "Brouillon", "envoyee": "Envoyée" }, "defaut": "brouillon" },
    { "nom": "payee", "libelle": "Payée", "type": "oui-non" }
  ]
}
```

| Key | Content |
|---|---|
| `domaine` | The glossary domain, lowercase without accents, words separated by hyphens: folders `src/core/<domaine>/`, `src/db/<domaine>/`, `src/features/<domaine>/` |
| `sujet`, `pluriel` | An item and its plural, same spelling rules (`facture`, `factures`): names of the files, classes and table |
| `libelle`, `libellePluriel` | The displayed words, lowercase as in mid-sentence (`facture`, `factures`) |
| `feminin` | `true` for « une facture », `false` for « un client »: agreement in messages (« Facture créée. ») |
| `elision` | Optional: `true` or `false` to force « l'… »; by default, elision before a vowel or an h (« l'article ») |
| `route` | The list's address (`/factures`); modification is at `<route>/<id>`; both pages are in `app/(connecte)/` |
| `titre` | The mandatory `texte` field that names an item (at least 20 characters): search, messages, deletion confirmation |
| `acces` | Optional. `proprietaire` (default): each signed-in user manages their rows, pages in `app/(connecte)/`. `admin`: the site administration manages all rows (recipe `admin`), `route` starts with `/admin/`, pages in `app/(admin)/` |
| `public` | Optional, with `"acces": "admin"` only: `{ "route": "/faq", "filtre": "publiee" }`, a read-only list open to everyone, in `app/(public)/`; `filtre` (optional) names an `oui-non` field: only rows where it is yes appear |
| `champs` | The item's information, in form order |

Each field: `nom` (camelCase without accents: `dateEcheance`), `libelle` (the text shown above the field), `type`, and per type:

| Type | Options | Stored | Entered |
|---|---|---|---|
| `texte` | `obligatoire`, `max` (default 200) | `text` | single-line field |
| `texte-long` | `obligatoire`, `max` (default 5,000) | `text` | text area; absent from the table |
| `nombre` | `obligatoire`, `min`, `max` (integers) | `integer` | integer |
| `montant` | `obligatoire`, `min`, `max` (in euros, 2 decimals) | integer cents, column `<nom>_centimes` | euros (`120,50`), displayed with `Intl` |
| `date` | `obligatoire` | `timestamp with time zone`, at noon UTC | date field, displayed in Paris time |
| `choix` | `valeurs` (at least 2: `{ "cle": "Libellé" }`), `defaut` (otherwise the first value) | database enum | dropdown; list filter; badge |
| `oui-non` | `defaut` (otherwise `false`) | `boolean` | checkbox |

A field without `"obligatoire": true` is optional: left empty, it is stored as `null`. The columns `id`, `utilisateur_id` and `cree_le` are always added: give fields a name other than `id`, `utilisateurId`, `creeLe`, `recherche`, `tri` and `page` (taken by these columns and by the list's address). The description is checked before anything is written: each problem is named.

## 2. Run

```bash
pulse-aidd pile entite aidd_docs/tasks/<epic>/facture.entite.json --essai   # la liste des fichiers, sans rien écrire
pulse-aidd pile entite aidd_docs/tasks/<epic>/facture.entite.json --us US-003
```

`--us` puts the US label at the start of each test title of the entity (« US-003 – … »); then rename the titles after the spec's scenarios (`US-003-2 – …`). The generator writes only new files: a file already present stops everything (the conflicts are listed, nothing is written). Shared helpers already present (`src/lib/helpers/`) are kept as they are when they export what the entity needs. The written files then go through the project's Biome (`biome check --write`).

Then do the displayed steps, in order: missing shadcn components (`npx shadcn@latest add …`, answering no to replacing `button.tsx`), migration (`npm run db:generate`, SQL review, `npm run db:migrate`), address added to the `matcher` of `proxy.ts`, then `npm run check`, `npm run typecheck`, `npm test`.

## 3. What is written

| Layer | Files |
|---|---|
| Business | `src/core/<d>/<sujet>.entity.ts` (class with `versVue()`, type `<Sujet>Vue`, choice values, sorts), `.errors.ts` (`<sujet>-introuvable`), `<sujet>-repository.port.ts` |
| Storage | `src/db/<d>/<sujet>.table.ts`, `<sujet>.repository.ts` (list, find, insert, modify, delete: each query carries the `utilisateurId` condition) |
| Screen and actions | `src/features/<d>/`: `constants/<pluriel>.ts`, `constants/erreur-messages.ts`, `schemas/<sujet>.schema.ts` (Zod shared form ↔ action), `schemas/filtres-<pluriel>.schema.ts` (nuqs), `queries/lister-<pluriel>.query.ts`, `queries/trouver-<sujet>.query.ts` (`notFound()`), `actions/creer-`, `modifier-`, `supprimer-<sujet>.action.ts` (`actionConnectee`), sections `formulaire-<sujet>.tsx` and `tableau-<pluriel>.tsx`, containers for creation, modification, deletion (confirmation that names the item), filters, pagination, list |
| Pages | `app/(connecte)/<route>/page.tsx` and `[id]/page.tsx`, each with its `error.tsx` |
| Tests | schema (unit), repository on the test database (including `@securite`: another user cannot read, modify or delete a row), journey `e2e/<pluriel>.spec.ts` (create, modify, delete) |
| Admin access | Same files, without the `utilisateur_id` column: actions through `actionAdmin`, containers through `adminConnecte()`, pages under `app/(admin)/admin/…`; journey signed in through `connecterAdmin` (Mailpit, `admin@pulse-e2e.test` in `ADMIN_EMAILS` of `.env.local`) |
| Public list | `queries/lister-<pluriel>-publics.query.ts`, `sections/liste-publique-<pluriel>.tsx`, `containers/liste-publique-<pluriel>.container.tsx`, `app/(public)/<route>/page.tsx` and its `error.tsx`; filter test inside the repository's test |
| Shared helpers | `src/lib/helpers/`: `pagination/`, `format/` (`format.ts`, `nombre.ts`), `formulaire/erreurs-de-champs.ts`, `saisie/saisie.ts` (euros ↔ cents, entered day ↔ date) |

Without a business rule, the actions call the repository directly (architecture.md § 5). A rule of the spec (a positive amount, a status transition) is added afterwards: entity method, use case that receives the port, action that calls this use case, and their tests.

## 4. Limits

- One entity per domain: `constants/erreur-messages.ts` belongs to the domain; for a second subject of the same domain, the generator reports this file as a conflict. Then choose another domain, or write the second subject after the first.
- No relation between two entities (an invoice line attached to its invoice): add the column and its choice by hand.
- Amounts are positive or zero; a number is an integer.
- The public list shows the most recent rows first, without filter or sort to choose; it does not exist for a signed-in user's rows, which stay private.

## 5. In the plan

A single task per type of information, after the recipe `connexion`, titled « Entité : <sujet> » (or with the line « Entité : <sujet> »): it keeps the generator's split, like a recipe task (`pulse-aidd verifier-plan` does not report it for its number of files).

- « Fichiers »: « à créer »: the description `aidd_docs/tasks/<epic>/<sujet>.entite.json`, then `src/core/<domaine>/`, `src/db/<domaine>/`, `src/features/<domaine>/`, `app/(connecte)/<route>/` (admin access: `app/(admin)/<route>/`, and `app/(public)/<route publique>/`), `e2e/<pluriel>.spec.ts` · « à modifier »: `proxy.ts` (owner access only)
- « Action manuelle »: `npm run db:migrate` (the user, on their development database)
- « Tests »: the scenarios of the list, creation, modification and deletion; those about row ownership (`@securite`) are covered by the repository test; with admin access, those about restricted access, by the tests of the recipe `admin`.

Each business rule of the spec (a positive amount, moving from one status to another) then gets its own ordinary task.
