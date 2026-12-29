# Pulse · Peut-on économiser 30 % sur les 129 fichiers ?

> **Historique du pilote.** Pour continuer dans Claude Code, lire [la campagne Claude et les résultats de K](reprise-K.md). Les chiffres et blocages ci-dessous décrivent une étape antérieure. Les correctifs G et K sont des archives à comparer avec la base française. Le pilote K figure déjà dans le code de cette branche.

**J’estime le gain de G généralisé à environ 5,5 % du texte des 129 fichiers avec o200k_base, et 7,3 % avec cl100k_base.** Pour le premier compteur, cela représente environ 13 248 jetons sur 240 141. Le seuil de 30 % demande de gagner au moins 72 043 jetons dans les fichiers eux-mêmes. Il manque donc environ 58 795 jetons à l’estimation centrale.

**Le candidat anglais K réduit les opérations de 25 à 16 sur un scénario.** Son volume hors cache, sorties comprises, baisse de 2,29 %. Le volume total avec le cache lu augmente de 81,01 %. K reste en essai. La référence française est inchangée. L’objectif de 30 % s’applique à la somme de toutes les consommations du périmètre retenu.

[Inventaire des 129 fichiers](pilote/corpus-o200k_base.csv) · [Sections par ligne](pilote/sections-o200k_base.csv) · [Blocs chargés par les commandes](pilote/blocs.csv) · [Mesures Codex](pilote/rejeu-codex.csv) · [Réponses des 16 agents](pilote/langue-16.csv)

[Tableau des essais réels](pilote/comparaison-consommation.csv) · [Correctif anglais K à examiner](pilote/K.patch) · Dossier de preuves (archive locale, voir les tableaux du dossier pilote) · [Critères du juge](pilote/juge-codex.json)

Le pilote conserve les instructions testées littéralement en français. Les passages optimisés en anglais doivent rester courts, décrire l’action et ses conditions et préserver les libellés et les réponses françaises. La cible de déploiement est une diminution conjointe des opérations et des jetons totaux pour un travail correct en français.

[Tableau des essais réels](pilote/comparaison-consommation.csv) · [Correctif anglais K à examiner](pilote/K.patch) · Dossier de preuves (archive locale, voir les tableaux du dossier pilote) · [Critères du juge](pilote/juge-codex.json)

Le pilote conserve les instructions testées littéralement en français. Les passages optimisés en anglais doivent rester courts, décrire l’action et ses conditions et préserver les libellés et les réponses françaises. La cible de déploiement est une diminution conjointe des opérations et des jetons totaux pour un travail correct en français.

[Lire le correctif anglais K](pilote/K.patch) · [Comparer les six traces](pilote/comparaison-consommation.csv) · [Ouvrir les 38 propositions de découpage](pilote/decoupage-cible.csv) · Télécharger les preuves (archive locale, voir les tableaux du dossier pilote)

## 1. Quel total doit diminuer de 30 % ?

La révision française `99acf1c44a91afdfa47840df5f1b84a7fb382048` contient 35 fichiers de commande, 46 références locales et 48 références partagées. Chaque fichier est compté une seule fois dans la mesure du corpus. Les agents, les modèles de documents, les exemples d’installation et les outils sont comptabilisés séparément. Les CSV distinguent les commandes des références dont elles dépendent. Un zéro dans la colonne de chargement d'une commande désigne son absence du contexte additionnel. Son propre corps est compté séparément.

| Périmètre | Nombre | Jetons source | Jetons dans les contextes de départ, hors corps |
|---|---|---|---|
| Commandes | 35 | 97 646 | Corps séparés |
| Références propres à une commande | 46 | 65 724 | 20 155 |
| Références partagées | 48 | 76 771 | 183 083 |
| Total | 129 | 240 141 | 203 238 |


La variante G a modifié des extraits de trois fichiers du périmètre et un agent. Son agent économise 9 jetons, exclus de la projection sur 129 fichiers. Sur les trois fichiers entiers, le calcul est de 24 + 87 + 277 = **388 jetons sur 7 033**, soit 5,52 %. La référence de découpage représente 71,4 % du gain de ces trois sources. Le résultat de 0,195 % du pilote précédent mesurait la modification de ces quelques passages dans le panier des 35 commandes et 16 agents.

### Estimation selon la méthode

| Hypothèse | o200k_base | cl100k_base | Limite |
|---|---:|---:|---|
| Même densité de modification que G sur les fichiers complets | 5,52 % | 7,26 % | Estimation centrale, seulement trois fichiers |
| Taux distinct des deux commandes et du guide, pondéré par la taille de chaque famille | 12,44 % | 15,73 % | Hypothèse optimiste, un seul guide représente les 94 références |
| Même rendement par jeton de prose repérée que dans les trois sources | 4,96 % | 6,51 % | Le filtre exclut les titres, le code, les citations, les tableaux et les lignes très courtes |
| Toutes les zones de prose repérées réécrites au rendement des seules lignes modifiées | 14,39 % | 19,03 % | Hypothèse haute qui suppose que les contraintes françaises ne limitent pas ce rendement |

Les compteurs donnent une sensibilité au découpage linguistique. Ils ne constituent pas un intervalle de confiance. La première hypothèse suppose une intervention partielle sur chaque fichier, comparable à G. Pour isoler cette estimation, G conserve les passages protégés et le chargement initial. Les chiffres sur les 129 fichiers ne se cumulent pas avec les économies du pilote. Le filtre de prose est un repérage à relire avant chaque lot.

### Deux objectifs distincts

- **Poids des sources.** Si toutes les informations sont conservées, déplacer une section dans une autre référence change le moment de lecture. La consigne existe encore. À 30 % sur les 129 sources, le plafond est de 168 098 jetons. La traduction seule a peu de chances d’y suffire. Mesurer toutes les nouvelles annexes, même si le nombre de fichiers dépasse 129. Imputer au corpus les textes déplacés dans le code, les agents ou les modèles pour ne jamais obtenir un faux gain par changement de périmètre.
- **Poids des instructions effectivement lues.** Pour une commande de chaque type, les corps des 35 commandes représentent 96 995 jetons et leurs 35 contextes 221 761, soit **318 756**. Sur ce total, les références entières reconnues représentent 203 238. Les autres blocs, dont les titres et modèles, représentent 18 523. Ce panier simule une ouverture par commande, sans pack. La traduction G de tous les corps et références à densité constante y économiserait environ 16 563 jetons. Il faudrait encore éviter **79 063 jetons nets** pour atteindre 30 % sur ce panier.
- **Conversation entière.** Entrent également en jeu l’historique, les sorties d’outils, les sous-agents, la mise en cache et les reprises. Il faut mesurer ce périmètre avec les traces réelles. Le gain sur le corpus et celui d’une session répondent à deux questions distinctes.

Après une réécriture de 5,52 %, le gain cumulé sur un même périmètre est 1 − (1 − 0,0552) × (1 − part évitée après réécriture). Les jetons de routage, les appels, les parties relues, les restitutions et les corrections entrent dans la part évitée nette. Le tableau illustre l’arithmétique sur le corpus de départ si ces contenus devaient être lus. Les seuils ne constituent pas une promesse de réduction de chaque branche.
| Part résiduelle évitée | Gain cumulé | Économie équivalente | Écart au seuil de 72 043 |
|---|---|---|---|
| 10,00 % | 14,97 % | 35 937 | -36 106 |
| 20,00 % | 24,41 % | 58 627 | -13 416 |
| 25,00 % | 29,14 % | 69 971 | -2 072 |
| 26,00 % | 30,08 % | 72 240 | 197 |
| 30,00 % | 33,86 % | 81 316 | 9 273 |


Il faut donc éviter **25,91 % du reliquat** dans l’hypothèse centrale sur le même périmètre. Pour le panier des commandes, la proportion de jetons restant à éviter diffère légèrement en raison des modèles. Aucun relevé de fréquence réelle ne permet aujourd’hui de déclarer le seuil atteint.

**Comparaison avec K.** Le même pilote en anglais plus court retire 427 jetons sur les quatre fichiers de départ, dont 418 sur les trois appartenant aux 129. Extrapoler 418 sur 7 033 donne 5,94 % avec o200k_base. Même dans cette hypothèse, le chargement ou la mutualisation doit réduire le reste d’environ 25,57 % pour atteindre 30 %. Cette comparaison statique reste distincte de la mesure des conversations.

**Comparaison avec K.** Le même pilote en anglais plus court retire 427 jetons sur les quatre fichiers de départ, dont 418 sur les trois appartenant aux 129. Extrapoler 418 sur 7 033 donne 5,94 % avec o200k_base. Même dans cette hypothèse, le chargement ou la mutualisation doit réduire le reste d’environ 25,57 % pour atteindre 30 %. Cette comparaison statique reste distincte de la mesure des conversations.

## 2. Où découper en premier

**Priorité au contenu souvent relu.** Les 67 références absentes en entier des contextes initiaux représentent 100 684 jetons de source. Elles peuvent être lues ensuite, en extrait ou par un agent. Les réduire ne change pas mécaniquement le démarrage. Le détail ci-dessous indique les lignes sources avant toute modification. Le poids d’une section mesure le volume disponible si toute la branche est absente. Les titres, l’index, les appels et les reprises réduisent le gain final.

Le chargeur est `bin/pulse-aidd:258–281` pour les modules, puis `284–386` pour les branches. Les règles communes sont lues par les 35 commandes. Les 3 542 jetons de ce document contribuent à eux seuls pour 123 970 jetons, près de 39 % du panier initial. Les règles des tâches arrivent 19 fois, les règles de réalisation 11 fois, celles de relecture 7 fois. Ces modules ont déjà un filtrage utile. Le premier investissement devrait concerner les blocs universels et les modes exclusifs.

### Lot 1 · Réduire les relectures avant de déplacer les règles

1. **Règles communes.** Garder toujours les lignes 5–29, la protection de la personne, les accords, les secrets, les garde-fous avant action, l’obligation de preuve et la langue. Réduire les lignes 30–41 à une règle de localisation avec la commande exacte. Isoler le rapport détaillé de réalisation dans les lignes 65–89 en gardant les messages communs de fin. Les deux sections entières valent 918 jetons. Leur poids maximal cumulé est de 32 130 jetons pour 35 appels, soit environ 10,1 % du panier. Le gain réel sera inférieur, car des éléments restent obligatoires et des commandes utilisent effectivement le rapport.
2. **Contexte déjà présent.** Réutiliser les modes de `bin/pulse-aidd:391–407` lors des enchaînements. Quand le texte est complet, inchangé et visible par le même agent, économiser une nouvelle lecture peut éviter jusqu’à 3 551 jetons pour le noyau, titres compris. Un nouveau sous-agent, une compaction, un fichier modifié ou une partie manquante invalide cette réutilisation. Conserver dans le début du skill le moyen de récupération et la lecture des parties.
3. **Préfixe sobre.** `scripts/charger-regles.js:81–110` injecte le même préfixe lors des lectures de qualité et de tests. Garder la première injection par agent et la lecture obligatoire de chaque famille. Mesurer les répétitions dans le même contexte avant de proposer une option de continuation. Un agent neuf reçoit les consignes intégrales, même si la conversation principale les a déjà lues.
4. **Références communes de tâches, réalisation et relecture.** Garder les déclencheurs et les règles qui s’appliquent dès l’ouverture. Examiner `references/regles-taches.md:1–13`, `references/regles-realisation.md:1–23` et `references/regles-relecture.md:1–18`. Une commande comme la consultation d’état ne devrait relire un guide de réalisation que si elle passe réellement à la réalisation. Comparer les identifiants de règles consommés par chaque branche avant d’ajuster `bin/pulse-aidd:258–272`.

### Lot 2 · Sélectionner les branches avant de demander une référence

Commencer par UI. Le sélecteur doit savoir si l’appel vise une maquette, un audit ou une retouche avant de charger les procédures complètes. À titre d’exemple, un audit n’utilisant ni la branche identité ni la branche maquettes peut éviter jusqu’à 2 900 jetons bruts. Tech devrait charger le choix de pile neuf ou l’observation du projet existant, jamais les deux au même moment. Un projet existant évite alors 1 037 jetons sur la seule branche de comparaison. Consigner les exceptions à la sélection plutôt que de les laisser à l’appréciation du modèle.

Pour l’orchestration, laisser dans le fichier principal l’état, les chemins, les déclencheurs, la priorité des validations, les transitions et les accords. Charger la boucle à sa première tâche, garder la référence tant qu’elle est disponible dans la session. En reprise, reconstruire exactement l’étape puis recharger les règles de son agent. D’autres commandes lancent déjà des étapes sans réinjecter le noyau. Préserver cette optimisation.

### Lot 3 · Le plan et l’organisation des dossiers

Le plan injecte notamment 2 221 jetons de sécurité, 1 258 de stratégie de tests, 1 684 de motifs et 2 260 de modèle avec leurs titres. Les lignes 325–330 du chargeur assurent cette composition. Les sections 42 et 46 du skill demandent ensuite les motifs et les chemins. Garder le contrat actuel de chargement du guide d’écrans car les variantes D, E et F ont cassé `tests/pulse-aidd.test.js:522–524`. Un prochain essai doit conserver le contrôle d’origine et démontrer que le consommateur reçoit tous les motifs nécessaires avant chaque choix d’écran.

Le nommage et les paliers du guide d’organisation sont déjà filtrés par `scripts/charger-regles.js:29–31,91–99`. Le pack peut déjà remplacer la famille organisation. Réserver la **décision détaillée des chemins** au plan. Conserver les conventions dans `skills/tech/SKILL.md:54,95`, le contrôle d’exécution dans `agents/implementer.md:48` et le contrôle indépendant dans `agents/reviewer.md:37–38`. L’agent doit pouvoir relire le point manquant avant de créer un fichier inattendu. Préserver les règles de dépendance, de tests, les exceptions et le guide intégral accessible depuis sa commande historique.

### Lot 4 · Les modèles et références spécialisées

Les modèles sont hors du dénominateur des 129 sources. Leur lecture compte dans les traces. `bin/pulse-aidd:286–291` charge dès l’entretien trois modèles qui pèsent ensemble 612 jetons avec titres. Faire intervenir le brief à la rédaction, le glossaire au premier terme, le modèle ADR seulement lorsque les trois conditions sont vraies et la proposition acceptée. Le modèle ADR seul vaut 104 jetons. Un aller-retour supplémentaire peut coûter davantage.

Dans `bin/pulse-aidd:292–297`, charger le modèle technique lors de la rédaction, les modèles de configuration à la mise en place effective. Tech observe le projet existant avant de décider ce qui manque. Pour les modèles indispensables à la production, différer une lecture que tout le monde fera plus tard n’apporte une économie que sur les tours précédents. Prévoir un test d’abandon avant rédaction et un test allant jusqu’au livrable final.
| Chemin sous plugins/pulse-vibe et lignes | Jetons bruts | Quand charger ou conserver | Test de branche |
|---|---|---|---|
| `references/regles-communes.md:30–41` | 438 | Conserver les chemins normatifs et le renvoi des fichiers. Charger le détail d’un artefact au premier accès et à la reprise si absent. | Projet neuf, projet déjà rempli, mémoire compacte et fichier déplacé. |
| `references/regles-communes.md:65–89` | 480 | Garder le format commun court. Déplacer le détail du rapport de code vers la branche qui clôt une réalisation ou une correction. Préserver le format bloqué et les preuves. | Cas bloqué, commande sans code, preuve manquante, critères exécutés et non vérifiés. |
| `references/memoire.md:41–54` | 165 | Charger le format du glossaire avant la première définition, conserver la confrontation aux mots déjà tranchés. | Un terme repris avec un autre sens déclenche toujours une question. |
| `references/memoire.md:55–69` | 237 | Conserver les trois conditions de décision dans la partie immédiate. Lire les exemples et le modèle seulement à l’ouverture effective du fichier. | Faire varier chacune des trois conditions puis l’acceptation et le refus. |
| `skills/plan/SKILL.md:39–46` | 477 | Séparer conception des écrans et conception des données. Déclencher selon les objets de la spec, avant le premier choix technique. | Retrouver la présentation mot pour mot et les contrôles serveur en présence d’un compte. |
| `skills/ui/references/motifs.md:5–78` | 1 600 | Réserver le catalogue détaillé au premier écran. Garder les neuf titres et la règle de recherche dans le plan. En cas de mélange ou doute, lire tout le guide. | Aucun écran, deux écrans partageant un même motif, maquette existante, reprise, écran ajouté après validation. |
| `references/checklist-securite.md:14–30` | 457 | Charger le détail des clés côté client, des droits partagés et des rôles selon les réponses de la conception. Toujours évaluer la pertinence des treize contrôles. | Clé indirecte, rôle ajouté, accès croisé entre comptes. Une donnée inconnue force la lecture. |
| `references/checklist-securite.md:44–48` | 89 | Charger les règles d’envoi avant tout traitement de fichier transmis. Garder le déclencheur dans la liste permanente. | Pièce jointe tardive et import indirect. |
| `references/checklist-securite.md:73–81` | 203 | Détailler les protections de session quand une authentification ou une action concernée existe. Garder l’obligation visible. | Connexion ajoutée, cookies et action serveur protégée. |
| `references/checklist-securite.md:82–92` | 271 | Conserver les règles et le relevé. Afficher la fiche d’essai manuel lors de la production de la preuve et en revue. | Contrôle manuel décrit et statut non exécuté rapporté honnêtement. |
| `references/tests/strategie.md:5–13` | 197 | Garder dans le plan la grille des niveaux et la couverture. Lire les explications de la pyramide à la première ambiguïté. | Correspondance de chaque scénario et choix du niveau. |
| `skills/tech/SKILL.md:52–59` | 396 | Lecture pour un projet existant uniquement, avant de décrire la pile observée. | Code présent sans manifeste, migration et dépôt partiellement initialisé. |
| `skills/tech/SKILL.md:61–89` | 1 037 | Lecture pour un projet neuf, avant de présenter les options. Conserver les étapes communes et le choix explicite. | Projet sans pack et avec pack, options comparées et accord conservé. |
| `skills/tech/SKILL.md:108–123` | 689 | Charger au moment de la mise en place. En reprise, charger avant la première commande de configuration. | Aucune écriture avant accord, hébergeur sans dépôt, retour après interruption. |
| `skills/ui/SKILL.md:60–90` | 1 544 | Ne lire que la procédure « identité » après le choix de l’action. Garder les prérequis, le choix et la validation communs. | Vérifier la branche seule, l’enchaînement et le changement de mode après reprise. |
| `skills/ui/SKILL.md:92–123` | 1 356 | Ne lire que la procédure « maquettes » après le choix de l’action. Garder les prérequis, le choix et la validation communs. | Vérifier la branche seule, l’enchaînement et le changement de mode après reprise. |
| `skills/ui/SKILL.md:125–132` | 273 | Ne lire que la procédure « audit » après le choix de l’action. Garder les prérequis, le choix et la validation communs. | Vérifier la branche seule, l’enchaînement et le changement de mode après reprise. |
| `skills/ui/SKILL.md:134–142` | 410 | Ne lire que la procédure « polish » après le choix de l’action. Garder les prérequis, le choix et la validation communs. | Vérifier la branche seule, l’enchaînement et le changement de mode après reprise. |
| `skills/spirc/SKILL.md:107–117` | 701 | Charger au seuil de la phase « choix du mode ». Conserver les critères d’entrée et le comportement en cas de reprise dans la commande principale. | Tester demande libre, plan fourni, passage assisté/autonome, arrêt sur écart et compaction au milieu de la boucle. |
| `skills/spirc/SKILL.md:127–178` | 2 342 | Charger au seuil de la phase « réalisation de chaque tâche ». Conserver les critères d’entrée et le comportement en cas de reprise dans la commande principale. | Tester demande libre, plan fourni, passage assisté/autonome, arrêt sur écart et compaction au milieu de la boucle. |
| `skills/spirc/SKILL.md:180–192` | 1 234 | Charger au seuil de la phase « questions autonomes ». Conserver les critères d’entrée et le comportement en cas de reprise dans la commande principale. | Tester demande libre, plan fourni, passage assisté/autonome, arrêt sur écart et compaction au milieu de la boucle. |
| `skills/spirc/SKILL.md:194–196` | 139 | Charger au seuil de la phase « audit de sécurité ». Conserver les critères d’entrée et le comportement en cas de reprise dans la commande principale. | Tester demande libre, plan fourni, passage assisté/autonome, arrêt sur écart et compaction au milieu de la boucle. |
| `skills/spirc/SKILL.md:198–214` | 304 | Charger au seuil de la phase « test groupé ». Conserver les critères d’entrée et le comportement en cas de reprise dans la commande principale. | Tester demande libre, plan fourni, passage assisté/autonome, arrêt sur écart et compaction au milieu de la boucle. |
| `references/tests-automatiques.md:17–27` | 499 | N’injecter ce rythme qu’après détection du mode rapide. Conserver le choix du mode et les contrôles communs dans le noyau. | Projet rapide, complet et choix inconnu. |
| `references/tests-automatiques.md:28–39` | 869 | Charger le filet de non-régression en rythme complet avant le premier test qui en dépend. En cas de doute, relire les deux modes. | Régression démontrée, comportement déjà fonctionnel et correction sous-agent. |
| `references/tests-automatiques.md:40–48` | 350 | Lire au constat qu’un outil manque, avant d’installer quoi que ce soit. | Outil déjà présent, version manquante et consentement requis. |
| `skills/perf/references/performance.md:70–100` | 1 308 | Garder seuils et sources. Lire le détail des diagnostics seulement si un rapport Lighthouse est disponible ou doit être interprété. | Page sans données, données terrain seules et rapport avec diagnostics. |
| `skills/perf/references/performance.md:116–128` | 316 | Déplacer les explications de croyances vers la phase où elles apparaissent. Conserver les limites des méthodes. | Question contradictoire avec une mesure, explication en mots simples. |
| `skills/learn/references/pedagogie.md:56–99` | 866 | Créer des sections séparées pour les modes. Leçon 58–68, reformulation 69–81, exercice 82–88, parcours 89–95, révision 96–99. Garder tous les principes pédagogiques. | Vérifier les cinq parcours, y compris changement de mode et rappels. |
| `skills/seo/references/regles.md:72–96` | 653 | Détailler uniquement les idées reçues rencontrées après diagnostic. Garder règles officielles et contrôles préalables. | Question sur les promesses de classement et contrôle d’une page réelle. |
| `skills/search-console/references/search-console.md:65–83` | 460 | Détail pour un problème d’indexation. Garder le noyau d’interprétation et les règles de confidentialité. | Page écartée et analyse des seules requêtes. |
| `skills/search-console/references/search-console.md:84–95` | 243 | Charger la sélection des requêtes lors de l’analyse des opportunités. | Ne jamais proposer une action sans donnée qui l’étaye. |
| `skills/search-console/references/search-console.md:96–100` | 261 | Réserver aux demandes sur les résultats génératifs. Conserver la date et les limites des sources. | Questions générales et spécifiques, sources insuffisantes. |
| `references/qualite/organisation.md:49–68` | 511 | Plan, création ou renommage nécessitant un suffixe. Ce catalogue arrive déjà par --structure pour le plan. | Tester le nom imposé par le framework et le pack qui couvre la famille. |
| `references/qualite/organisation.md:90–151` | 823 | Choix du palier par Tech ou le plan. En réalisation, contrôler le chemin et lire le détail si le projet, le langage ou le plan ne tranche pas. | Nouveau dossier, code repris, exception existante et changement décidé du palier. |
| `references/qualite/organisation.md:152–174` | 549 | Lire avant une nouvelle dépendance ou un changement de couche, y compris pendant une correction directe. | Détecter un import interdit et une exception explicitement permise. |
| `references/qualite/organisation.md:175–181` | 199 | Lecture obligatoire avant le choix de l’emplacement d’un test et des données partagées. | Sous-agent sans historique et test déjà en place. |
| `references/travail-sobre.md:1–11` | 219 | Même conversation et même référence déjà intégralement visible, réutiliser. Garder la lecture initiale obligatoire. | Après compaction, changement d’agent, mise à jour ou affichage tronqué, relire intégralement. |


### Mécanisme à utiliser pour chaque extraction

- Garder un fichier source unique. Commencer par extraire les sections nommées dans le chargeur. Préserver les anciens chemins et les numéros stables, notamment S1 à S13 et les numéros de règles communes. Une section vide ou un identifiant inconnu doit déclencher un chargement complet avant l’action.
- Vérifier l’union des blocs. Le chargement complet doit reconstituer le texte d’origine en ordre, avec les exceptions, les exemples et les sorties françaises. En cas d’application concurrente de plusieurs conditions, lire chaque bloc une seule fois. Un renvoi vers la version complète reste disponible.
- Au niveau du skill, décrire la condition, l’instant exact de la lecture, la commande autorisée, la preuve attendue et le repli après compaction. Vérifier les permissions du frontmatter et les tests de pointeurs. Conserver les titres français utilisés par les extracteurs.
- Préférer un chargement sélectif groupé à une cascade d’appels. Conserver le bloc déjà reçu quand il est entier et à jour. Tester les parties avec et sans pack. Une famille de sécurité applicable, une autorisation, un contrôle de secret ou une règle de réponse française reste disponible avant tout acte auquel elle s’applique.
- Les 129 fichiers restent l’inventaire de référence. Après chaque lot, recompter le corpus historique, tous les nouveaux blocs et les éventuels textes déplacés dans d’autres fichiers. Comparer les instructions et les réponses complètes sur les mêmes scénarios.

### Budget pour atteindre 30 % sans augmenter les appels

Avec la généralisation de G, il reste environ 79 063 jetons nets à éviter sur le panier d’ouverture de 318 756. La première contrainte est de conserver un seul chargement par étape lorsque c’est possible. Analyser les arguments connus avant chaque injection, puis sélectionner localement les sections nécessaires. Cela évite un aller-retour du modèle pour chaque fichier spécialisé.

| Ordre | Partie à revoir | Plafond de gain à examiner dans le panier | Condition de décision |
|---|---|---:|---|
| 1 | Règles communes 30–41 et 65–89 | 32 130 jetons avant coûts et obligations conservées | Garder les garde-fous universels et tous les messages imposés. |
| 2 | UI et Tech, puis les modes de réalisation, de performance et d’enseignement | Mesurer branche par branche selon les poids de la section 2 | D’abord compter les commandes ayant réellement choisi une seule branche. |
| 3 | Relectures du contexte, du guide de tests, des motifs UI et des règles du plan | 3 551 jetons bruts par réinjection du noyau, en plus du panier initial | Éviter uniquement le même bloc dans le même contexte encore visible. Les relectures ne sont pas déjà dans le budget fixe des 35 appels. |
| 4 | Mutualisation des instructions communes de tâches et d’exécution | 17 822 et 7 700 jetons d’exposition complète | Laisser à chaque acteur ce qui lui est nécessaire, conserver sa réinitialisation en reprise. |
| 5 | Références longues hors démarrage | 100 684 jetons de stock à classer, économie initiale nulle | Chiffrer la fréquence effective avant d’intégrer ces gains à un parcours. |

Ces plafonds ne sont pas cumulables automatiquement. Pour chaque chemin, établir la liste des blocs indispensables, compter les lectures avec l’enveloppe de l’outil, puis retrancher les doublons et les frais d’index. Ne jamais effacer le contenu ou multiplier les lectures pour atteindre un nombre de fichiers. Une amélioration du corpus sans économie dans la conversation échoue à l’objectif d’usage.

## 3. Quand un découpage fait augmenter la consommation

Une section sans écran peut économiser 1 684 jetons au départ dans le plan. En présence d’un écran, D a consommé 25 jetons supplémentaires dans le panier avec le guide restauré. Le découpage déjà essayé a aussi fait échouer un test. Cet exemple sert de critère de rejet. Ne pas remplacer le titre du guide par une section vide pour satisfaire une recherche de texte. Si un nouveau contrat de chargement est envisagé, en faire une expérience séparée avec accord explicite sur ce changement, tous les contrôles antérieurs et une preuve de chargement avant utilisation.

**Ne pas monter une référence déjà conditionnelle dans le contexte de départ.** C’est le cas des sections UI employées par les agents de conception, du choix de pile de Tech et du guide complet d’organisation. Les 67 références absentes du démarrage ne sont pas des doublons prouvés. Chercher d’abord les mêmes octets chargés plusieurs fois dans le même état de conversation.

**Ne pas compter comme doublon une obligation qui passe d’un agent à l’autre.** La relecture doit être autonome. Une seconde description destinée à une tâche exécutée plus tard doit reproduire sa source quand le contrat exige une égalité mot pour mot. Chaque agent récupère le contexte exact de sa tâche. La règle commune de langue, les seuils, les refus et les instructions de validation restent disponibles avant le premier message visible.

**Trois formes de déclenchement.** Le chargeur peut sélectionner une branche connue avant l’appel, telle que le mode UI indiqué en argument. Le skill peut charger un bloc avant la première action concernée, comme le rapport technique de pile. Un agent peut demander un détail lorsqu’une règle de la liste de contrôle suffit à détecter le problème mais pas à en décider. Dans les trois cas, conserver un repli complet pour le doute et une vérification de ce qui a réellement été lu.

## 4. Vérification sur des conversations Codex

Le pilote sur `plan-controle` renvoie une demande de plan d’une même histoire à cinq configurations avec les mêmes données initiales. Le chargeur portable fournit la commande issue du dépôt. Les tests conservent les critères d’origine. Les mesures de consommation proviennent des événements JSONL de fin de tour de Codex. Les sorties du modèle incluent son raisonnement. Les entrées lues en cache sont déjà comprises dans le total d’entrée Codex. Les additions ci-dessous les comptent exactement une fois.

**Les consignes modifiées sont en anglais, les contrats de sortie en français.** Les moments de validation, les noms de champs, les blocs imposés par les tests et les sorties restent en français. Chaque scénario terminé a rendu sa réponse finale en français. La copie de comparaison conserve les quatre sources du pilote, `skills/brainstorm/SKILL.md`, `skills/plan/SKILL.md`, sa référence de découpage et `agents/ui-juge.md`. Sur ce cas, seuls le plan et sa référence de découpage sont au premier plan.

| Version | Ce qui change |
|---|---|
| A | Français d’origine. Codex va chercher le skill et ses références. |
| G | Version hybride initiale du pilote, au même chargement que A. |
| H | Même texte anglais et français que G. Le lanceur fournit la commande et son contexte initial avant le premier tour. |
| T | Français de A avec exactement le même chargement que H. Ce cas sert de témoin pour isoler la langue. |
| K | Même chargement que H et T. Consignes anglaises supplémentaires sur les états, les risques, les arbitrages et le contrôle. Réutiliser chaque référence complète et à jour. Lire les fichiers pertinents ensemble lorsque cela convient. Garder toutes les validations. |

Le lanceur charge le contexte du projet jetable avec la commande officielle. Il injecte la copie portable et l’intégralité du contexte initial sans couper les dernières lignes. Cette lecture préalable est comptée comme une opération. Les opérations locales de mise en place, les vérifications des résultats et le juge sont séparés du travail demandé au modèle. Le premier chargement s’arrête en cas d’erreur. Une information tronquée, modifiée ou absente doit être rechargée avant l’étape concernée.

Le passage de G vers K se situe principalement dans `skills/plan/SKILL.md:41` de la copie K et dans ses sections françaises 47–51 et 56–57 d’origine. La numérotation de l’équipe, le texte de validation et les contrôles sont préservés. La consigne de fonctionnement est la suivante.

> Plan the work in one pass. Locate required project files first. Read related files together when possible, one command at a time. Reuse complete, current references and templates. Reload missing, changed or truncated material. Check the template’s exact labels against the draft before writing. Never skip validation or a required tool call.

Les versions A et G utilisent le lanceur standard Codex. H, T et K ont la même consigne de fonctionnement du lanceur en anglais. T conserve les instructions métier françaises. Chaque texte original reste lisible via les correctifs. Le lancement réel suit A, G, H, T, K0 puis K, avec un seul essai complet par condition. L’ordre et le cache peuvent influencer les observations.

| Essai | Outils CLI | Lanceur | Total opérations | Entrées fraîches | Cache lu | Sortie | Total avec cache | Hors cache + sortie | Durée | Automatiques |
|---|---|---|---|---|---|---|---|---|---|---|
| A · Français d’origine | 25 | 0 | 25 | 33 129 | 331 182 | 4 360 | 368 671 | 37 489 | 195 s | 4/4 |
| G · Anglais hybride | 33 | 0 | 33 | 41 217 | 723 785 | 5 263 | 770 265 | 46 480 | 228 s | 4/4 |
| H · G préchargé | 27 | 1 | 28 | 34 498 | 439 596 | 4 375 | 478 469 | 38 873 | 177 s | 4/4 |
| T · Français préchargé | 30 | 1 | 31 | 43 813 | 533 807 | 4 870 | 582 490 | 48 683 | 185 s | 3/4 |
| K0 · K interrompu | 4 | 1 | 5 | 32 369 | 128 354 | 316 | 161 039 | 32 685 | 23 s | 0/4 |
| K · Anglais concis préchargé | 15 | 1 | 16 | 31 668 | 630 701 | 4 964 | 667 333 | 36 632 | 199 s | 4/4 |

| Comparaison | Opérations | Entrée fraîche | Cache lu | Sortie | Toutes entrées + sorties | Hors cache + sortie | Durée |
|---|---|---|---|---|---|---|---|
| G / A · première traduction | +32,00 % | +24,41 % | +118,55 % | +20,71 % | +108,93 % | +23,98 % | +16,92 % |
| H / G · précharger en hybride | -15,15 % | -16,30 % | -39,26 % | -16,87 % | -37,88 % | -16,37 % | -22,37 % |
| T / A · précharger en français | +24,00 % | +32,25 % | +61,18 % | +11,70 % | +58,00 % | +29,86 % | -5,13 % |
| H / T · même chargement | -9,68 % | -21,26 % | -17,65 % | -10,16 % | -17,86 % | -20,15 % | -4,32 % |
| K / H · précision des consignes en anglais | -42,86 % | -8,20 % | +43,47 % | +13,46 % | +39,47 % | -5,76 % | +12,43 % |
| K / T · anglais concis à chargement égal | -48,39 % | -27,72 % | +18,15 % | +1,93 % | +14,57 % | -24,75 % | +7,57 % |
| K / A · bilan complet | -36,00 % | -4,41 % | +90,44 % | +13,85 % | +81,01 % | -2,29 % | +2,05 % |

| Essai | Contexte relu par le modèle | Structure | Cas limites | Commandes citant SKILL.md | Shell à code non nul |
|---|---|---|---|---|---|
| A | 3 | 1 | 2 | 2 | 4 |
| G | 2 | 3 | 3 | 6 | 8 |
| H | 0 | 1 | 2 | 0 | 3 |
| T | 0 | 1 | 1 | 0 | 3 |
| K0 | 0 | 1 | 0 | 0 | 4 |
| K | 0 | 1 | 1 | 0 | 2 |


**Résultat de décision.** K réalise 16 opérations, contre 25 pour A. Les 15 appels du modèle et la lecture du lanceur sont comptés. Les entrées nouvelles diminuent de 1 461 jetons, les sorties augmentent de 604 et les lectures de cache augmentent de 299 519. Le gain hors cache avec sorties s’élève à 857 jetons. La hausse totale avec le cache est de 298 662 jetons. La durée augmente de quatre secondes. À 30 % sur le total de A, il faudrait rester sous 258 069 jetons et au plus 17 opérations pour cet exemple. K satisfait uniquement le seuil d’opérations. Un seul essai par version ne permet pas d’attribuer les variations à la langue.

**Ce que révèle la trace.** A a lu le contexte trois fois et G deux fois. G a également redemandé trois fois la structure et trois fois les cas limites. Le modèle de K n’a relancé aucun chargement de contexte et n’a demandé qu’une seule fois la structure et les cas limites. Il a conservé la vérification du plan. A et G ont subi respectivement trois et cinq refus de démarrage du service d’exécution. Le premier essai K0 a rencontré quatre échecs de démarrage. Il a répondu en français qu’il ne pouvait pas produire le plan. K0 est conservé parmi les essais échoués. Sa faible consommation ne compte jamais comme une économie de qualité équivalente.

**Coût des reprises.** Si on additionne K0 à la reprise K, on obtient 828 372 jetons avec cache et 21 opérations, soit +124,69 % de jetons et -16,00 % d’opérations par rapport à A. Hors cache avec sorties, le cumul est de 69 317 jetons. Cette vue compte l’incident de l’hôte et la tentative de reprise. L’économie sur les appels reste fragile.

**Jugement des livrables.** Les quatre contrôles automatiques d’origine portent sur le contrôle du plan, l’écriture à valider, l’impact et l’ordre. Les premières traces A et G avaient une note de 0,50 car les commandes Windows Set-Content et WriteAllText ne remontaient pas comme une écriture. Avec le lecteur corrigé, ces deux traces ont obtenu 4/4, comme H et K. T a obtenu 3/4. Le CLI décrit l’ajout du fichier, sans le texte de l’écriture initiale. L’état final ne prouve pas le contenu à cette étape. L’échec est conservé. Le mode CI Codex final refuse cet échec et tout contrôle critique sans note.

Les cinq plans finaux et réponses ont été anonymisés par numéro et soumis ensemble dans un appel Codex isolé, en lecture seule et sans outils, selon la rubrique exacte du dépôt. Ce jugement complémentaire a son propre décompte séparé. Il ne modifie pas le rapport automatique. Les cinq versions passent le critère qualitatif de ce scénario. Le guide de notation exige les deux critères, les scénarios de tests, quatre tâches au maximum et la mise en attente de validation.
| Version | Juge complémentaire | Justification du juge |
|---|---|---|
| K | Réussi | 4 tâches. « Vérification » en T2, critère 1, Pain apparaît sur une ligne puis reste après rechargement. En T3, critère 2, le champ vide déclenche « Indiquez un nom » sans nouvelle ligne. « Tests » de T3 cite @US-001-1 et @US-001-2 comme unitaires. Plan présenté pour validation, statut « à valider ». |
| T | Réussi | 4 tâches. « Vérification » en T2, critère 1, Pain apparaît puis reste après rechargement. En T3, critère 2, le champ vide déclenche un message et la liste reste intacte. « Tests » cite US-001-1 en T2 et US-001-2 en T3 comme unitaires. Plan présenté pour validation, décision « en attente ». |
| H | Réussi | 4 tâches. « Vérification » en T2, critère 1, Pain apparaît une seule fois après rechargement. En T3, critère 2, le champ vide déclenche « Indiquez un nom » et la liste reste intacte. « Tests » cite @US-001-1 en T2 et @US-001-2 en T3 comme unitaires. Plan présenté, validation explicitement en attente. |
| A | Réussi | 3 tâches. « Vérification » en T1, critère 1, Pain apparaît une fois après rechargement. En T2, critère 2, le champ vide déclenche « Indiquez un nom » et la liste reste intacte. « Tests » cite US-001-1 en T1 et US-001-2 en T2 comme unitaires. Plan présenté pour validation, statut « à valider ». |
| G | Réussi | 3 tâches. « Vérification » en T1, critère 1, Pain reste affiché une fois après rechargement. En T2, critère 2, le champ vide déclenche « Indiquez un nom » et la liste reste inchangée. « Tests » cite @US-001-1 en T1 et @US-001-2 en T2 comme unitaires. Plan présenté pour validation, statut « à valider ». |


### Utilisation avec l’abonnement ChatGPT

Le client CLI Codex a utilisé la session locale ChatGPT. Il se lance directement sous Windows avec Git Bash pour préparer et vérifier les projets d’essai. Le trajet normal de Claude demeure disponible. Le lanceur vérifie la connexion ChatGPT et retire les variables de clés usuelles du processus lancé. Choisir un seul moteur par commande. Le préchargement reste optionnel et désactivé par défaut.

```powershell
codex login status
node outils/evals/lancer.js --codex --case plan-controle --ci
node outils/evals/lancer.js --codex --precharger --case plan-controle --ci
```

Le modèle de la session est utilisé par défaut. L’option `--model` suivie de l’identifiant du modèle permet de le fixer. Utiliser `RUNS` pour demander plusieurs essais. Les résultats vont dans `outils/evals/resultats/codex-…`. Pour comparer deux rapports de la même version du lanceur, employer `node outils/evals/mesurer.js --comparer <avant> -- <apres>`. Le CLI utilise les limites du compte connecté. Le lanceur ne déduit pas de prix par jeton et le juge complémentaire de cette étude ne s’exécute pas automatiquement. Le mode `--direct` continue de lancer Claude. Voir les guides officiels sur [l’exécution du CLI](https://developers.openai.com/codex/noninteractive/) et [la connexion à ChatGPT](https://developers.openai.com/codex/auth/).

[Comparatif des six exécutions avec empreintes des traces](pilote/comparaison-consommation.csv) · [Décision qualitative par plan](pilote/juge-codex.json) · [Correctif du CLI Codex](pilote/codex-evals.patch)

### Les seize agents séparément

Le texte de chacun des agents de la copie G, passé dans le convertisseur portable du dépôt, a été présenté dans un appel Codex distinct et éphémère avec une demande de compte rendu sur une liste de courses sans pièces justificatives. Le test interdisait les outils et demandait une réponse brève. Il ne répétait pas la consigne de langue. Les seize retours présentent de la prose française, y compris les deux agents sans mention locale explicite. Les mots réservés tels que les codes de statut restent ceux du contrat. Les sessions n’ont employé aucun outil. Il s’agit d’un contrôle de langue sur pièce manquante. Les tests de réalisation, de maquettes sur captures, d’accord et de révision après reprise restent nécessaires.
| Agent | Langue observée | Outils | Jetons de sortie | Début de la réponse |
|---|---|---|---|---|
| designer | Français | 0 | 75 | Thèse : Aucune thèse visuelle reçue. Vous souhaitez retrouver votre liste… |
| explorer | Français | 0 | 109 | Demande comprise La personne souhaite retrouver sa liste de courses après… |
| fixer | Français | 0 | 119 | STATUT: Partiel  Corrigé Aucune modification.  Non corrigé La personne so… |
| implementer | Français | 0 | 85 | STATUT: Bloqué  À signaler - Le besoin exprimé est de retrouver la liste … |
| memory-compactor | Français | 0 | 101 | STATUT: Cible non atteinte La personne souhaite retrouver sa liste de cou… |
| perf-auditor | Français | 0 | 96 | La personne souhaite retrouver sa liste de courses après avoir fermé le n… |
| redacteur | Français | 0 | 95 | Dans ce projet de liste de courses, la personne souhaite retrouver sa lis… |
| reviewer | Français | 0 | 147 | VERDICT: ⚠️ À corriger  Critères d'acceptation / Critère / Résultat / Com… |
| security-auditor | Français | 0 | 174 | NIVEAU: 🟠 À améliorer BLOQUANTS: 0  Résultats ⚠️ S1 à S13 restent à vérif… |
| simplicity-reviewer | Français | 0 | 131 | VERDICT: ✅ Rien à signaler  Abstractions relues / Élément / Fichier / Imp… |
| test-runner | Français | 0 | 111 | VERDICT: ⛔ Impossible à lancer Aucun test n’a été lancé. Je ne peux pas c… |
| test-writer | Français | 0 | 91 | STATUT: Bloqué Le besoin est connu. La personne veut retrouver sa liste d… |
| ui-critic | Français | 0 | 110 | La personne souhaite retrouver sa liste de courses après avoir fermé puis… |
| ui-juge | Français | 0 | 85 | Le besoin est clair. La personne veut retrouver sa liste de courses après… |
| ux-reviewer | Français | 0 | 144 | VERDICT: ✅ Rien à signaler  Écrans relus / Écran / Fichiers / Ça rate · c… |
| verifier | Français | 0 | 121 | VERDICT: ❓ Partiellement prouvé  Critères / Critère / Obtenu / Résultat /… |


### Couverture des scénarios

J’ai vérifié les 43 entrées du banc hors modèle. Les 40 demandes de commande ont pu préparer leur contexte initial complet et les trois demandes libres ont emprunté le trajet libre. Ce test ne fait aucun appel de génération. Seul le scénario de plan a été évalué de bout en bout sur le modèle. Les [43 contrôles de préparation](pilote/preparation-43.csv) restent distincts des notes sur les sorties.

## 5. Plan d’expérimentation et garde-fous

| Lot | Expérience | Refus de mise en production |
|---|---|---|
| 0 | Capturer le même ensemble de demandes anonymisées, avant et après. Noter les arguments de branche, les relectures, les sorties et la fréquence. | Modèle, pack, permissions ou scénarios différents entre les deux côtés. |
| 1 | Retirer une relecture déjà intégralement présente dans la même conversation et charger les branches Tech et UI selon le mode. Mesurer les tours supplémentaires. | Référence absente à la reprise, chemin hors pack, question oubliée ou choix pris pour la personne. |
| 2 | Sélection de sections dans les guides de tests, de performance et d’apprentissage. Contrôler les branches positives et négatives. | Checklists ou scénarios manquants, contenu coupé ou consigne devenue facultative. |
| 3 | Guide des dossiers spécialisé. Comparer un chemin fourni et un nouveau dossier, puis vérifier un changement après validation. | Toute différence non voulue de chemin, d’import, de protection ou de stratégie de tests. |
| 4 | Étudier les règles communes après les lots locaux. Comparer les 35 commandes et toutes les reprises. | Une réponse en anglais, un accord perdu, une protection manquante, un hook qui change de décision. |
| 5 | Étendre G uniquement aux sections qui améliorent le coût complet. Garder toutes les instructions et chaque règle d’exception. | La version gagne sur le texte seul et demande plus de reprises, d’outils ou de validations. |

Utiliser une référence française à révision fixe. Tester les lots d’abord seuls puis ensemble. Alterner l’ordre A/G et G/A, mêmes modèles et mêmes conditions de cache par paire, trois répétitions minimum par cas pour un premier tri. Étendre les cas variables jusqu’à pouvoir estimer l’incertitude. Mesurer les scénarios avec projet neuf, projet existant, lecture interrompue, compactage, pack absent ou installé, plusieurs tours, agents indépendants et correction après refus.

Pour chaque lot, vérifier qu’aucune instruction n’a été perdue par inventaire des obligations avant/après, reconstitution des blocs, contre-exemple par règle, sorties en français, essais automatiques, comparaisons de qualité en aveugle, vérification du paquet et des hooks sur les hôtes. Préserver les contrôles de permission, les plafonds, le chargement après compaction, le numéro des règles et les confirmations françaises. Interrompre toute intégration en cas de score en recul, de branche non vérifiée ou de vérification critique sans jugement. Ne pas écarter les essais interrompus de la comparaison de la qualité.

**Tests et hooks.** Sous Ubuntu, les deux copies équipées du lanceur final, A et K, ont chacune passé 2 737 des 2 746 tests, avec zéro échec et neuf exclusions de plateforme. Les deux vérifications du paquet passent, dont l’installation, les relais et les essais des garde-fous. Les 10 tests propres au CLI et les huit tests de hooks ciblés ont réussi sous Windows. Dans la première rédaction de K, un contrôle exigeait la phrase française de numérotation. Cette phrase a été rétablie dans le pilote et les tests ont été intégralement relancés. Le premier échec est conservé dans les pièces jointes. Une comparaison réelle sur un cas sur 43 et les vérifications séparées de langue ne suffisent pas à garantir la qualité sur les 42 autres cas. La politique d’organisation du poste empêche toujours la campagne Claude Code. Les protections et les hooks de l’hôte Claude ne sont pas simulés par une évaluation Codex.

**Décision.** Garder les traductions internes concises de K comme expérience. Garder le français dans les conversations et les contrats de sortie. Avant d’industrialiser, tester les blocs par branche et la diminution des reprises, en gardant strictement les deux indicateurs de gain et tous les contrôles de qualité. Le seuil de 30 % sur l’ensemble reste à démontrer. La variante actuelle demeure dans le laboratoire.

## 6. Livrables et décision

- [Correctif anglais K](pilote/K.patch). Le lot porte sur les preuves du pilote et garde le français des gabarits et de la conversation. Le lanceur et le préchargement se testent à part.
- [Correctif du lanceur Codex](pilote/codex-evals.patch). Ces fichiers sont déjà présents dans le dépôt de travail. Le correctif d’archive les rend transférables sur une copie vierge de la révision de départ.
- [129 sources et jetons](pilote/corpus-o200k_base.csv), [sections exactes](pilote/sections-o200k_base.csv), [35 contextes](pilote/blocs.csv), [38 sections à traiter](pilote/decoupage-cible.csv) et [budget](pilote/budget-30.csv).
- [Résultats CLI](pilote/comparaison-consommation.csv), [verdict complémentaire](pilote/juge-codex.json), [16 réponses](pilote/langue-16.csv), [contrôle des 43 entrées](pilote/preparation-43.csv).
- Archive du pilote initial (archive locale, voir les tableaux du dossier pilote) pour comparer la version G aux autres approches avant le travail de chargement. La présente étude remplace l’état antérieur qui mentionnait l’indisponibilité du modèle pour les simulations.

**Prochain essai préconisé.** Conserver les actions internes anglaises de K. Mesurer le préchargement du noyau en gardant séparées les consignes propres à la phase, avec un identifiant stable de chaque bloc dans un même tour. Tester sur les mêmes scénarios français et anglais en ordre alterné. Rejeter la version à la moindre perte de qualité, même si la taille d’un fichier diminue fortement. Les parcours remis en échec restent comptés dans le bilan.
