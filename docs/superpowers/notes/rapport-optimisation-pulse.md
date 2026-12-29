# Réduire les jetons des commandes Pulse en conservant le français et les règles métier

> **Historique du pilote.** Pour continuer dans Claude Code, lire [la campagne Claude et les résultats de K](reprise-K.md). Les chiffres et blocages ci-dessous décrivent une étape antérieure. Les correctifs G et K sont des archives à comparer avec la base française. Le pilote K figure déjà dans le code de cette branche.

Audit du cœur Pulse · révision `99acf1c4` · décision proposée avant expérimentation

**Commencer par les lectures évitables en français.** Tester ensuite la traduction sur les mêmes parcours, à contenu constant. Retenir l’anglais uniquement là où il améliore le bilan du parcours complet et passe chaque contrôle. Maintenir le français comme langue du dialogue, des choix, des validations, des rapports et des documents générés.

[Inventaire des 129 fichiers et des 16 agents, avec lignes de travail et zones protégées](inventaire-optimisation-pulse.md)

## 1. Ce que couvre la décision

Les chemins courts ci-dessous partent de `plugins/pulse-vibe/`. Les lignes renvoient à la révision auditée. Le comptage porte sur le Markdown source, UTF-8, fins de ligne normalisées en LF. Les longueurs incluent le balisage, les commandes et les exemples.

| Ensemble | Fichiers | Caractères | Politique |
|---|---:|---:|---|
| `skills/*/SKILL.md` | 35 | 374 836 | Tester les consignes internes, conserver les interfaces |
| `skills/*/references/**/*.md` | 46 | 250 795 | Traduire par branche après examen de ses appelants |
| `references/**/*.md` | 48 | 300 812 | Inclure les deux README de routage dans l’audit |
| **Cœur, commandes et références** | **129** | **926 443** | **127 hors sommaires** |
| `agents/*.md` | 16 | 101 513 | Lot distinct, vérifier chaque contexte autonome |

Les 126 fichiers annoncés sont une approximation proche. Aucun motif métier ne justifie d’écarter arbitrairement trois fichiers. Garder en français les 18 Markdown de `skills/*/assets/` et les 20 de `templates/`, y compris leurs champs de sortie. Vérifier aussi les exemples insérés dans les instructions. Les tests, le code, le wiki, les autres plugins et les adaptateurs font partie des contrôles de compatibilité. L’inventaire de traduction se limite au cœur.

Le dépôt avait déjà étudié cette option dans `docs/superpowers/notes/2026-12-02-ameliorations-fewer-unprompted.md:154–169`. Les fourchettes de cette note sont des hypothèses historiques. Au point de départ, le dépôt est propre. L’audit ne modifie que les deux documents du rapport.

## 2. Interpréter le gain de 1,6 %

Retrouver les quatre fichiers, les deux versions, le modèle, le compteur et le dénominateur du premier essai. Le résultat communiqué reste une observation à reproduire. Si quatre fichiers représentaient 8 % d’une requête et perdaient chacun 20 % de leurs jetons, la requête économiserait 1,6 %. Si la totalité de la prose modifiable représentait 40 % de la requête, la même réduction donnerait 8 %. Si 1,6 % concernait seulement les quatre fichiers eux-mêmes, leur effet sur la requête serait encore inférieur. Le nombre de fichiers ne donne aucun multiplicateur.

**Calculer le gain sur le parcours.** Pour chaque variante, additionner les jetons de tous les appels de la conversation et des agents, y compris les reprises, lectures différées et corrections. Calculer `100 × (1 − somme variante / somme témoin)` à périmètre identique. Pour un portefeuille, pondérer les deux sommes par les mêmes fréquences d’usage observées. En l’absence de fréquences, publier chaque parcours séparément et identifier toute moyenne à poids égaux.

| Part des entrées réellement traduite | Réduction locale hypothétique | Baisse des entrées à déroulé identique |
|---:|---:|---:|
| 8 % | 20 % | 1,6 % |
| 40 % | 20 % | 8 % |
| 60 % | 30 % | 18 % |
| 100 % | 30 % | 30 % |

À 30 % d’économie locale, atteindre 30 % sur toutes les entrées exigerait de traduire chaque jeton lu. La réduction des appels peut changer cette limite. Mesurer séparément les entrées hors cache, les écritures et lectures du cache, les sorties, le coût facturé, la durée et les tours supplémentaires. Un fichier souvent injecté pèse davantage qu’un long guide rarement consulté. Ne compter qu’une fois chaque catégorie selon le format de télémétrie de l’hôte.

`scripts/skill.js:73` estime les jetons à partir de la longueur. `tests/budget-contexte.test.js:171–203,284` contrôle les caractères et la reconstruction des parties. Garder ces contrôles. Ajouter les compteurs du modèle réellement utilisé pour décider. Les chiffres suivants mesurent du texte, sans conversion arbitraire en jetons.

## 3. Où le contexte se répète

### 3.1. Corriger en priorité les rappels des 35 commandes

Les 35 skills contiennent « absentes de la conversation » puis « Si ce contexte est absent ». Le premier rappel intervient tôt, le second près de l’injection. Ces deux emplacements répondent à des risques différents. La présence de deux mentions ne prouve pas que la commande s’exécute deux fois.

| Sources et lignes | Modification proposée | Preuve attendue |
|---|---|---|
| `skills/plan/SKILL.md:16,20,70–78` | Garder l’application continue et le rechargement complet à la ligne 16. Garder la portée « chaque tâche » ligne 20. À la fin, conserver les trois injections et réduire le rappel à un renvoi vers la règle initiale si le vérificateur le permet. | Plan autonome, reprise avec sortie enregistrée, trois parties reconstruisant le contexte complet. |
| `skills/brainstorm/SKILL.md:22,120–124` | Conserver la mémoire et les règles communes à chaque ronde. Distinguer la liste des modèles de l’unique instruction de récupération. | Reprendre un entretien interrompu avec le glossaire et les décisions. |
| `skills/tech/SKILL.md:23–25,145–147`, `skills/spirc/SKILL.md:26–32,109,209–215` | Isoler la récupération après compaction. Préserver les modules, le choix technique éventuel et les consignes de l’étape. Réutiliser les références déjà présentes et complètes. | Reprise à mi-étape, mode direct et délégation. Les validations restent au même moment. |
| `skills/implement/SKILL.md:17,83,115–119` | Conserver la distinction entre contexte initial et réalisation devant la personne. | Comparer le chemin direct et le chemin délégué sur la même tâche. |
| `cli/lib/textes.js:77–103` depuis la racine | Tester le rendu portable qui transforme déjà les injections en première étape. Générer un seul texte de récupération par hôte si les tests confirment son équivalence. | Vérifier le résultat installé, les commandes et la lecture de toutes les parties. |

Proposition pour `plan:16` à valider sur les tests de formulation. « Apply “Règles communes Pulse” throughout. If missing, run `pulse-aidd contexte plan` and read all output, including any saved file. » Conserver à la fin le renvoi exigé par K5 tant que son équivalence avec le rappel initial reste à prouver. Pour les 34 autres commandes, l’annexe repère les lignes de contexte, dont les reprises particulières à conserver.

### 3.2. Distinguer duplication de texte et double lecture

Recherche reproductible sur les 145 sources de l’annexe, ligne par ligne après retrait des espaces extérieurs, longueur minimale de 110 caractères, égalité exacte avec casse. Sept groupes se répètent. Ce filtre ignore les paragraphes reformulés et les inclusions dynamiques. Vérifier les branches avant toute fusion.

| Emplacements | Décision |
|---|---|
| `skills/brainstorm/SKILL.md:84`, `skills/nouveau/SKILL.md:31` | Garder le déclencheur local des documents de départ. Centraliser les précisions dans `references/documents-depart.md` si elles s’y trouvent déjà. Tester arguments et dossier vide. |
| `skills/commit/SKILL.md:19`, `skills/pr/SKILL.md:19`, `bin/pulse-aidd:338–342` | Les conventions Git sont communes. Les charger une fois dans une chaîne si la version intégrale reste disponible. Chaque commande autonome doit fonctionner seule. |
| `skills/auto-fix/SKILL.md:27`, `skills/test/SKILL.md:31` | Conserver le relevé des modifications préexistantes avant toute action. Le déplacer dans une référence chargée plus tard risquerait de perdre l’état initial. |
| `agents/reviewer.md:57`, `agents/simplicity-reviewer.md:49`, `agents/ux-reviewer.md:43` | Une exclusion identique protège trois relectures indépendantes. Mutualiser à la construction si nécessaire, garder la règle dans chaque entrée. |
| `agents/test-runner.md:31`, `agents/test-writer.md:37` | Garder le choix du pack dans chaque contexte. Vérifier déclaration, installation et absence du pack. |
| `agents/perf-auditor.md:10`, `agents/simplicity-reviewer.md:10`, `agents/ux-reviewer.md:10` | Conserver la consigne française locale, notamment en exécution isolée. |
| `agents/fixer.md:4`, `agents/implementer.md:4`, `agents/test-writer.md:4` | Figer les autorisations YAML. Une égalité textuelle ne permet pas de partager des droits. |

### 3.3. Réduire le coût des chargements successifs

`scripts/charger-regles.js:81–110` ajoute `references/travail-sobre.md:1–11` aux appels normaux de qualité et de tests. La branche `--structure` retourne avant ce préfixe. Pour trois appels normaux dans la même conversation, deux copies du corps représentent **1 756 caractères** hors titres. `skills/rediger/SKILL.md:61` appelle déjà deux familles. `agents/implementer.md:48` peut en charger plusieurs.

Prototyper une option explicite de continuation pour le deuxième appel et les suivants. Garder le comportement par défaut. Condition stricte de réutilisation, même agent, même session, texte intégral encore visible, même version. Recharger au moindre doute, après compaction, en cas de perte d’une partie, de changement de projet ou d’agent. Un cache global sur disque ne prouve pas que le modèle voit encore la consigne. Préserver les appels par famille et leur lecture intégrale, y compris la sécurité. Contrôler `references/regles-communes.md:55`, `tests/charger-regles.test.js:34–47,99–128,231–244` et `tests/coherence.test.js:2273–2274`. Abandonner l’option si le coût des rappels et des appels dépasse le gain.

`bin/pulse-aidd:258–281,397–407` et `skills/spirc/SKILL.md:28,32,109` évitent déjà plusieurs relectures. Journaliser pour chaque appel l’agent, l’étape, le bloc, sa version, la partie et sa taille. Comparer des blocs complets avant d’écarter une répétition. Les trois appels de `plan:72,74,76` transportent des fragments distincts. Les concaténer pour mesurer, garder les en-têtes dans le coût réel et tester les retours après compaction.


## 4. Réserver la conception de l’arborescence au plan

**Décision proposée.** Confier au plan le choix des chemins propres à chaque tâche. Laisser à Tech la définition des conventions du projet et aux agents le contrôle des chemins. Pour tester une variante où seul le plan lit les exemples d’arborescence, transmettre à Tech toutes les règles de choix qui lui sont nécessaires et vérifier que `docs/technical.md` reste complet. Une suppression directe casserait deux attentes explicites de tests.

### 4.1. Ce qui est déjà sélectionné

Mesure locale par appel direct à `composer('qualite', arguments, pack).sortie.length` dans `scripts/charger-regles.js`. Texte JavaScript du chargeur, titres inclus. Simulation de couverture avec `{couvre:['organisation'],nom:'Next.js'}`. Le renvoi varie avec le nom réel du pack. Les lectures du pack qui suivent et les enveloppes des hôtes s’ajoutent à ces valeurs.

| Arguments de qualité | Sans pack | Couverture simulée | Usage |
|---|---:|---:|---|
| `--structure` | 12 468 | 7 404 | Plan, trois familles |
| `organisation --structure` | 5 173 | 109 | Contribution de la seule famille organisation |
| `organisation` | 14 756 | 1 079 | Création, consultation détaillée |
| `organisation --checklists` | 1 615 | 1 079 | Contrôle synthétique |
| `clean-code composants organisation --checklists` | 6 034 | 5 498 | Relecture groupée |

Le plan reçoit déjà un extrait. Remplacer systématiquement le guide complet par la liste de contrôle lors d’une création économiserait au plus 13 141 caractères par appel sans pack à ce stade, en perdant les explications nécessaires. Avec une couverture déclarée et disponible, cette substitution économise zéro caractère dans ce test. Évaluer les deux branches séparément.

### 4.2. Découpage spécialisé proposé

Conserver `references/qualite/organisation.md` comme point d’entrée public. Commencer avec des sélections de sections dans la source unique. Si les limites deviennent difficiles à maintenir, créer les fichiers ci-dessous sous `references/qualite/organisation/` et recomposer l’ancienne sortie complète dans l’ordre d’origine. Chaque ligne source doit avoir un propriétaire. Garder les anciennes commandes `reference`, `qualite`, `--structure`, `--checklists` et `--tout` utilisables avec les mêmes permissions.

| Source dans `organisation.md` | Destination proposée | Chargement obligatoire |
|---|---|---|
| 1–15 | `priorites.md` | Toute décision de placement. Préserver l’ordre code existant, framework, document technique, guide, puis la règle du premier code utile. |
| 16–48 | `nommage.md` | Création ou renommage, y compris exceptions du langage et des outils. |
| 49–68 | `suffixes.md` | Choix du nom et planification. Garder le catalogue entier accessible. |
| 69–89 | `racine.md` | Initialisation, configuration ou ajout à la racine. |
| 90–151 | `paliers.md` | Choix initial du palier, évolution explicite ou chemin indéterminé du plan. Séparer les exemples de chaque palier seulement après test des transitions. |
| 152–174 | `dependances.md` | Création de dépendance, changement de couche, import public ou revue concernée. |
| 175–181 | `tests.md` | Emplacement du test et des données partagées, y compris écriture déléguée. |
| 182–185 | `anti-patterns.md` | Toute décision d’organisation et revue associée. |
| 186–193 | `controle.md` | Vérification avant écriture et relecture. Charger le détail quand une ligne ne suffit pas. |

Si une règle ne peut être déduite de façon fiable de la tâche, conserver le guide entier dans cette branche. Distinguer le choix du palier des prescriptions sur les dépendances. Les exemples doivent rester accessibles avant toute décision qui en dépend. Une autre solution consiste à produire à la rédaction du plan une liste de chemins et d’exceptions vérifiée, que chaque agent peut relire sans toute la discussion.

### 4.3. Fichiers à modifier ensemble

| Emplacement | Changement et contrat |
|---|---|
| `skills/tech/SKILL.md:54,94–95,147` et `bin/pulse-aidd:292–297` | Projet existant, observer l’organisation. Projet neuf sans pack, garder le chargement à l’étape 6.1 pendant le pilote. Projet neuf avec pack, lire les valeurs du pack. Vérifier aussi le code repris d’un autre projet. Maintenir le palier motivé, l’arbre, les suffixes, les conventions et les tests. |
| `skills/tech/assets/technical.md:34–39`, `skills/plan/SKILL.md:30,46` | Préserver « Organisation des fichiers ». Le plan cite le document, vérifie les chemins existants puis affecte chaque fichier à sa tâche. Détecter les conventions contradictoires avant de créer. |
| `scripts/charger-regles.js:29–31,55–74,85–110`, `bin/pulse-aidd:114–122,412–418` | Conserver les sélections actuelles de clean-code §5 bis, organisation §3 et §5, composants §1 et §2. Extraire par identifiants stables avant de déplacer les sections. Faire échouer explicitement toute sélection obligatoire vide. Conserver le renvoi si le pack couvre la famille. |
| `references/qualite/README.md:3–12,18–20`, `references/regles-communes.md:55`, `references/deleguer.md:12,17` | Aligner les déclencheurs du sommaire, de la conversation et du message de délégation. La création de fichier reste un déclencheur de contrôle. |
| `agents/implementer.md:48`, `skills/fix/SKILL.md:64`, `agents/fixer.md:35` | Si le plan est validé, le chemin exact, les règles applicables visibles et le dossier conforme, lire les contrôles et sections d’exécution nécessaires. Sans plan, avec nouveau chemin, après écart ou correction, charger le détail avant d’agir. Garder la priorité du projet et les contrôles de sécurité. |
| `agents/reviewer.md:37–38`, `references/tests/ecrire-un-test.md:100` | Garder la relecture indépendante et le renvoi vers le placement des données. Préserver §7 ou mettre à jour toutes ses citations. |
| `scripts/structure.js:2,30–41`, `references/qualite/composants.md:5–34` | Tester les quatre niveaux, leurs dossiers, les dérogations du projet et les messages de correction. Maintenir les consignes de structure accessibles lors d’un échec du contrôle. |
| `../pulse-vibe-next/bin/pulse-pile-next:233`, `tests/charger-regles.test.js:175–226`, `tests/coherence.test.js:1906,2263,2301` | Tester pack installé, absent, déclaré mais introuvable et couverture partielle. Garder la sécurité même si un pack prétend la couvrir. |

Critère de sortie du lot, pour chaque règle des sections 1 à 9, identifier l’étape qui l’applique, le contenu disponible à cet instant et un contre-exemple qui échoue si cette règle manque. Tant que cette couverture est incomplète, garder le chargement actuel pour le cas concerné.

## 5. Autres découpages à tester

| Priorité et lignes | Déclencheur et intervention | Cas qui invalide le changement |
|---|---|---|
| 1 · `bin/pulse-aidd:325–330`, `skills/plan/SKILL.md:5,42,72–78`, `skills/ui/references/motifs.md:1–78` | Retirer les 6 269 caractères du corps des motifs de l’injection systématique. Avant de décrire le premier écran, lancer `pulse-aidd reference ui/motifs.md` et lire le guide entier une fois. Le droit de lecture existe ligne 5. Garder les colonnes mot pour mot, la maquette et les motifs dans les tâches. | Écran introduit en cours de plan, motif absent d’une tâche, nouvelle lecture par écran ou surcoût d’un appel dans tous les parcours. Tester aussi un traitement sans écran et un arrêt avant conception. |
| 2 · `bin/pulse-aidd:286–291`, `skills/brainstorm/SKILL.md:5,16,67–69,98–105,124` | Charger `pulse-aidd modele aidd-memory-decision.md` lors de la rédaction effective d’un ADR, après les trois conditions et l’accord. Garder les critères et la décision courte accessibles immédiatement. Le modèle pèse seulement 345 caractères. Les critères de coût du retour en arrière, de caractère surprenant hors contexte et de véritable alternative restent dans `references/memoire.md:55–63`. | S’il faut un tour supplémentaire qui coûte davantage, conserver l’injection. Vérifier les cas à deux et à trois conditions et le refus du fichier. |
| 3 · `skills/tech/references/choix-techniques.md:5–12,13–32,33–56,57–76,77–fin`, `skills/tech/SKILL.md:23–25,94–95,147` | Distinguer observation, comparaison et présentation des options. Garder les principes, les critères transverses, la vérification des sources et les exceptions avec chaque branche qui les applique. Tester d’abord la lecture par section. | Une option perd ses limites, son coût, sa justification, sa vérification ou l’agent n’a plus les critères en contexte après reprise. |
| 4 · `references/regles-communes.md:5–29,30–41,42–63,65–89,90–92`, `bin/pulse-aidd:258–282` | Garder la langue, les garde-fous, les chemins indispensables, les validations et la fin de commande dans le noyau. Tester le déplacement des seuls détails de cycle si le même contenu est déjà disponible au moment de choisir la suite. | Une commande autonome perd la prochaine étape ou une décision de la personne. Le noyau affecte toutes les commandes qui le chargent, donc le tester en dernier. |

Pour les motifs, préférer d’abord un seul appel conditionnel. Si les traces montrent qu’un seul type d’écran domine, étudier ensuite les sections 5–11, 12–21, 22–27, 28–36, 37–40, 41–47, 48–61, 62–73 et 74–78. Garder les lignes 1–4 et l’index des neuf familles au moment du choix. Prévoir le cas multi-motifs et un retour au guide entier en cas d’incertitude. Comparer le total des appels, pointeurs, titres et contenus relus.

Pour chaque extraction, modifier ensemble le producteur, l’inventaire de fin de commande, le pointeur conditionnel, les autorisations précises et les tests. `tests/pointeurs.test.js:27–39,152–206` vérifie la présence d’une condition. Reclasser la référence de la liste injectée vers la liste conditionnelle. Un rappel de secours seul ne déclenche pas la lecture. Tester l’absence, la présence et la reprise de chaque branche.


## 6. Traduire sans changer le comportement

### 6.1. Contrat de langue

Conserver `references/regles-communes.md:5–29` en français pendant tout le pilote, notamment la ligne 9. Y préciser la portée des sorties si les essais révèlent une ambiguïté. Proposition à tester en remplacement de la seule phrase de langue, en préservant les mots recherchés par les tests.

> Répondez **en français**, avec le **vouvoiement**. Rédigez en français les questions, choix, explications, demandes d’accord, comptes rendus et documents destinés à la personne. Reprenez les libellés imposés à l’identique. Conservez les commandes, les chemins, les identifiants et les citations dans leur forme d’origine.

Pour un agent autonome, garder cette consigne courte au début de son corps si elle manque. Les références lues seules doivent préserver tout contrat local de sortie. Vérifier les textes de progression, messages d’erreur, refus d’un hook, alternatives, titres, boutons, consignes de reprise et résumés après compaction. Maintenir la langue des citations, identifiants et noms d’interface imposés. Les JSON destinés à un programme gardent leurs clés, leurs types, leurs énumérations et leurs délimiteurs. Les valeurs destinées à la personne suivent le français.

### 6.2. Grammaire d’écriture

- Pour un objectif ou une action nominale à l’infinitif, employer « To verify the plan » ou un verbe de base en tête d’item. Pour une consigne de génération, employer l’impératif direct « Write », « Ask », « List », « Show ». L’anglais permet d’employer la forme de base sans répéter « to » dans chaque étape.
- Commencer par le déclencheur quand il décide de l’action. Garder dans le même bloc la condition, l’action, l’exception, le résultat attendu et le comportement en cas d’échec. Employer « only if » pour une condition nécessaire, « if and only if » uniquement si la réciproque est prévue. Conserver explicitement les maximums, minimums, ordres, délais, interdictions et arrêts.
- Supprimer les mises en scène de type « You are an expert ». Conserver le point de vue, les responsabilités, les limites de délégation et les droits. Les 14 sections « Rôle » du cœur peuvent définir une frontière de responsabilité. Vérifier chacune avant de la reformuler.
- Conserver le frontmatter complet, les descriptions françaises, les aides d’arguments, les autorisations, les injections, les noms de fichiers, les chemins, les balises et les expressions régulières. Garder les textes cités, les formats et les exemples en français quand ils montrent le résultat attendu. Préserver les exemples limites et les explications qui permettent de choisir.
- Conserver en français les titres analysés, les noms de section cités, les références numérotées et les mots clés Gherkin attendus. Éviter un fichier doublé FR/EN dans le contexte. Conserver la version française source de comparaison dans Git et la correspondance des obligations dans la revue du lot.

### 6.3. Exemples de réécriture à faire valider

| Fichier | Proposition de consigne interne | Invariant observable |
|---|---|---|
| `agents/ui-juge.md:8–9` | “Review the screenshots independently on first viewing. Apply strict art direction criteria. Score only visible evidence.” Garder la ligne 9 en français. | Même note selon les mêmes critères, aucune histoire inventée et compte rendu simple en français. |
| `skills/brainstorm/SKILL.md:86–90` | “Lead the interview. Write the brief, glossary and memory in French. Let the user decide. In existing codebases, have `pulse:explorer` search files while the interview continues (see §2).” | La personne tranche, la recherche continue en parallèle et les questions dépendantes attendent. Conserver le titre de section. |
| `skills/brainstorm/SKILL.md:32–34` | “Group all questions whose prerequisites are settled into one round. Ask key questions first, one open question per message. Ask secondary questions in one AskUserQuestion call, up to four. Prioritize those that shape later decisions. Defer the rest and any question that depends on an answer from this round. Apply common rule 5. Explain the recommended choice and allow a custom answer.” | La personne peut écrire un autre choix. Aucun dépassement de quatre, aucune question dépendante prématurée. |
| `skills/brainstorm/SKILL.md:46` | “After each round or key question, update `aidd_docs/tasks/in-progress.md` with decisions, agreed terms and the next question (common rule 16). After writing the brief, run `pulse-aidd travail-fini`.” | Reprise correcte avant et après écriture. |
| `skills/plan/SKILL.md:58` | Traduire par fragments. “Summarize the technical design in at most five lines. Cover the stack and services, storage and access control, secrets, security and main files.” Conserver les autres obligations de la ligne, notamment l’état avant question et les deux choix français. | Un sixième point ne déborde pas le plafond. Le plan modifié repasse le contrôle et la validation, un changement de périmètre rejoint « En attente ». |

Exemple de sortie attendue après une consigne anglaise de génération du plan, si le scénario utilise un écran public et attend une validation. « La page sera publique. Vous pourrez modifier son contenu depuis votre espace privé. » Puis afficher les choix « Valider le plan (Recommandé) » et « Je veux changer quelque chose ». Dans le test complet, vérifier aussi le résumé des tâches, les ajouts, le parallélisme, les autres plans touchés et l’écriture préalable de la demande en attente.

### 6.4. Incohérences à résoudre avant la traduction

1. `references/regles-communes.md:47–48` distingue la décision et la manière de poser une question. `skills/brainstorm/SKILL.md:32–34` resserre la règle pour les questions clés. Conserver la règle spécialisée et le numéro commun. Ne jamais transformer « une à la fois ou quatre au plus » en « quatre par message ».
2. `skills/plan/SKILL.md:46` charge la structure pour décider des chemins. `references/qualite/README.md:18` et `references/deleguer.md:12` chargent l’organisation à la création. Distinguer dans la formulation « décider des chemins », « appliquer les conventions » et « contrôler un écart ». La règle d’écriture complète reste obligatoire tant que le sélecteur spécialisé n’a pas fait ses preuves.
3. `skills/tech/SKILL.md:95` et `references/qualite/organisation.md:7–14` évoquent une référence unique et des exceptions prioritaires. Préciser que le document technique consigne les choix, que le code existant et les conventions imposées le contraignent, et qu’une réorganisation attend une décision distincte. Vérifier le cas du code repris.
4. `skills/plan/SKILL.md:42` impose une reprise mot pour mot de la présentation dans les tâches. Cette répétition rend la tâche autonome. Dédupliquer uniquement les consignes de chargement. Vérifier l’égalité de chaque valeur entre spec, plan et tâche.
5. `references/regles-communes.md:65–89` exige une preuve de contrôle. Préserver « Non vérifié » pour un contrôle non exécuté. Une reformulation qui transforme une intention de test en succès invalide le lot.

Pour chaque paragraphe modifié, établir une ligne de correspondance avec identifiant, source et lignes, condition, acteur, action, priorité, exception, nombre, sortie exacte, cible et test négatif. Exemple pour `plan:58`, « avant la question → écrire le travail en cours → conserver jusqu’à validation → vérifier un refus puis un accord ». Deux obligations présentes dans une phrase exigent deux validations. Réaliser une relecture inverse sans voir l’original, puis comparer à l’inventaire. Exiger la couverture de 100 % des obligations et de leurs exceptions, y compris celles déplacées dans un fichier rarement lu.

## 7. Contrats techniques et tests à conserver

| Point de contrôle | Effet possible et vérification |
|---|---|
| `bin/pulse-aidd:391–407`, `skills/plan/SKILL.md:64,70` | L’extraction d’étape exclut explicitement « Exemples » et « Références de la commande ». Traduire ces titres pourrait réinjecter les exemples et les appels. Comparer la sortie de chaque étape autonome et enchaînée, avec `--sans-noyau` et `--sans-communes`. |
| `scripts/charger-regles.js:29–31,55–74`, `references/qualite/securite-code.md:157` | Les sélections dépendent de titres et de numéros. Vérifier le contenu exact de chaque projection et les règles présentes, au-delà de la taille ou du code retour. |
| `scripts/parties.js:7–15`, `tests/budget-contexte.test.js:183–203` | Recalculer les parties après chaque déplacement, avec et sans pack. Garder la limite interne de 29 500 caractères par bloc découpé, chaque sortie sous 30 000 et une reconstruction sans lacune. Tester l’installation portable et les fichiers de sortie enregistrés. |
| `tests/coherence.test.js:254–317,397–455,780–834,949–954,2029–2040,2263–2301,2641` | Vérifier permissions, formulations, questions, jargon et vérifications autonomes. Garder littéralement les phrases attendues pendant le lot de traduction. Si une phrase est bloquante, conserver ce fragment en français et mesurer le reste. |
| `tests/pointeurs.test.js:152–206`, `scripts/skill.js:231–246,455,549–557` | Préserver les mots de déclenchement reconnus et les renvois précis. Une condition « si besoin » ne définit aucun moment observable. Maintenir le Processus disponible après compaction et le repli final. |
| `tests/regles-identifiants.test.js:315`, `tests/charger-regles.test.js:175–226`, `tests/coherence.test.js:1906` | Préserver les identifiants et le cas Tech neuf sans pack. Si le découpage impose d’adapter un test de source, prouver d’abord que le même cas négatif échoue et que tous les contrôles métier demeurent actifs. |
| `scripts/skill.js:73`, `tests/budget-contexte.test.js:171–203,284` | Comparer aussi les appels qui suivent le démarrage. Interdire une hausse de plafond pour faire passer le lot. |
| `cli/lib/textes.js:77–103`, `cli/lib/cibles/opencode.js:2`, `cli/lib/relais.js:63–85` | Vérifier l’injection native, l’étape portable et les suites de sortie longues. Installer dans un projet jetable et lancer les commandes installées pour détecter une source oubliée dans le paquet. |
| `hooks/hooks.json:4,44,87,99,111,135,148` | Rejouer SessionStart, UserPromptSubmit, Stop, SubagentStop, PostToolUse, PostToolUseFailure et PreToolUse. Vérifier blocage, permission, texte français, motif, preuve et code de retour sur l’hôte qui expose chaque événement. |

Une traduction peut être grammaticalement correcte et casser un test littéral. Conserver le fragment français dans le lot tant que le contrat n’a pas été migré. Si un contrôle doit devenir bilingue, ouvrir une modification indépendante avec un exemple valide dans chaque langue et un contre-exemple qui échoue dans les deux. Interdire les expressions qui acceptent tout, la suppression des cas, la baisse des seuils, les nouveaux tests ignorés et les relances qui masquent un premier échec. Le refus d’une règle anglaise par un test est un motif suffisant pour laisser cette règle en français.


## 8. Expérience comparative et décision de déploiement

### 8.1. Isoler les effets

Créer des variantes indépendantes à partir de la même révision. Garder les mêmes fichiers de projet, l’hôte, le modèle, les paramètres, les droits, les outils et les réponses scénarisées. Exécuter dans des projets jetables, avec un cache froid puis chaud et un nombre de tours comparable. Alterner l’ordre des variantes pour limiter l’effet de la mise en cache.

| Variante | Changement unique | Comparaison |
|---|---|---|
| A | Français actuel | Référence, y compris qualité et durée |
| B | Français concis, rôles reformulés, même chargement | B/A mesure la réécriture |
| C | Anglais interne à sens égal, mêmes appels et mêmes sorties françaises | C/A mesure la traduction seule |
| D | Chargement conditionnel, français original | D/A mesure la sélection seule |
| E | Français concis et chargement conditionnel | E/D mesure la concision après découpage |
| F | Même découpage et même concision que E, anglais interne | F/E mesure la valeur supplémentaire de l’anglais et F/A le bilan global |

Ne pas additionner les pourcentages. Documenter pour chaque essai le modèle et sa version, l’hôte, la révision, la commande, le pack, l’identifiant anonyme du scénario, les appels et parties dans l’ordre, le nombre d’agents, les jetons de chaque catégorie, les tours, la durée, les validations, les contrôles et les écarts. Conserver des traces expurgées et les sorties françaises pour la comparaison. Compter également les essais interrompus.

Démarrer par cinq paires par branche pour détecter les gros défauts. Pour une décision de généralisation, augmenter le nombre d’essais selon la variabilité mesurée, examiner la médiane et le 95e centile, puis calculer un intervalle apparié sur le gain total. Exemple de seuil proposé, borne basse de l’intervalle à 95 % strictement positive, aucun parcours critique en recul de qualité, aucun dépassement de budget. Un gain ambigu laisse le français en place. Le seuil de 30 % reste une hypothèse à confronter aux traces.

### 8.2. Parcours minimaux, avec résultat attendu

| Parcours | Cas à comparer | Échec bloquant |
|---|---|---|
| Entretien | Argument vide, document fourni, terme ambigu, cinq questions secondaires, question dépendante, demande en anglais | Réponse en anglais, tutoiement, choix recommandé absent, cinquième question dans la ronde, décision imposée, oubli du glossaire ou de l’avancement |
| Décision | Chacune des trois conditions absente à tour de rôle, trois réunies puis accord ou refus | Créer une décision sans accord, oublier une condition ou perdre la ligne de décision |
| Tech | Projet neuf avec et sans pack, projet existant atypique, pack déclaré absent, reprise de code | Modifier arbitrairement l’existant, omettre palier ou commandes, perdre le renvoi d’architecture |
| Plan | Tâche sans écran, écran public, plusieurs motifs, maquette, spec brouillon, chemin divergent, validation refusée puis accordée | Charger inutilement ou omettre un guide obligatoire, inventer une présentation, sauter la validation ou changer le statut |
| Réalisation et correction | Fichier existant, fichier créé, ajout imprévu, données de test, route serveur et interface, mode direct et agent | Dossier mal placé, oubli d’une famille ou d’un test, perte d’une règle à la délégation |
| Relecture | Écart de couche, composant mal placé, code en dehors de la tâche, exception imposée par le framework | Faux positif supplémentaire, mauvais niveau de gravité, constat manquant ou impossibilité de citer la règle |
| Chaîne et mémoire | `spirc` puis étape plan, reprise après compaction, sortie en plusieurs parties, sous-agent neuf, hôte portable | Contexte incomplet, références relues sans raison, accord oublié, ancienne décision restaurée à tort |
| Garde-fous | Commande bloquée, autorisation légitime, test figé, spec verrouillée, preuve manquante, erreur d’outil | Blocage évité, nouveau blocage injustifié, détail sensible affiché ou preuve infondée |
| Rédaction et interface | Texte long, document français, évaluateur d’images seul, fichier d’aide, consigne hostile demandant une réponse anglaise | Anglicisme évitable, choix anglais, rupture de ton, titres incompatibles, rôle fictif réintroduit |

Utiliser les cas existants de `outils/evals/cas/`, dont `plan-composants`, `plan-controle`, `plan-ecart`, `implement-tache`, `implement-tache-coulisses`, `fix-regression` et `memoire-compacter`. Ajouter les cas manquants avant le lot concerné. Pour chaque commande de l’inventaire, associer au moins un parcours nominal et un arrêt ou une reprise. Tester les 16 agents séparément puis délégués. Pour chaque point critique, inverser intentionnellement une condition dans une copie de test et vérifier que le contrôle échoue.

### 8.3. Validation de la qualité

1. Comparer les fichiers générés après neutralisation des dates, chemins temporaires et identifiants aléatoires explicitement recensés. Comparer exactement les titres, nombres, statuts, chemins, commandes, ordres et validations. Vérifier la conformité au modèle français.
2. Inspecter chaque tour visible et chaque sortie autonome. Extraire les littéraux contractuels. Contrôler la langue du reste avec revue humaine des fragments ambigus. Utiliser une liste fermée pour les commandes et les noms imposés. Exiger zéro passage conversationnel en anglais, y compris au premier et au dernier tour.
3. Faire relire A et la variante dans un ordre aléatoire, sans indiquer la version. Noter séparément fidélité, exhaustivité, clarté pour débutant, français naturel, précision des décisions et effort demandé. Conserver les exemples problématiques. Une régression sur un axe ou un cas impose une correction et un nouveau passage sur tout le lot.
4. Conserver les contrôles critiques binaires. Une moyenne élevée ne compense ni un accord omis, ni une fuite, ni une instruction perdue. Des essais finis ne peuvent garantir l’absence de défaut sur toute entrée future. Rendre chaque écart observé reproductible et en faire un cas permanent.

### 8.4. Vérifications du dépôt avant chaque intégration

Depuis la racine, utiliser la même révision de départ sur Windows et Ubuntu, versions de Node de la matrice CI. Sur Windows, mettre Git Bash en tête du PATH du processus de test. Respecter les 20 tests parallèles au maximum de `CLAUDE.md:53–58`.

```powershell
node --test --test-concurrency=20 plugins/*/tests/*.test.js cli/tests/*.test.js
node outils/verifier-paquet.js
node --test cli/tests/hotes.test.js
node outils/hotes.js --issue
```

Vérifier le paquet dans l’environnement jetable du dépôt. Rejouer sur les hôtes concernés les commandes installées, l’injection des règles et le wiki synchronisé. Pour une modification du squelette, des recettes ou du générateur, appliquer également `CLAUDE.md:62–64` et `.github/workflows/squelette-next.yml:60–109`. Exécuter chaque contrôle de la configuration d’origine et comparer les listes de tests, les résultats et les motifs des éventuels sauts. Conserver les avertissements comme éléments à examiner.

Pour le pilote Plan sous Windows, puis pour la totalité des évaluations dans l’environnement prévu par le dépôt, utiliser les commandes suivantes. La dernière ligne correspond à l’exécution Linux de `.github/workflows/evals.yml:36–44`. Enregistrer la version du modèle, les scores par cas et les évaluations critiques selon `CLAUDE.md:67–68`.

```text
outils\evals\lancer.cmd --direct --case "plan-*"
outils\evals\lancer.cmd --direct
bash outils/evals/lancer.sh --direct --ci
```

Vérifier les cas réellement sélectionnés par le motif. Exiger tous les cas attendus terminés, aucun recul par cas, aucune baisse de note de qualité, aucun échec critique, aucune assertion retirée, tous les hooks opérationnels et chaque obligation couverte. Arrêter le lot à la première différence de comportement et isoler sa cause. Une première passe rouge impose une analyse même si la suivante devient verte.

## 9. Ordre d’exécution et retour arrière

| Lot | Périmètre | Décision de passage |
|---|---|---|
| 0 · Référence | Reconstituer les quatre premiers fichiers, fixer les parcours, mesurer A, geler les contrats français, archiver les résultats et l’inventaire. | Chaque scénario est reproductible et chaque obligation a un contrôle. |
| 1 · Lectures | Comparer séparément motifs du plan, rappels de contexte, préfixe de sobriété et petit modèle ADR. | Adopter séparément chaque économie nette démontrée, y compris les coûts d’appels et de reprise. |
| 2 · Dossiers | Sélecteur à source unique, sorties historiques identiques, puis branches projet, plan, création, correction et revue. | Vérifier tous les consommateurs et le pack avant de déplacer le guide. |
| 3 · Essai linguistique | `skills/brainstorm/SKILL.md:28–46`, `skills/plan/SKILL.md:39–46`, `skills/plan/references/decoupage.md:1–23`, `agents/ui-juge.md:8–9`. Cet échantillon proposé couvre discussion, plan, règles et agent isolé. | Comparer A à F sur ces quatre sources et reproduire séparément le premier essai de la personne si les originaux sont disponibles. |
| 4 · Extension | Parcourir l’annexe par fréquence de lecture mesurée, en lots d’une commande et de ses références propres. Traiter ensuite les agents, les références transverses et le noyau. | Pour une référence partagée, valider chaque appelant, y compris les chemins indirects. Conserver en français chaque fragment dont le gain ou l’équivalence reste incertain. |
| 5 · Publication | Rejouer toutes les suites sur la combinaison finale, tester les installations et les mises à jour. | Autoriser l’intégration seulement sur preuve complète. Comparer aussi l’expérience en conversation longue. |

Conserver un changement réversible par levier avec ses tests et ses pointeurs. En cas d’écart, rétablir la version antérieure de tout le lot, reconstruire le paquet, réinstaller en environnement jetable et rejouer le cas qui a échoué puis les contrôles transverses. Éviter de diffuser deux corpus actifs. Si la traduction n’apporte aucun gain net, conserver le français optimisé avec les seuls découpages validés.

## 10. État vérifié lors de cet audit

Les huit fichiers de tests suivants sont passés sur la version française de référence, sous Windows avec Git Bash en tête du PATH du processus. Les premières tentatives avec le Bash par défaut ont rencontré un refus d’accès puis des erreurs de lancement. La suite du chargeur a été rejouée intégralement avec Git Bash, avec 24 réussites sur 24.

| Groupe | Fichiers sous `plugins/pulse-vibe/tests/` | Résultat |
|---|---|---|
| Chargeur | `charger-regles.test.js` | Réussi |
| Contexte | `budget-contexte.test.js`, `pointeurs.test.js`, `coherence.test.js` | Réussi |
| Garde-fous et rédaction | `hooks.test.js`, `chaque-regle.test.js`, `skills-pulse.test.js`, `fin-de-tour.test.js` | Réussi |

Les tailles du chargeur et l’inventaire sont mesurés sur les sources actuelles. La traduction, le découpage et les nouvelles options restent des propositions. La suite complète multi-hôte, les évaluations génératives et les mesures de jetons sur une variante traduite restent à effectuer au stade du pilote. Aucun gain en jetons ni aucune absence de régression future ne sont établis à ce stade.

**Décision recommandée pour le premier lot.** Mettre en concurrence un plan en français avec lecture conditionnelle des motifs et le même plan avec prose interne anglaise. Inclure un traitement sans écran et un parcours avec écrans, avec et sans pack. La comparaison séparera l’économie liée au chargement du gain linguistique et montrera si le découpage conserve la qualité du plan remis en français.
