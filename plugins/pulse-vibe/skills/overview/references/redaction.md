# Rédiger les vues de la visite

Vous écrivez le brouillon `aidd_docs/overview.brouillon.json` à partir du résumé de `pulse-aidd overview collecter --pour-claude`, puis `pulse-aidd overview vues` le confronte au projet. Seuls les éléments dont chaque source existe arrivent dans la page ; le niveau (décrit, repéré dans le code, à confirmer) est calculé par Pulse.

## Règles d'écriture

- **Une phrase par élément**, en mots de tous les jours, 80 caractères au plus (200 pour le texte d'une étape de visite). La page décrit l'application à la troisième personne : « Le client choisit un créneau », « L'application vérifie qu'il reste une place ».
- **Un fait, une source citée.** Chaque élément porte `sources` : des identifiants du résumé (`regle:US-002-R1`) ou des lignes du projet (`{ "chemin": "src/…/reserver.action.ts", "ligne": 12 }`, chemin relatif au projet). Écrivez seulement ce que ces sources montrent ; un fait sans source reste hors du brouillon.
- **« prevu »** : ajoutez `"prevu": true` à tout élément tiré d'un exemple ou d'une règle de la spec que le code ne montre pas encore (un enchaînement déduit des scénarios, un état seulement décrit). La page le dessine en pointillés.
- **Les noms du métier** : reprenez les mots du glossaire et des US (« créneau », « réservation ») ; les noms de fichiers, de fonctions ou de tables restent dans les sources.
- Remplissez les vues de la section « Vues attendues » du résumé, avec leurs identifiants ; une vue absente du résumé n'est pas à écrire. Sur un gros projet, les vues arrivent en plusieurs lots : chaque brouillon porte celles du lot en cours. Une vue qui n'a rien à montrer (un processus sans enchaînement entre deux exemples) reste hors du brouillon.

## Format du brouillon

`{ "vues": [ vue, … ] }`. Chaque élément rédigé : `{ "libelle", "sources": [...], "prevu"? }` (la visite : `texte` au lieu de `libelle`).

| Vue | Champs | Contenu |
|---|---|---|
| Carte (`"type": "carte"`, `"id": "carte"`) | `noeuds` : `{ id, zone, libelle, sources }` ; `liens` : `{ de, vers, libelle, sources }` | `zone` : `personnes`, `parties` (de l'application), `donnees` (informations gardées), `services` (extérieurs) ; `de`/`vers` = `id` de deux nœuds |
| Processus (`processus:US-XXX`) | `us` (`US-XXX`) ; `enchainements` : `{ de, vers, libelle, sources, prevu }` | `de`/`vers` : identifiants de scénarios ou de critères de cette US, quand l'un suit l'autre |
| Fiche (`fiche:US-XXX`) | `element` (`us:US-XXX`) ; `regle` : `{ libelle, sources }` | la règle qui compte le plus, réécrite en une phrase simple |
| Visite (`visite:US-XXX`) | `titre` ; `etapes` (3 à 8) : `{ vue, elements, texte, sources }` | `vue` : `accueil`, `arborescence`, `processus`, `carte`, `cycle`, `sequence`, `trajet`, `donnees`, `fiche`, `ecarts` ; `elements` : identifiants montrés, le premier est surligné |
| Cycle de vie (`cycle:<table>`) | `objet` (identifiant de la table ou de l'information), `titre` ; `etats` : `{ id, libelle, sources }` ; `transitions` : `{ de, vers, libelle, sources }` | un `id` d'état court, la valeur dans le code (`confirmee`) ; `de`/`vers` = `id` de deux états |
| Séquence (`sequence:<action>`) | `titre` ; `messages` : `{ de, vers, libelle, sources }`, dans l'ordre | `de`/`vers` : `personne`, `ecran`, `application`, `regles`, `base`, `service` |
| Trajet (`trajet:<clé>`) | `champ` (identifiant `champ:…`), `titre` ; `etapes` : `{ role, libelle, sources }`, dans l'ordre | `role` : `formulaire`, `action`, `regles`, `base`, `service` |
| Noms des classes (`"type": "noms"`, `"id": "noms"`) | `noms` : `{ element, libelle, sources }` | `element` : identifiant de « Classes à nommer » ; `libelle` : ce que fait la classe, en mots du métier |

## Exemples

Bon (carte) : `{ "id": "mail", "zone": "services", "libelle": "Resend envoie les e-mails de confirmation", "sources": ["service:resend", "scenario:US-002-1"] }`
À reprendre : `{ "libelle": "Le module d'envoi gère les notifications" }` (aucune source, et « module », « gère les notifications » ne disent rien de concret).

Bon (processus) : `{ "de": "scenario:US-002-2", "vers": "scenario:US-002-1", "libelle": "Si le créneau est plein, le client en choisit un autre", "sources": ["critere:US-002-2"], "prevu": true }`
À reprendre : le même enchaînement sans `prevu`, alors que seul le critère le dit.

Bon (fiche) : `"regle": { "libelle": "On ne réserve qu'un créneau qui a encore une place", "sources": ["regle:US-002-R1"] }`

Bon (visite, une étape) : `{ "vue": "processus", "elements": ["us:US-002"], "texte": "Le client choisit un créneau ; s'il est plein, l'application le lui dit et il en choisit un autre.", "sources": ["scenario:US-002-2"] }`

Bon (cycle) : états `demandee` « Demandée », `confirmee` « Confirmée », transition `demandee → confirmee` « Une place est libre », chacun sourcé par la colonne de statut (`{ chemin, ligne }`) ou la règle.
À reprendre : un état « Archivée » que ni le code ni les documents ne citent.

Bon (séquence) : `personne → ecran` « choisit un créneau », `ecran → application` « envoie la réservation », `application → regles` « vérifie qu'il reste une place », `application → base` « garde la réservation », `application → service` « demande l'envoi de l'e-mail » ; chaque message sourcé par sa ligne dans l'action ou le cas d'usage.

Bon (noms) : `{ "element": "cas:ReserverCreneau", "libelle": "Réserver un créneau", "sources": ["cas:ReserverCreneau", "us:US-002"] }`
À reprendre : `{ "element": "stockage:DrizzleReservationRepository", "libelle": "Repository Drizzle des réservations" }` (mots du code, pas du métier : « Garder les réservations dans la base »).

Bon (trajet) : `formulaire` « Le client saisit son e-mail », `action` « L'adresse part avec la demande de réservation », `base` « Elle est gardée avec la réservation », `service` « Resend la reçoit pour envoyer la confirmation ».

## Après `pulse-aidd overview vues`

- Code 0 : tout est accepté ; passez à la fin de la commande.
- Code 2 : la sortie liste les refus, un par ligne, avec la correction attendue. Réécrivez le brouillon avec `"reprise": true` et **ces éléments seulement**, corrigés, dans leur vue (`type` et `id` repris) : les éléments acceptés restent, un élément de même `id` (ou de mêmes `de` et `vers`) est remplacé ; des étapes ou des messages fournis remplacent toute la liste (écrivez-la en entier). Un élément dont la source reste introuvable sort du brouillon.
- Code 1 : le brouillon est illisible (la ligne et la colonne sont indiquées) ; réécrivez-le en entier.
- Deux reprises au plus ; ensuite, terminez la commande avec ce qui est accepté.
