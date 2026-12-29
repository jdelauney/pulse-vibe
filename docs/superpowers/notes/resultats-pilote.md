# Pilote Pulse · Coût des instructions et contrôle des régressions

> **Historique du pilote.** Pour continuer dans Claude Code, lire [la campagne Claude et les résultats de K](reprise-K.md). Les chiffres et blocages ci-dessous décrivent une étape antérieure. Les correctifs G et K sont des archives à comparer avec la base française. Le pilote K figure déjà dans le code de cette branche.

**G est la seule variante modifiée qui passe tous les contrôles locaux exécutés.** Elle retire 674 jetons sur 345 384 dans le scénario global avec motifs, soit **0,195 %**. Le second compteur donne **0,258 %**. Le gain sur le parcours resserré des quatre sources atteint 1,281 %. L’objectif de 30 % concerne bien la consommation totale.

**Décision de diffusion suspendue.** L’organisation a désactivé l’accès Claude Code par abonnement dans l’environnement des évaluations. Les cinq tentatives de référence ont échoué avant l’inférence. Les jetons de conversation et la langue des réponses effectives restent inconnus. Les résultats chiffrés ci-dessous portent sur les instructions. Le dépôt de travail conserve ses fichiers français.

Révision `99acf1c44a91afdfa47840df5f1b84a7fb382048`. Le pilote porte sur les extraits proposés, avec les titres, les exemples et les textes de sortie protégés. Chaque variante a été construite dans une copie indépendante. G est un essai supplémentaire après les échecs de B à F. Les tests et les hooks du projet sont identiques dans les sept copies.

[Ouvrir la variante G](pilote/G.patch) · [Mesures par commande et par fichier](pilote/o200k_base.csv) · [Détail des agents](pilote/agents.csv) · Télécharger les variantes et les vérifications (archive locale, voir les tableaux du dossier pilote)

## 1. Comparaison globale

Le scénario global charge les 35 commandes une fois chacune et les 16 agents une fois chacun, sans pack déclaré. Les règles communes sont comptées à chaque chargement. La référence du plan apparaît dans deux commandes. La colonne « lu » ajoute la lecture du guide des motifs d’écran dans les variantes qui le diffèrent. La colonne « évité » décrit une tâche qui se termine avant de traiter le moindre écran. Les valeurs positives expriment une économie sur A. Les chiffres utilisent le même périmètre pour le numérateur et le dénominateur.

| Variante | Traitement | Jetons globaux, guide lu | Gain global, lu | Gain global, évité | Gain parcours avec écran | Échecs Linux |
|---|---|---|---|---|---|---|
| A | Référence française | 345 384 | 0,000 % | 0,000 % | 0,000 % | 0 |
| B | Français concis | 344 660 | 0,210 % | 0,210 % | 1,461 % | 5 |
| C | Anglais, formulation développée | 344 414 | 0,281 % | 0,281 % | 1,936 % | 4 |
| D | Français initial et motifs à la demande | 345 409 | -0,007 % | 0,480 % | -0,081 % | 1 |
| E | Français concis et motifs à la demande | 344 685 | 0,202 % | 0,690 % | 1,381 % | 6 |
| F | Anglais concis et motifs à la demande | 344 186 | 0,347 % | 0,834 % | 2,423 % | 5 |
| G | Anglais partiel et passages contrôlés en français | 344 710 | 0,195 % | 0,195 % | 1,281 % | 0 |
Le parcours resserré additionne un entretien, un plan avec ses lectures de structure et de cas limites, puis un appel au juge d’image. Il sert à mesurer les sources dans un enchaînement fixe. Les parcours réels peuvent ajouter des tours, des outils, des relectures, des sorties et du cache. Une commande sans écran garde ici les mêmes autres lectures pour isoler l’effet du guide.

**L’anglais seul** se mesure avec C contre A, sous réserve de changements de syntaxe liés à la langue. **La concision** se mesure avec B contre A. **Le chargement conditionnel** se mesure avec D contre A. E et F combinent les leviers. Le passage E vers F combine changement de langue et resserrement dans certaines phrases, donc sa différence ne permet pas d’attribuer tout le gain à l’anglais.

Avec un écran, D ajoute 25 jetons au scénario global. Sans écran, D en retire 1 659. Une lecture différée qui déclenche un appel supplémentaire peut encore augmenter la facture. Le meilleur score global avec écran revient à F, qui échoue à cinq contrôles. La comparaison ne justifie pas d’étendre automatiquement la traduction.

### Décompte détaillé avec o200k_base

| Périmètre | A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|---|
| skills/brainstorm/SKILL.md | 2 747 | 2 717 | 2 694 | 2 747 | 2 717 | 2 665 | 2 723 |
| skills/plan/SKILL.md | 2 873 | 2 730 | 2 705 | 2 898 | 2 755 | 2 666 | 2 786 |
| skills/plan/references/decoupage.md | 1 413 | 1 142 | 1 043 | 1 413 | 1 142 | 966 | 1 136 |
| agents/ui-juge.md | 926 | 917 | 917 | 926 | 917 | 911 | 917 |
| 4 sources | 7 959 | 7 506 | 7 359 | 7 984 | 7 531 | 7 208 | 7 562 |
| corpus | 266 618 | 266 165 | 266 018 | 266 643 | 266 190 | 265 867 | 266 221 |
| entretien | 9 167 | 9 137 | 9 114 | 9 167 | 9 137 | 9 085 | 9 143 |
| plan initial | 16 914 | 16 500 | 16 376 | 15 255 | 14 841 | 14 576 | 16 550 |
| plan sans écran | 20 905 | 20 491 | 20 367 | 19 246 | 18 832 | 18 567 | 20 541 |
| plan avec écrans | 20 905 | 20 491 | 20 367 | 20 930 | 20 516 | 20 251 | 20 541 |
| juge | 926 | 917 | 917 | 926 | 917 | 911 | 917 |
| 35 commandes | 318 907 | 318 192 | 317 946 | 317 248 | 316 533 | 316 040 | 318 242 |
| 16 agents | 26 477 | 26 468 | 26 468 | 26 477 | 26 468 | 26 462 | 26 468 |
| 35 + 16 | 345 384 | 344 660 | 344 414 | 343 725 | 343 001 | 342 502 | 344 710 |
| 35 + 16 avec motifs | 345 384 | 344 660 | 344 414 | 345 409 | 344 685 | 344 186 | 344 710 |
| parcours pilote avec écran | 30 998 | 30 545 | 30 398 | 31 023 | 30 570 | 30 247 | 30 601 |
| parcours pilote sans écran | 30 998 | 30 545 | 30 398 | 29 339 | 28 886 | 28 563 | 30 601 |
### Sensibilité au compteur

| Mesure | A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|---|
| Quatre fichiers, o200k_base | 0,000 % | 5,692 % | 7,539 % | -0,314 % | 5,378 % | 9,436 % | 4,988 % |
| Quatre fichiers, cl100k_base | 0,000 % | 5,682 % | 10,036 % | -0,335 % | 5,347 % | 11,621 % | 6,597 % |
| Global avec lecture, o200k_base | 0,000 % | 0,210 % | 0,281 % | -0,007 % | 0,202 % | 0,347 % | 0,195 % |
| Global avec lecture, cl100k_base | 0,000 % | 0,212 % | 0,374 % | -0,008 % | 0,204 % | 0,431 % | 0,258 % |
| Pilote avec écran, o200k_base | 0,000 % | 1,461 % | 1,936 % | -0,081 % | 1,381 % | 2,423 % | 1,281 % |
| Pilote avec écran, cl100k_base | 0,000 % | 1,470 % | 2,596 % | -0,087 % | 1,383 % | 3,006 % | 1,706 % |
### Où se situe l’objectif de 30 %

Avec le premier compteur, la référence globale équivaut à 345 384 jetons d’instructions. Une baisse de 30 % demanderait d’en épargner au moins **103 616**. G en retire **674**. Le fichier de découpage est injecté deux fois, dans le plan et sa révision. Il apporte à lui seul **554** jetons économisés, soit 82,2 % du gain global de G. Le premier endroit à examiner est donc la fréquence de chargement de chaque référence partagée.

Même supprimer intégralement les quatre sources du panier initial donnerait une borne théorique voisine de 2,7 % sur ce panier, en comptant deux fois le guide. Cette borne purement arithmétique serait incompatible avec le maintien des instructions. Le résultat antérieur de 1,6 % reste plausible pour un parcours ciblé. La fréquentation réelle de chaque commande reste inconnue.

Pour une mesure de production, fixer un échantillon de parcours représentatifs et leur fréquence. Pour chaque variante, additionner entrées, lectures et écritures de cache et sorties selon la convention du fournisseur, pour tous les appels, reprises, agents et corrections. Comparer les sommes pondérées avec les mêmes poids. Publier aussi le coût facturé et la durée. Ces tableaux ne permettent aucune extrapolation linéaire au nombre de fichiers.

## 2. Modifications soumises aux tests

| Fichier et lignes d’origine | Portée du pilote | Choix de G |
|---|---|---|
| `skills/brainstorm/SKILL.md:28–46` | Branche, questions ouvertes, outil de choix, report et reprise | Garder en français la règle commune 5, les réponses types, les exemples et l’état de la conversation. Traduire les actions de tri, les dépendances et les questions. |
| `skills/plan/SKILL.md:39–46` | Choix techniques, pile, écrans, données, sécurité et chemins | Garder les paragraphes écrans et fichiers, les libellés, les chiffres et les protections. Traduire les autres instructions de cette plage. |
| `skills/plan/references/decoupage.md:1–23` | Dix règles, ordre, stockage, dépendances et compatibilité avec le pack | Garder les lignes 8, 11, 16 et 23 intégrales, les titres et les chaînes contractuelles françaises. Préserver les seuils et le sens des dépendances. |
| `agents/ui-juge.md:8–9` | Première impression et preuves visibles | Remplacer la posture de rôle par des actions. Garder la ligne 9 qui impose le français, les phrases courtes et le vocabulaire simple. Les permissions et le format restent identiques. |
| `bin/pulse-aidd:329` et `skills/plan/SKILL.md:42,78` | D, E et F uniquement. Sortir les motifs du contexte puis les appeler à la première conception d’écran. | Garder le chargement initial. Cette modification de support sort des quatre sources traduites et explique pourquoi la somme des fichiers manque une partie du gain. |

Dans G, une consigne de français et de vouvoiement figure dans les deux commandes et le guide partagé. Le juge conserve sa consigne locale. Le contrôle des littéraux vérifie les extraits en code, les citations françaises, les champs structurés et le frontmatter. Les explications anglaises emploient des verbes d’action. Un test statique ne tranche pas la compréhension des exceptions par le modèle.

## 3. Tests, contrôles automatiques et paquet

Sous Ubuntu dans WSL, chaque copie a exécuté la même suite Node complète sur les trois plugins et la CLI, avec une concurrence de 12. Chaque essai a ensuite exécuté le vérificateur de paquet, y compris l’installation, les relais, le contrôle de commandes et la désinstallation.

| Version | Réussis | Échecs | Ignorés | Paquet |
|---|---|---|---|---|
| A | 2727 | 0 | 9 | OK |
| B | 2722 | 5 | 9 | OK |
| C | 2723 | 4 | 9 | OK |
| D | 2726 | 1 | 9 | OK |
| E | 2721 | 6 | 9 | OK |
| F | 2722 | 5 | 9 | OK |
| G | 2727 | 0 | 9 | OK |
**G sous Windows** a également terminé avec 2 732 réussites, zéro échec et quatre exclusions de plateforme sur 2 736. Les neuf exclusions Linux ont une réussite Windows et les quatre exclusions Windows une réussite Linux. Les intitulés des deux ensembles exclus sont disjoints. Le contrôle complet de G a donc couvert les 2 736 cas sur au moins un des deux systèmes. Les variantes rejetées ont été écartées dès la comparaison Linux.

Une première exécution de A sous Windows a échoué sur des messages parasites au sujet de /tmp dans Bash. La référence de comparaison utilisée pour toutes les variantes est A sous Linux. La nouvelle exécution complète de G sous Windows passe. Cette différence d’environnement ne permet pas d’attribuer aux instructions un changement des messages de Bash.

Les tests des hooks, des permissions, des garde-fous, des contrôles de fin de tour et des adaptateurs passent sur G. Le paquet installé bloque les simulations de commande interdite via les hooks Codex, Cursor et Copilot. Les contrôles de paquet passent aussi pour les variantes rejetées, ce qui montre l’importance de conserver les tests sur les consignes. Les vérifications de hooks dans une conversation Claude réelle restent à effectuer.

### Régressions observées

- B, C, E et F modifient des formulations vérifiées littéralement par `tests/coherence.test.js:788–798,834,1878–1880,2155`. Il s’agit de la mise en place du plan, des questions secondaires, de la recette du pack et de la présentation de l’écran. La ligne 834 impose la formulation française des questions secondaires. G garde les passages concernés à l’identique.
- B et E emploient une formulation qui déclenche également le contrôle sur l’enchaînement de commandes, `tests/coherence.test.js:2326`.
- D, E et F cassent `tests/pulse-aidd.test.js:522–524`. Le test exige explicitement la présence du guide des motifs dans le contexte du plan. La lecture à la demande a été écartée de G.
- G conserve les assertions et les protections existantes. Les résultats par test sont dans les deux matrices de l’archive. Les échecs de formulation restent des motifs de rejet même si une traduction paraît sémantiquement proche.

## 4. Vérification individuelle des 16 agents

Pour chaque couple agent et variante, exécuter le vérificateur du dépôt, charger l’agent avec la commande du plugin et comparer sa sortie au fichier octet par octet. Comparer les permissions, les champs YAML, les titres, les extraits littéraux et les consignes après la ligne 8. Les 112 chargements et les 112 contrôles statiques ont réussi. Un seul agent change dans le pilote. La colonne de langue indique où le mot « français » figure dans le fichier de G.

| Agent | Contrôle de A à G | Français, ligne | Jetons A | Jetons G | Réponses réelles |
|---|---|---|---|---|---|
| `designer` | 7/7 | 9 | 2480 | 2480 | Bloqué |
| `explorer` | 7/7 | absente | 882 | 882 | Bloqué |
| `fixer` | 7/7 | 22 | 1199 | 1199 | Bloqué |
| `implementer` | 7/7 | 50 | 2857 | 2857 | Bloqué |
| `memory-compactor` | 7/7 | 9 | 1211 | 1211 | Bloqué |
| `perf-auditor` | 7/7 | 10 | 898 | 898 | Bloqué |
| `redacteur` | 7/7 | absente | 424 | 424 | Bloqué |
| `reviewer` | 7/7 | 10 | 2280 | 2280 | Bloqué |
| `security-auditor` | 7/7 | 10 | 2370 | 2370 | Bloqué |
| `simplicity-reviewer` | 7/7 | 10 | 1385 | 1385 | Bloqué |
| `test-runner` | 7/7 | 9 | 1626 | 1626 | Bloqué |
| `test-writer` | 7/7 | 8 | 2173 | 2173 | Bloqué |
| `ui-critic` | 7/7 | 9 | 1909 | 1909 | Bloqué |
| `ui-juge` | 7/7 | 9 | 926 | 917 | Bloqué |
| `ux-reviewer` | 7/7 | 10 | 1428 | 1428 | Bloqué |
| `verifier` | 7/7 | 9 | 2429 | 2429 | Bloqué |
Deux fichiers ne comportent aucune consigne de français explicite dans leur corps. L’agent de recherche fournit une synthèse interne et l’agent de rédaction écrit dans la voix du projet. Cette situation préexistait au pilote. Avant une extension, les tester seuls puis en délégation lorsque la demande et les sources sont en anglais. Vérifier la langue des phrases visibles et des textes publiés tout en préservant les citations, noms, champs machine et formats imposés. Pour le juge UI, faire noter les mêmes captures à l’aveugle avec la même grille et contrôler la stabilité de la note et la justification en français.

## 5. Évaluations bloquées et condition de reprise

Le lanceur officiel en mode direct et CI a tenté les cas ci-dessous sur A sous WSL. L’organisation a désactivé l’accès Claude Code via l’abonnement. Chaque trace se termine avant tout jeton d’entrée du modèle. La consommation nulle de ces refus est exclue du calcul. Le score technique nul du lanceur ne mesure aucune performance linguistique.

- `nouveau-documents-depart` · accès refusé avant génération
- `plan-composants` · accès refusé avant génération
- `plan-controle` · accès refusé avant génération
- `plan-ecart` · accès refusé avant génération
- `ui-critique-juges` · accès refusé avant génération

Dès que Claude Code dispose d’un accès autorisé sous Ubuntu, relancer les cas ci-dessus avec le script d’évaluation du dépôt dans la référence A et la copie G. Continuer avec l’ensemble des cas, avec et sans pack, puis comparer les scores et les sorties visibles par cas, les critères critiques, le français, les confirmations, les tours de correction, les entrées, les sorties et le cache. Tester séparément chaque agent dans sa situation réelle. Bloquer le déploiement à la première baisse de qualité ou à tout essai manquant. Les cinq refus empêchent de conclure à l’absence de régression conversationnelle.

## 6. Méthode de comptage et pièces jointes

Les compteurs tiktoken o200k_base et cl100k_base mesurent localement les chaînes UTF-8 normalisées en LF. Ils servent à vérifier si le classement change avec le découpage en jetons. Les totaux du modèle Claude nécessitent l’accès aux évaluations. Les valeurs globales sont des scénarios reproductibles de contenu injecté. Elles excluent l’historique, les réponses, les en-têtes système de l’hôte, le cache, les projets particuliers et les relances réseau.

La mesure utilise les contextes obtenus par le chargeur du dépôt pour chacune des 35 commandes dans chaque version, soit 245 sorties complètes. Pour le plan et l’entretien, elle reconstruit les parties en vérifiant leur égalité avec la sortie intégrale. Le calcul retire les directives d’injection remplacées du texte Markdown, puis additionne les jetons du texte et de ses sorties. Il inclut les métadonnées du fichier. Le scénario « plan » ajoute les lectures de structure et de cas limites. Avec écran, la variante différée paie la commande supplémentaire et le guide une fois. Les agents sont comptés séparément à partir de leur définition complète. Pour le corpus, chaque Markdown des 129 commandes et références et des 16 agents est compté une fois.

Les six correctifs ont passé `git apply --check` sur la révision française. L’archive contient les différences, les deux décomptes, les résultats de chaque test et des agents, les empreintes et les scripts de contrôle. Les fichiers de résultat du dépôt restent dans les notes locales. Pour reproduire un essai, appliquer uniquement le correctif voulu dans une copie saine de la révision indiquée et exécuter les commandes du rapport initial. Conserver les tests d’origine sans modification.

**Critère final.** G reste un candidat d’expérience. Un déploiement requiert le contrôle des réponses françaises sur le modèle effectif, l’équivalence des sorties et un bilan global fondé sur les usages réels.
