# Format des données de la visite

Les données de la visite vivent dans le dossier Git du projet (`git rev-parse --git-path pulse-overview`), sous `donnees/`. Seuls les outils `pulse-aidd overview` y écrivent.

## Inventaire (`donnees/inventaire.json`)

`{ "meta": {…}, "elements": [élément, …] }`, écrit par `pulse-aidd overview collecter`.

Un élément :

| Champ | Contenu |
|---|---|
| `id` | `type:clé`, stable d'un lancement à l'autre : `us:US-012`, `critere:US-012-1`, `scenario:US-012-1`, `regle:US-012-R1`, `test:US-012-1@e2e/reserver.spec.ts`, `groupe:<dossier>`, `acteur:<nom>`, `objet:<nom>`, `service:<id>`, `fonctionnalite:<nom>`, `application:application` ; relevés dans le code par le pack : `ecran:/factures/:id`, `entree:/api/x`, `action:<nom>`, `lecture:<nom>`, `champ:<schéma>#<clé>`, `cas:<Classe>`, `entite:<Classe>`, `stockage:<Classe>`, `adaptateur:<Classe>`, `port:<Interface>`, `regles:<chemin>`, `classe:<Classe>`, `table:<nom>`, `enumeration:<nom>`, `fichier:<chemin>` ; tirés de la mémoire : `decision:<fichier ou date et titre>`, `piege:<date et titre>` |
| `type` | `application`, `acteur`, `fonctionnalite`, `groupe`, `us`, `critere`, `regle`, `scenario`, `etape`, `test`, `objet`, `service` ; du code : `partie`, `ecran`, `entree`, `action`, `lecture`, `champ`, `cas`, `entite`, `stockage`, `adaptateur`, `port`, `regles`, `classe`, `table`, `colonne`, `enumeration`, `fichier` ; de la mémoire : `decision`, `piege` (reliés seulement aux fichiers et aux US qu'ils citent ; « à confirmer » quand un fichier cité a changé depuis) |
| `titre` | le nom affiché, en mots de tous les jours |
| `niveau` | `decrit` (lu dans un document), `repere` (une trace dans le code : un test qui cite l'exemple), `a-confirmer` |
| `raison` | obligatoire avec `a-confirmer` : pourquoi, en une phrase |
| `sources` | `[{ chemin, ligne?, extrait? }]` : chemin relatif au projet, extrait de 200 caractères au plus |
| `liens` | identifiants des éléments reliés |
| `relations` | facultatif, liens typés `[{ vers, nature, ligne? }]` (chacun aussi dans `liens`) ; `nature` : `importe`, `ecrit`, `lit`, `appelle`, `reference`, `implemente`, `contient`, `herite`, `utilise` (type d'un paramètre du constructeur) |
| `details` | ce qui est propre au type (`etapes` d'un scénario, `plan` d'une US, `ecart`…) ; `ecart` vaut `non-repere` (exemple prévu pour un test automatique qu'aucun test ne cite) ou `non-decrit` (test qui cite un exemple inconnu ; écran, action ou traitement qu'aucun test étiqueté ni aucun plan ne relie à une US) ; `rattachement: "plan"` : relié à son US par le plan seulement |

`meta` : `etat` (`redaction` ou `fini`), `date`, `versionPulse`, `pack`, `technique`, `parcours` et `ordre` (US dans l'ordre du parcours et de réalisation), `ouvrir` (élément sur lequel la page s'ouvre), `code` (`lecteur` : `pack`, `commun` ou `pack+commun`, `pack`, `elements` : ce que le module a relevé, `langages` : fichiers lus par langage ; `dependances` : `groupes`, `liens` entre groupes, `boucles` avec leurs étapes, `sens` à vérifier ; `complexite` : les 10 fonctions les plus complexes au-dessus de 10 chemins), `impact` (ce que touchent les changements en cours, sinon le dernier enregistrement : `origine`, `fichiers`, `changes`, `atteints`, `reessayer`, `tests`, `bilan`, `raison`), `perimetre` (`lus` par dossier, `exclus` : fichiers de réglages secrets comptés sans être lus, `illisibles`).

## Module de visite d'un pack de pile, lecteur commun

Le lecteur commun du cœur (`scripts/overview/lecteur/`) lit le code dans tout langage reconnu (`langages.js` : JavaScript, TypeScript, Vue, Svelte, Astro, Python, Rust, Go, Java, Kotlin, Scala, Groovy, C#, C, C++, Objective-C, Swift, Dart, PHP, Ruby, Elixir, Lua, Haskell, Shell, PowerShell, SQL, Prisma, HTML, CSS ; les autres langages de programmation pour l'atlas et la complexité seulement), seul ou après le module du pack : il lit alors les langages que le pack n'a pas lus (ceux des fichiers de son graphe, de ses groupes et de ses éléments, la pile web entière pour JavaScript ou TypeScript), ou tout le code si le pack échoue ; la sortie du pack passe d'abord. Le lecteur commun suit le même contrat et rend la même sortie qu'un module de pack, plus `langages`. Il relève imports, fonctions et complexité, classes et contrats, écrans, actions, adresses et champs des cadres courants, tables, réglages lus dans l'environnement.

La ligne `overview: <chemin>` de `pulse-pile-<id> info` désigne un module Node : `collecter({ racine, fichiers })` rend `{ elements, fichiers, illisibles, dependances?, complexite? }`. `fichiers` est le graphe des imports (`{ "<chemin>": ["<chemin importé>", …] }`) ; il sert à rattacher chaque élément du code à une US, par un test étiqueté qui l'importe (cinq fichiers au plus, liens vers les écrans compris), sinon par le plan qui nomme son fichier. Le module tourne dans un processus à part, arrêté au bout de 30 s ; un élément mal formé ou une source hors du projet sont écartés et comptés. `dependances` (`imports` : `{ "<chemin>": [{ vers, ligne, types? }] }` sans les tests, `paquets`, `groupes`, `fourni` : code fourni par Pulse, `sens` : règles `{ depuis, interdit, sauf? }`) est transformé par `scripts/overview/graphe.js` ; `complexite` : `[{ chemin, nom, ligne, valeur }]`.

## Vues rédigées (`donnees/vues.json`)

`{ "meta": { date, refuses }, "vues": [vue, …] }`, écrit par `pulse-aidd overview vues` à partir du brouillon de Claude (`aidd_docs/overview.brouillon.json`, effacé après lecture ; format et règles : `redaction.md`). Les refus du dernier passage vont dans `donnees/refus.json`.

Une vue garde les champs du brouillon ; chaque élément rédigé reçoit son `niveau`, calculé (le plus faible de ses sources ; `repere` seulement avec une source dans le code), et ses `sources` deviennent `{ id, empreinte }` ou `{ chemin, ligne, empreinte }`. À chaque collecte, une vue dont une source a disparu ou changé reçoit `aRevoir: true` : elle reste affichée avec un bandeau, et le résumé la redemande. Un brouillon `{ "reprise": true }` complète les vues gardées au lieu de les remplacer.

## Page (`donnees/donnees.js`)

`window.PULSE_OVERVIEW = { meta, inventaire, vues }` : l'inventaire et les vues réunis, chargés par une balise `<script>` (une page ouverte depuis le disque ne peut pas lire un fichier JSON voisin).

La page dessine la séquence et la base de données avec Mermaid 12.4.1 (`assets/page/vendor/mermaid.min.js`, licence MIT, un seul fichier sans accès réseau), lu par les scripts de la page seulement.
