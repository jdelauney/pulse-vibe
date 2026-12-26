---
description: Lancer les tests automatiques du projet et expliquer chaque échec (lancer), ou écrire les tests d'un code existant à partir des scénarios de la spec (ecrire), par des assistants spécialisés
argument-hint: "[lancer | ecrire <US-XXX | Tn | chemin>]"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd impact *) Bash(pulse-aidd contexte test) Bash(pulse-aidd etape fix --sans-communes) Bash(pulse-aidd agent test-runner) Bash(pulse-aidd agent test-writer) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Bash(pulse-aidd verifier) Bash(pulse-aidd preuve *) Bash(pulse-aidd pile contexte *) Read Glob Grep Bash(git status *) Bash(git diff *) Edit(aidd_docs/tasks/**) Bash(pulse-aidd secrets preparer *) Bash(pulse-aidd secrets verifier *) Bash(pulse-aidd contexte fix) Bash(pulse-aidd agent fixer) Bash(pulse-aidd tests-figes *) Bash(pulse-aidd sonder *)
---

# /pulse:test – Les tests automatiques

## Objectif

- **`lancer`** (ou sans argument) : lancer toute la suite de tests, expliquer chaque échec en langage simple et proposer qui le corrige.
- **`ecrire <cible>`** (`écrire` accepté) : écrire les tests d'un code qui existe déjà sans tests, à partir des scénarios de la spec et des critères d'acceptation. Cible : une US (`US-003`, toutes ses tâches `[x]`), une tâche (`T3`), ou un fichier ou dossier du code.

Phrase à dire : « Les tests sont de petits programmes qui vérifient automatiquement que l'outil fait ce que la spec demande. Un assistant les lance ou les écrit ; un autre, qui n'a pas écrit le code, juge les résultats. »

Pour écrire des tests **avant** le code d'une nouvelle tâche : `/pulse:implement -t` ou `/pulse:spirc -t`.

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte test` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

## Contexte

Arguments reçus : `$ARGUMENTS`

### Prérequis

- `docs/technical.md` existe. Sinon, proposer `/pulse:tech` et s'arrêter.
- « Tester » de « Commandes du projet » existe. Quand elle vaut « aucune » : lancer `pulse-aidd reference tests-automatiques.md` et appliquer son § 3 « Si l'outil de test manque » (proposer d'installer un outil de test) ; sans accord, s'arrêter.
- Noter les fichiers déjà modifiés (`git status --short`) : à la fin, montrer seulement ce que cette commande a changé.

## Rôle

La conversation principale orchestre : elle retrouve le contrat, présente les résultats en langage simple et décide avec la personne de la suite. Les agents :
- `pulse:test-runner` lance les tests et classe chaque échec (code, test, environnement, instable) ;
- `pulse:test-writer` écrit les tests d'un code existant (mode « code existant ») ou corrige les tests en cause (mode « corriger »).

## Processus

### Lancer

1. Déléguer à **`pulse:test-runner`**, phase « suite complète » : la commande « tester » (et celle de couverture si elle existe), les plans en cours (`aidd_docs/tasks/*/PLAN-SPEC-US-*.md`) pour relier un échec à une tâche.
2. Présenter :

   ```
   🧪 Tests : <n réussis> réussis · <n en échec> en échec · <n instables> instables
   ```

   puis chaque échec en une ligne simple : ce qui ne marche pas, la cause (code, test, environnement, instable), la tâche concernée si on la trouve.
3. S'il y a des échecs, demander (AskUserQuestion) : « Corriger maintenant (Recommandé) » / « Seulement noter les échecs ».
   - Échec **dû au code** : un par un, en appliquant l'étape **fix** (`pulse-aidd etape fix --sans-communes`, étapes 1 à 4 : cause d'abord, correction minimale, preuve), avec le test et le message d'échec.
   - Échec **dû au test** ou test **instable** : `pulse:test-writer`, mode « corriger », avec la liste du test-runner ; puis relancer le test-runner sur ces tests. Deux cycles au plus.
   - Échec **dû à l'environnement** : guider la personne pas à pas.
4. Les constats de qualité des tests suivent « Les constats de relecture » (règles de relecture).

### Écrire

1. **Retrouver le contrat** : pour une US ou une tâche, sa spec (section « Scénarios »), le fichier de l'US (critères d'acceptation) et le plan (lignes `Fichiers` et `Tests`). Pour un fichier ou un dossier : la tâche dont la ligne `Fichiers` le cite, sinon demander quel comportement il doit avoir. Seulement pour une spec sans scénarios (spec plus ancienne) : lancer `pulse-aidd tests gherkin`, rédiger selon cette méthode les scénarios manquants, les montrer, les faire valider, puis les ajouter à la spec, même verrouillée : ils décrivent le code existant sans changer le besoin.
2. Déléguer à **`pulse:test-writer`**, mode « code existant » : le contrat (scénarios, critères, lignes `Tests`), les fichiers de code concernés, les mots du glossaire utiles. L'agent lit lui-même `docs/technical.md`. Plusieurs tâches indépendantes : un test-writer par tâche, en parallèle (plusieurs appels Agent dans le même message).
3. Déléguer à **`pulse:test-runner`**, phase « suite complète », avec la liste des nouveaux tests (la suite les comprend).
4. Présenter :
   - les tests écrits, groupés par règle, en une ligne chacun ;
   - les **défauts probables du code** (un test fidèle au scénario qui échoue) : chacun expliqué simplement, avec la proposition `/pulse:fix` ; un tel test reste dans la suite ;
   - les tests à corriger : test-writer en mode « corriger », deux cycles au plus ;
   - les scénarios à préciser : une précision sans changement de besoin s'écrit dans la spec, avec l'accord de la personne ; un changement de ce que l'outil doit faire devient une nouvelle US (`/pulse:spec`).
5. Ajouter une ligne au journal du plan concerné (date, tâche, commit à venir, « tests ajoutés : <n> ; défauts trouvés : <n> »).

### Fin

```
🧪 Tests : <n écrits> écrits · <n réussis> réussis · <n en échec> en échec (dont <n> défauts du code)
Fichiers : <liste>   (git diff --stat)
```

Terminer avec le bloc de fin de commande. Prochaine étape : `/pulse:fix "<échec>"` s'il reste un défaut du code ; sinon `/pulse:commit` (message `test(<Tâche>): …` ou `test: …`).

## Exemples

- `/pulse:test` : tous les tests sont lancés ; vous voyez combien réussissent, et chaque échec expliqué en une ligne avec la proposition de le corriger.
- `/pulse:test ecrire US-003` : des tests écrits à partir des scénarios de la spec, lancés aussitôt ; un défaut du code trouvé vous est expliqué simplement.

## Références de la commande

!`pulse-aidd contexte test`

Ce contexte contient aussi « Modèle : docs/lexique.md » et, avec un pack de pile, ses consignes de test. « Tests automatiques » et la méthode Gherkin se lancent à l'étape qui les cite. Si ce contexte est absent, lancer `pulse-aidd contexte test` et lire sa sortie en entier, fichier enregistré compris.
