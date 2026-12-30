# Tour data format

The tour data lives in the project's Git folder (`git rev-parse --git-path pulse-overview`), under `donnees/`. Only the `pulse-aidd overview` tools write there.

## Inventory (`donnees/inventaire.json`)

`{ "meta": {…}, "elements": [élément, …] }`, written by `pulse-aidd overview collecter`.

An element:

| Field | Content |
|---|---|
| `id` | `type:clé`, stable from one run to the next: `us:US-012`, `critere:US-012-1`, `scenario:US-012-1`, `regle:US-012-R1`, `test:US-012-1@e2e/reserver.spec.ts`, `groupe:<dossier>`, `acteur:<nom>`, `objet:<nom>`, `service:<id>`, `fonctionnalite:<nom>`, `application:application`; collected from the code by the pack: `ecran:/factures/:id`, `entree:/api/x`, `action:<nom>`, `lecture:<nom>`, `champ:<schéma>#<clé>`, `cas:<Classe>`, `entite:<Classe>`, `stockage:<Classe>`, `adaptateur:<Classe>`, `port:<Interface>`, `regles:<chemin>`, `classe:<Classe>`, `table:<nom>`, `enumeration:<nom>`, `fichier:<chemin>`; taken from the memory: `decision:<fichier ou date et titre>`, `piege:<date et titre>` |
| `type` | `application`, `acteur`, `fonctionnalite`, `groupe`, `us`, `critere`, `regle`, `scenario`, `etape`, `test`, `objet`, `service`; from the code: `partie`, `ecran`, `entree`, `action`, `lecture`, `champ`, `cas`, `entite`, `stockage`, `adaptateur`, `port`, `regles`, `classe`, `table`, `colonne`, `enumeration`, `fichier`; from the memory: `decision`, `piege` (linked only to the files and US they cite; « à confirmer » when a cited file has changed since) |
| `titre` | the displayed name, in everyday words |
| `niveau` | `decrit` (read in a document), `repere` (a trace in the code: a test citing the example), `a-confirmer` |
| `raison` | required with `a-confirmer`: why, in one sentence |
| `sources` | `[{ chemin, ligne?, extrait? }]`: path relative to the project, extract of 200 characters at most |
| `liens` | identifiers of the linked elements |
| `relations` | optional, typed links `[{ vers, nature, ligne? }]` (each also in `liens`); `nature`: `importe`, `ecrit`, `lit`, `appelle`, `reference`, `implemente`, `contient`, `herite`, `utilise` (type of a constructor parameter) |
| `details` | what is specific to the type (`etapes` of a scenario, `plan` of a US, `ecart`…); `ecart` is `non-repere` (example meant for an automated test that no test cites) or `non-decrit` (test citing an unknown example; screen, action or processing that no tagged test or plan links to a US); `rattachement: "plan"`: linked to its US by the plan only |

`meta`: `etat` (`redaction` or `fini`), `date`, `versionPulse`, `pack`, `technique`, `parcours` and `ordre` (US in journey and implementation order), `ouvrir` (element the page opens on), `code` (`lecteur`: `pack`, `commun` or `pack+commun`, `pack`, `elements`: what the module collected, `langages`: files read per language; `dependances`: `groupes`, `liens` between groups, `boucles` with their steps, `sens` to check; `complexite`: the 10 most complex functions above 10 paths), `impact` (what the ongoing changes affect, otherwise the last commit: `origine`, `fichiers`, `changes`, `atteints`, `reessayer`, `tests`, `bilan`, `raison`), `perimetre` (`lus` per folder, `exclus`: secret settings files counted without being read, `illisibles`).

## Tour module of a stack pack, common reader

The core's common reader (`scripts/overview/lecteur/`) reads the code in any recognized language (`langages.js`: JavaScript, TypeScript, Vue, Svelte, Astro, Python, Rust, Go, Java, Kotlin, Scala, Groovy, C#, C, C++, Objective-C, Swift, Dart, PHP, Ruby, Elixir, Lua, Haskell, Shell, PowerShell, SQL, Prisma, HTML, CSS; other programming languages for the atlas and complexity only), alone or after the pack's module: it then reads the languages the pack has not read (those of the files of its graph, its groups and its elements, the whole web stack for JavaScript or TypeScript), or all the code if the pack fails; the pack's output comes first. The common reader follows the same contract and returns the same output as a pack module, plus `langages`. It collects imports, functions and complexity, classes and contracts, screens, actions, addresses and fields of common frameworks, tables, settings read from the environment.

The `overview: <chemin>` line of `pulse-pile-<id> info` designates a Node module: `collecter({ racine, fichiers })` returns `{ elements, fichiers, illisibles, dependances?, complexite? }`. `fichiers` is the import graph (`{ "<chemin>": ["<chemin importé>", …] }`); it serves to attach each code element to a US, through a tagged test that imports it (five files at most, links to screens included), otherwise through the plan that names its file. The module runs in a separate process, stopped after 30 s; a malformed element or a source outside the project is discarded and counted. `dependances` (`imports`: `{ "<chemin>": [{ vers, ligne, types? }] }` without the tests, `paquets`, `groupes`, `fourni`: code supplied by Pulse, `sens`: rules `{ depuis, interdit, sauf? }`) is transformed by `scripts/overview/graphe.js`; `complexite`: `[{ chemin, nom, ligne, valeur }]`.

## Written views (`donnees/vues.json`)

`{ "meta": { date, refuses }, "vues": [vue, …] }`, written by `pulse-aidd overview vues` from Claude's draft (`aidd_docs/overview.brouillon.json`, deleted after reading; format and rules: `redaction.md`). The refusals of the last pass go to `donnees/refus.json`.

A view keeps the draft's fields; each written element receives its `niveau`, computed (the weakest of its sources; `repere` only with a source in the code), and its `sources` become `{ id, empreinte }` or `{ chemin, ligne, empreinte }`. At each collection, a view with a source that disappeared or changed receives `aRevoir: true`: it stays displayed with a banner, and the summary requests it again. A draft `{ "reprise": true }` completes the kept views instead of replacing them.

## Page (`donnees/donnees.js`)

`window.PULSE_OVERVIEW = { meta, inventaire, vues }`: the inventory and the views together, loaded by a `<script>` tag (a page opened from disk cannot read a neighboring JSON file).

The page draws the sequence and the database with Mermaid 12.4.1 (`assets/page/vendor/mermaid.min.js`, MIT license, a single file without network access), read by the scripts of the page only.
