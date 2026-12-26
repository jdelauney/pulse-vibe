# /pulse:spirc – Test groupé et fin du plan

Lu quand toutes les tâches de la portée sont passées : en mode autonome, « Test groupé » puis « Fin » ; sinon « Fin ». Les renvois « § » et « étape » désignent le Processus de `/pulse:spirc`.

## Test groupé (mode autonome)

À faire après les réponses aux questions en attente et avant la tâche « Mettre en ligne… ». Les tâches restées en pause sont hors du test.

En rythme rapide, d'abord écrire `aidd_docs/tasks/in-progress.md` (« Pour reprendre : `/pulse:spirc <US-XXX>` »), puis lancer `pulse-aidd reference spirc/examen-us.md` et l'appliquer : toute la suite de tests, relecture, vérification de toute l'US et audit de sécurité de fin en parallèle, corrections ; à une reprise, `pulse-aidd revue <US-XXX>` dit où reprendre. Les étapes ci-dessous lisent alors le rapport de l'US au lieu de ceux des tâches.

**En rythme complet** : d'abord l'audit de sécurité de fin (§ « Audit de sécurité de fin » de `/pulse:spirc`), puis « Tester de bout en bout » (référence « Tests automatiques », § 2 ter), si le projet a ces tests ; un échec est un constat Critique, corrigé comme à l'étape 5.

1. **Les choix faits par Pulse** d'abord (section du plan), s'il y en a : chacun en une ligne, avec une question (AskUserQuestion, 4 par ronde) « Garder ce choix (Recommandé) » / « Changer ce choix ». Un choix changé : noter la nouvelle décision sur sa ligne, puis corriger la tâche comme à l'étape 5. Dans la même ronde : lancer `pulse-aidd menage` et poser la question « Fichiers restés sans raison » de l'étape **commit**.
2. Présenter, tâche par tâche, le **rapport de réalisation** (règles communes § 4) et, en langage simple, les constats corrigés et ceux écartés.
3. Écrire **une fiche de test complète de l'US**, `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<nom>.md`, qui enchaîne les étapes de toutes les tâches dans l'ordre du plan (« 3 bis » de la référence « Examiner une tâche »), lancer l'application en arrière-plan, puis `pulse-aidd realisation etape <US-XXX> test-groupe` et donner le lien vers la fiche, sa durée et sa première étape.
4. Demander (AskUserQuestion) : « Les tests sont-ils concluants ? » → « Oui, tout fonctionne » / « Non, sur certaines tâches » (puis lesquelles et ce qui ne va pas).
5. Pour chaque tâche en échec : constat Critique, corrigé comme à l'étape 3 de [R] (implementer, relecture de contrôle), puis commit `fix(<Tâche>): …` ; refaire tester seulement ces tâches. Deux cycles au plus.
6. Mettre à jour « Test par la personne » de chaque rapport et ajouter une ligne au journal du plan (« test groupé concluant » ou « test groupé : <problème> corrigé »), enregistrées avec un commit `docs: résultat du test groupé de US-XXX`.
7. Envoyer le travail selon la ligne « Envoi » du plan (§ 2 de la référence « L'envoi du travail »).
8. Proposer en **une seule question** les ajouts à la mémoire repérés pendant les tâches (lignes exactes et destinations ; règles : `pulse-aidd reference memoire.md`).

## Fin

Rythme complet hors autonome, US faite : l'audit de sécurité de fin (§ « Audit de sécurité de fin » de `/pulse:spirc`), puis « Tester de bout en bout » (§ 2 ter des tests) ; échec = constat Critique. Les tests de la fiche du cambrioleur se présentent ensuite, comme un test par la personne.

Présenter le récapitulatif calculé : la sortie de `pulse-aidd bilan <US-XXX>` telle quelle (tâches, preuve de chaque critère, constats encore ouverts, fiche de test et sa première étape), puis une phrase sur ce qu'elle montre (une pièce « absent », un critère ⚠️ ou ❓, un constat ouvert).

Lancer `pulse-aidd bilan --repetes` : chaque famille de constats revenue deux fois ou plus devient une ligne proposée à la mémoire (« Pièges et leçons » ou « Conventions propres au projet »), montrée avant écriture (`pulse-aidd reference memoire.md`).

Ajouter, s'il y en a : `/pulse:perf code <fichiers>` pour chaque tâche qui porte une ligne « Performance », les ajouts à la mémoire, les idées notées « En attente » dans le PRD, les tâches restées `[~]` et pourquoi, les questions encore ouvertes, le travail encore mis de côté (`pulse-aidd attente liste`).

**L'image du README** : US terminée qui a changé un écran, `README.md` sans image, et première fois dans ce plan : proposer d'en ajouter une selon `pulse-aidd reference readme-images.md`, pendant que l'application est encore ouverte ; si la personne accepte, l'enregistrer (`docs: image de l'application`).

**Le ménage**, dans le dossier de travail : `pulse-aidd realisation fin` (retire le marqueur), puis `pulse-aidd menage --appliquer`. Il efface les seuls fichiers de travail de Pulse (captures comprises, une fois l'US envoyée) ; le dire en une ligne avec les chiffres de `efface` (« J'ai retiré 12 fichiers de travail de Pulse (4 Mo). Votre application n'a pas changé. ») ; à 0, n'en rien dire.

**Dans un worktree** : lancer `pulse-aidd reference worktree-dossier.md` et appliquer « 3. Terminer : rassembler le travail » (fusion, demande de fusion ou worktree gardé).

Puis le bloc de fin de commande. Prochaine étape : `/pulse:deploy` si la première version (toutes les US Indispensables) est terminée et pas encore en ligne (pousser et déployer seulement avec l'accord de la personne), sinon `/pulse:spirc <US-XXX>` pour continuer, ou `/pulse:spirc <US-XXX suivante du parcours>` si ce plan est terminé (elle passera par la spec et le plan), ou `/pulse:security` pour un audit complet de tout le projet. Plan terminé : la prochaine étape s'écrit en deux lignes à taper, `/clear` puis la commande (« Pulse reprend où vous en étiez, et une conversation neuve consomme bien moins qu'une longue »).
