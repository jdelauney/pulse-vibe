# Format des données de la visite

Les données de la visite vivent dans le dossier Git du projet (`git rev-parse --git-path pulse-overview`), sous `donnees/`. Seuls les outils `pulse-aidd overview` y écrivent.

## Inventaire (`donnees/inventaire.json`)

`{ "meta": {…}, "elements": [élément, …] }`, écrit par `pulse-aidd overview collecter`.

Un élément :

| Champ | Contenu |
|---|---|
| `id` | `type:clé`, stable d'un lancement à l'autre : `us:US-012`, `critere:US-012-1`, `scenario:US-012-1`, `regle:US-012-R1`, `test:US-012-1@e2e/reserver.spec.ts`, `groupe:<dossier>`, `acteur:<nom>`, `objet:<nom>`, `service:<id>`, `fonctionnalite:<nom>`, `application:application` |
| `type` | `application`, `acteur`, `fonctionnalite`, `groupe`, `us`, `critere`, `regle`, `scenario`, `etape`, `test`, `objet`, `service` |
| `titre` | le nom affiché, en mots de tous les jours |
| `niveau` | `decrit` (lu dans un document), `repere` (une trace dans le code : un test qui cite l'exemple), `a-confirmer` |
| `raison` | obligatoire avec `a-confirmer` : pourquoi, en une phrase |
| `sources` | `[{ chemin, ligne?, extrait? }]` : chemin relatif au projet, extrait de 200 caractères au plus |
| `liens` | identifiants des éléments reliés |
| `details` | ce qui est propre au type (`etapes` d'un scénario, `plan` d'une US, `ecart`…) ; `ecart` vaut `non-repere` (exemple prévu pour un test automatique qu'aucun test ne cite) ou `non-decrit` (test qui cite un exemple inconnu) |

`meta` : `etat` (`redaction` ou `fini`), `date`, `versionPulse`, `pack`, `technique`, `parcours` et `ordre` (US dans l'ordre du parcours et de réalisation), `ouvrir` (élément sur lequel la page s'ouvre), `perimetre` (`lus` par dossier, `exclus` : fichiers de réglages secrets comptés sans être lus, `illisibles`).

## Vues rédigées (`donnees/vues.json`)

`{ "vues": [] }` : rempli à partir d'une prochaine version (vues rédigées par Claude, chaque fait cité par son identifiant).

## Page (`donnees/donnees.js`)

`window.PULSE_OVERVIEW = { meta, inventaire, vues }` : les deux fichiers ci-dessus réunis, chargés par une balise `<script>` (une page ouverte depuis le disque ne peut pas lire un fichier JSON voisin).
