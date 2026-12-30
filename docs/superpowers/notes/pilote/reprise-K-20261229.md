# Reprise de K dans Claude Code

**Décision : suspendre la généralisation.** Le périmètre de référence comprend 129 fichiers. L’objectif est de réduire de 30 % le volume global consommé, cache inclus, avec moins d’appels d’outils, des réponses en français et aucun recul de qualité. La version de départ est le commit `99acf1c4`. Le code présent contient déjà les changements du pilote. Ne réappliquer aucun correctif historique.

## Point de reprise

1. Lire [les résultats par scénario](pilote/43-K.csv), [les comparaisons avec la version française](pilote/comparaison-K.csv) et [les motifs de notation](pilote/qualite-K.csv). Conserver les essais initiaux et les rejoués séparément.
2. Reproduire en priorité `spec-zone-ombre`. Le témoin rédige la spec et passe les deux contrôles. K suspend la rédaction pour une décision de périmètre. Examiner le prompt, la règle de question et la trace avant d’attribuer la différence à la traduction. La commande spec elle-même reste en français. Conserver le droit de décision et les contrôles.
3. Examiner les corrections successives de `plan-composants` avant d’étendre la traduction. Comparer la rédaction initiale, les diagnostics de vérification et les modifications du plan. Préparer tous les champs du modèle et corriger ensemble les constats indépendants, puis relancer le contrôle complet. Conserver chaque validation requise.
4. Mesurer la réutilisation des références UI déjà lues dans le même contexte. Ne relire qu’après perte de contexte ou changement de fichier. Un sous-agent qui n’a pas reçu la référence doit toujours pouvoir la lire. Rejouer en premier l’identité et les maquettes avant de changer une autre famille.
5. Conserver les réponses, questions, choix, bilans et livrables en français, avec vouvoiement. Rédiger en anglais les instructions internes en utilisant des verbes d’action et l’impératif pour la génération. Éviter les personnes fictives. Garder chaque obligation, condition, exemple, chemin, libellé, autorisation, garde-fou et cas d’arrêt. Vérifier les 16 agents individuellement.

## Résultats Claude

**34 scénarios sur 43 passent tous les critères examinés.** Les 43 processus sont terminés avec un code de sortie nul. Au total, 38 sur 43 passent les contrôles automatiques, avec 179 critères réussis sur 188. Claude a validé 21 des 27 critères qualitatifs. Neuf scénarios restent en échec sur au moins une grille. [Résultats par scénario](pilote/43-K.csv) · [215 critères et justifications](pilote/qualite-K.csv).

Le contrôle de langue retrouve du français dans les 43 réponses finales. Le [relevé lexical et les empreintes](pilote/francais-K.csv) sert à détecter les anomalies. Il ne garantit pas à lui seul que chaque phrase est française. Les jugements vérifient aussi la langue des cas qualitatifs. Les instructions internes sont partiellement traduites. Les libellés et les messages destinés à la personne restent en français.

| Périmètre | Entrée hors cache | Sortie | Cache lu | Cache écrit | Total jetons | Appels |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Témoin français, 12 cas | 344 | 132 665 | 8 085 669 | 829 734 | 9 048 412 | 266 |
| K, mêmes 12 cas | 348 | 132 635 | 8 477 327 | 815 369 | 9 425 679 | 272 |
| K, 43 cas | 135 232 | 963 633 | 53 723 147 | 4 852 665 | 59 674 677 | 1 837 |

**Sur les 12 comparaisons, K consomme 377 267 jetons de plus (+4,17 %) et fait six appels de plus (+2,26 %).** La hausse vient surtout du cache lu (+391 658). Sur la seule tâche `plan-composants`, le total monte de 657 332 à 1 411 645, avec 28 appels au lieu de 20. Les trois cas de planification augmentent. [Détails appariés](pilote/comparaison-K.csv).

Le témoin couvre 12 scénarios sélectionnés pour le diagnostic, avec une exécution par version. Les 31 autres n’ont pas de témoin contemporain. Il est impossible de déduire un gain global à partir de ce sous-ensemble. Chaque cas est exécuté séparément avec Claude Code en mode direct, un essai, quatre travailleurs sur K et deux sur les témoins, sans isolation du cache entre invocations démontrée. Les sous-agents sont comptés par le mesureur du dépôt. Somme des jetons entrants hors cache, sortants, lus et écrits en cache, sans pondération par le prix. Les appels comptent les utilisations d’outils de la trace. Le cas `realisation-boucle` représente à lui seul 11 509 579 jetons et 356 appels. Il justifie de mesurer le panier complet.

[Empreintes des modifications au lancement](pilote/capture-K.json) · [Détail des jugements supplémentaires conservés](pilote/juges-K.csv) · [Rejeu du correctif UI](pilote/rejeu-UI-K.csv).

Le mode direct laisse les critères LLM sans note. Une seconde passe Claude sans outil évalue séparément les réponses, les actions disponibles et les livrables synthétiques d’après les grilles du dépôt. La note du juge est complémentaire. Les preuves tronquées, l’absence d’une pièce ou une exécution variable peuvent affecter un jugement. Les coûts du juge et des témoins restent hors des 43 mesures. Le code de sortie CI est insuffisant pour valider un scénario. Lire chaque critère, y compris ceux dont l’échec laisse le processus sortir avec 0.

### Écarts à traiter

- Les deux cas de ménage, la vue d’ensemble de base et la fiche de sécurisation d’un projet ancien échouent aussi sur la base française. Vérifier respectivement l’enregistrement, le nettoyage de fin d’US, les relevés du code et la génération de la fiche. Sur le cas de ménage, Claude signale des fichiers personnels dans le projet synthétique. Vérifier l’isolation du projet et du dossier personnel avant de conclure.
- Dans le sens inverse, `plan-ecart` réussit avec K et échoue sur le témoin. Son coût plus élevé inclut du travail que le témoin a omis. Lire le détail par cas avant d’interpréter le total.
- Le rapport en coulisses, la compréhension des documents de départ, la concision de la visite et la justification de la note visuelle demandent un contrôle qualitatif. Les motifs exacts sont dans [la grille](pilote/qualite-K.csv). La comparaison des réponses de départ et de visite a également relevé ces défauts en français. Un passage unique par version ne suffit pas à attribuer une cause.
- Les 43 essais portent sur la capture prise au lancement. Les tests locaux portent sur la version corrigée. Depuis la capture, le commentaire d’aide de la commande de référence a changé, les décisions obligatoires du chemin technique ont été rétablies dans le skill et le dernier exemple d’entretien a retrouvé « ✔ Décidé : … ». Aucun cas des 43 ne cible directement `/pulse:tech`. Tester aussi un projet existant et un neuf avec et sans pack. Un rejeu isolé de l’identité corrigée a réussi les contrôles automatiques et le jugement des idées. Il a consommé 1 555 308 jetons et 66 appels. L’essai initial en a consommé 1 195 947 et 47 appels, contre 1 026 541 et 35 sur le témoin. Garder ce rejeu hors du total.

## Modifications dans plugins/pulse-vibe

| Fichier et lignes du pilote | Changement et contrôle suivant |
| --- | --- |
| `skills/brainstorm/SKILL.md` vers 28 | Consignes anglaises ciblées. Conserver les questions et le dialogue en français. |
| `skills/plan/SKILL.md` 41–62 et `skills/plan/references/decoupage.md` dès 1 | Planification en anglais et référence dédiée au découpage. Contrôler les lectures, les réécritures et les critères d’acceptation. |
| `skills/tech/SKILL.md` 63–81 et `skills/tech/references/choix-techniques.md` dès 5 | Réserver les explications des étapes 2 à 4 au projet neuf dans la référence déjà requise. Laisser le choix et les autorisations accessibles. La commande perd 175 jetons et la référence en prend 333. |
| `skills/ui/SKILL.md` 70–71, 113 et `skills/ui/references/entretien.md` dès 1 | Charger l’entretien à l’étape identité. Les trois références initiales ont bien été groupées, puis les agents ont relu certaines règles. Comparer les lectures au sein de chaque agent. |
| `bin/pulse-aidd` 17 et 414–435, `tests/references-groupees.test.js` | Valider tous les noms avant le premier affichage. Conserver l’ordre et la sortie simple. Couvrir les chemins refusés et les fichiers absents. |
| `agents/ui-juge.md` dès 9 | Garder les consignes internes en anglais et le verdict en français. [Empreintes des 16 agents](pilote/agents-K-final.csv) identiques à G. Les réponses indépendantes antérieures sont celles de [Codex](pilote/langue-16.csv). La campagne Claude exerce les agents selon ses scénarios. |

## Budget et priorités

Le [recomptage o200k_base](pilote/corpus-K-final.csv) compare les 129 fichiers de départ aux mêmes chemins et à l’entretien ajouté. Le total passe de 240 141 à 239 888 jetons, soit 253 économisés (0,105 %). L’agent figure séparément, hors du corpus. La cible théorique statique est 168 098 jetons au maximum. Il reste 71 790 jetons à retirer sur cet indicateur. Le tokenizer sert de repère pour les fichiers. Pour Claude, utiliser les compteurs de la conversation.

1. Réserver les références de structure à la rédaction du plan. Conserver les contrôles des chemins et des fichiers réellement écrits à l’exécution. Examiner les appels des commandes plan et refine dans [l’inventaire](pilote/corpus-o200k_base.csv).
2. Examiner `references/regles-communes.md` lignes 5, 30, 42, 65 et 90. Garder la langue, la sécurité et les décisions dans le contexte initial. Mesurer les sections sur les emplacements, la fin de commande et le cycle uniquement aux étapes qui les utilisent. Le fichier de 3 542 jetons apparaît dans 35 contextes. Son poids multiplié par 35 décrit un panier statique, pas une économie garantie.
3. Prioriser les références déjà chargées et les lectures redondantes. Regrouper les documents nécessaires au même instant. Mesurer le coût complet des appels supplémentaires et du cache réutilisé par les sous-agents. Éviter un découpage qui transforme une lecture en plusieurs appels.
4. Utiliser [la projection initiale](projection-129.md), [la comparaison des variantes](resultats-pilote.md), [le découpage cible](pilote/decoupage-cible.csv) et [l’audit par fichier](rapport-optimisation-pulse.md) comme historique. Le gain projeté de G (environ 5,5 %) est une hypothèse. Le scénario Codex de G a produit 33 appels contre 25. Conserver ce seuil comme signal de régression.

## Relancer depuis la racine

Sous Linux ou WSL, dans une copie isolée avec les dépendances d’évaluation du dépôt et la session Claude Code authentifiée, lancer un seul cas à la fois pour le diagnostic. Les évaluations exécutent des outils dans des projets temporaires et consomment l’abonnement. Ne lancer la suite entière qu’après les contrôles ciblés.

~~~sh
node --test plugins/pulse-vibe/tests/references-groupees.test.js plugins/pulse-vibe/tests/evals-codex.test.js
node --test --test-concurrency=10 plugins/*/tests/*.test.js cli/tests/*.test.js
node outils/verifier-paquet.js
RUNS=1 node outils/evals/lancer.js --direct --case spec-zone-ombre --ci
RUNS=1 node outils/evals/lancer.js --direct --case plan-composants --ci
RUNS=1 node outils/evals/lancer.js --direct --case ui-identite-sans-reference --ci
RUNS=1 node outils/evals/lancer.js --direct --ci
~~~

Exécuter les mêmes cas dans une copie du commit de départ, avec les mêmes modèles, versions, environnement et paramètres. Mesurer avec `node outils/evals/mesurer.js <dossier-de-resultats>`. Garder les traces hors Git et contrôler la réponse, le document final, les règles critiques et les motifs de chaque échec. Comparer les sommes sur les mêmes scénarios. Répéter les écarts douteux. Pour conclure sur 30 %, exiger un témoin complet sur les 43 cas, un total K au plus égal à 70 % du témoin et moins d’appels, sans dégradation de qualité.

Depuis Claude Code, le terminal peut également lancer Codex avec la session ChatGPT locale. Vérifier `codex login status` puis lancer `node outils/evals/lancer.js --codex --case plan-controle --ci`. Ajouter `--precharger` pour mesurer séparément le préchargement. Garder les mesures et les juges des deux moteurs séparés.

Les tests Linux ont donné 2 739 réussites et 9 tests ignorés sur 2 748. Les neuf contrôles spécifiques ont été couverts sous Windows, où les 15 tests ciblés passent. Le paquet, l’installation, les hooks, les relais et la désinstallation ont passé la vérification locale. Les échecs de qualité empêchent la généralisation même avec une suite locale verte.
