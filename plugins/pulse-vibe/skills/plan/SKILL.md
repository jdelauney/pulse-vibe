---
description: Concevoir comment réaliser la spec d'une user story (pile, données, écrans, sécurité, fichiers), puis la découper en petites tâches ordonnées, chacune testable à l'écran (une spec = un plan, rangé à côté de sa spec), écrit une fois validé avec vous
argument-hint: "<US-XXX [US-YYY…] | chemin de la spec>"
disable-model-invocation: true
allowed-tools: Bash(pulse-aidd contexte plan) Bash(pulse-aidd contexte plan --partie *) Bash(pulse-aidd reference *) Bash(pulse-aidd modele *) Bash(pulse-aidd qualite *) Bash(pulse-aidd tests *) Bash(pulse-aidd scenarios *) Bash(pulse-aidd guide) Bash(pulse-aidd verifier-plan *) Bash(pulse-aidd impact *) Bash(pulse-aidd pile recette *) Bash(pulse-aidd pile reference *) Read Glob Grep Write(aidd_docs/tasks/**) Edit(aidd_docs/tasks/**) Write(docs/lexique.md) Edit(docs/lexique.md) Edit(docs/prd.md) Bash(pulse-aidd travail-fini)
---

# /pulse:plan – Le plan de réalisation

## Objectif

Produire `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md`, à côté de la spec `SPEC-US-XXX-<nom>.md` : la **conception technique** (comment réaliser ce que la spec demande) et la liste ordonnée des tâches qui réalisent cette spec (**une spec = un plan**), qui sert aussi de **tableau de suivi des tâches** (`[ ]` à faire, `[~]` en cours, `[x]` terminé). Expliquer en une phrase : « On avance par petites tâches que vous pouvez tester une par une : l'IA se trompe moins, et vous gardez le contrôle. »

## Règles

Appliquer les « Règles communes Pulse » (chargées en fin de fichier, dans « Références de la commande » ; absentes de la conversation : lancer `pulse-aidd contexte plan` et lire sa sortie en entier, fichier enregistré compris) pendant toute la commande.

### Règles de découpage

Appliquer les « Règles de découpage » (chargées dans « Références de la commande ») à chaque tâche.

## Contexte

US (ou spec) à traiter : `$ARGUMENTS`

Target US or spec: `$ARGUMENTS`

- **La spec** : celle de l'US désignée en argument (règles des tâches), `aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md`. Plusieurs US : un plan par US, traités l'un après l'autre dans l'ordre du parcours. Argument vide ou introuvable : lister les specs, en premier celles qui attendent encore leur plan (dans l'ordre du parcours), et demander laquelle traiter. Spec absente pour cette US, ou encore en brouillon (`Statut : brouillon`, ou des `TBD:` restants) : proposer `/pulse:spec US-XXX` et s'arrêter. Le plan s'appuie sur une spec **verrouillée**, qu'il lit sans la modifier.
- `docs/user-stories.md` (le référentiel : priorité de l'US, parcours) et le fichier de l'US sont nécessaires. Sinon, proposer `/pulse:us`.
- `docs/technical.md` est nécessaire (organisation des fichiers, commandes, mise en place). Sinon, proposer `/pulse:tech`.
- Si `PLAN-SPEC-US-XXX-<nom>.md` existe avec « Statut : à valider » : il attend la validation de la personne ; reprendre à l'étape 3 du déroulé (contrôle, puis présentation).
- Si `PLAN-SPEC-US-XXX-<nom>.md` existe avec des tâches terminées : le conserver, et proposer d'ajouter ou de réordonner les tâches restantes.
- Relire les autres plans (`aidd_docs/tasks/*/PLAN-SPEC-US-*.md`) : ce qui y est déjà prévu ou fait reste dans son plan (y renvoyer).

## Processus

### Conception technique

Rédiger toutes les réponses et les livrables en français. Vouvoyer la personne.

Plan the work in one pass. Locate required project files first. Read related files together when possible, one command at a time. Reuse complete, current references and templates. Reload missing, changed or truncated material. Check the template’s exact labels against the draft before writing. Never skip validation or a required tool call.

Before splitting tasks, fill in « Conception technique » in the plan template. Decide how to implement the spec. Apply common rule 4 to purely technical choices. Follow existing practice or choose the simplest option compatible with « Pile retenue ». Explain in one sentence.

1. **Pile et services** : Refer to « Pile retenue » in `docs/technical.md`. Name each external service this US needs (at most 2 for the first release) and explain its purpose here. Get approval before adding tools outside « Pile retenue ». If the stack falls short, suggest `/pulse:tech`. Integrate payments in test mode. Let the user decide on live mode at deployment.
2. **Écrans** : pour chaque écran de la spec, son adresse, s'il est public ou réservé, et sa **présentation**, reprise de la colonne « Présentation » de la spec, mot pour mot, ici et dans les tâches de cet écran. Pour un écran public, la colonne « Référencement » (adresse lisible, titre, description, indexé ou non) d'après `docs/seo.md` et « Être trouvé » du PRD. Si `docs/design/maquettes/US-XXX-<nom>/retenue/` existe, la citer sur la ligne « Maquette » ; sinon, signaler en fin de commande que les écrans peuvent être maquettés avec `/pulse:ui maquettes US-XXX`. Pour chaque écran, nommer les motifs de `ui/motifs.md` qu'il emploie (tableau de données, panneau latéral, notification…) ; la tâche qui réalise l'écran les reprend.
3. **Données** : For each spec data type, give storage location and fields per « Données et contrôle d'accès » in `docs/technical.md`. State where access checks enforce the spec’s « Qui peut » (server or database, « sans objet » for data kept on one person’s device). If multiple types exist, show their relations in the template’s `erDiagram`.
4. **Où chaque règle est vérifiée** : Enforce every security and integrity rule in the database or on the server. Browser checks may only supplement them.
5. **Sécurité** : List the secrets used per « Secrets et variables d'environnement », server-side form checks yielding the specified result and applicable security checklist items S1 through S13. For every required protection missing from the spec, enter it under « Ajouts proposés par Pulse » with decision « exigé par la sécurité ». Explain it without negotiation.
6. **Fichiers** : renvoyer à « Organisation des fichiers » de `docs/technical.md` et lister les fichiers propres à cette US, chacun marqué « à créer » ou, s'il a été vu dans le projet, « à modifier ». D'abord lancer `pulse-aidd qualite --structure` et l'appliquer : la réalisation suit ces chemins à la lettre. **Composants** : chacun avec son niveau et son chemin (LRS), même si l'organisation du projet n'en dit rien. **Logique** : les classes, leur couche, et un patron de conception seulement si le problème qu'il résout est présent.
7. **Cas limites et états à couvrir** : Run `pulse-aidd reference tests/cas-limites.md`. Check every family against the US. For each plausible case, record user experience, handling task and evidence in the template. Use the spec’s « Situations à prévoir » for each screen’s empty, error and waiting states. Record answers missing from the spec under « Ajouts proposés par Pulse ».
8. **Points d'attention** : Link each real risk (shared data, tricky rule, external service, manual step) and its mitigation to its tasks. Otherwise write « aucun identifié ».
9. **Arbitrages** : Identify potential breakage and safeguards using `pulse-aidd impact <fichiers à modifier>` (`table:<nom>` for a table). For « inconnu », search usages with Grep. Name the rejected alternative and explain why in one sentence.

Implement the spec scenarios and « Qui peut ». List every other visible behavior under « Ajouts proposés par Pulse ».

### Déroulé

1. Remplir la conception technique, puis construire les tâches selon les « Règles de découpage », avec le modèle de plan. Numéroter à la suite des autres plans (règles des tâches).
2. Aim for 1–4 tasks per US, excluding setup and launch. If more, flag this and offer to split the US in two (`/pulse:us`, then a spec and plan for each).
3. **Contrôler.** Write `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md` with « Statut : à valider » in the overview. Run `pulse-aidd verifier-plan US-XXX`. Fix every « à corriger » finding (unassigned criterion or scenario, unknown dependency, misplaced launch…). Recheck. Limit corrections to two rounds. Show unresolved findings in the next step, one line and reason each.
4. **Montrer, puis faire valider.** Présenter la conception technique en 5 lignes au plus (pile et services, stockage et contrôle d'accès, secrets, points de sécurité, fichiers principaux), puis la liste résumée des tâches (titres), avec la ligne « En parallèle avec » et, si d'autres plans sont mis à jour en conséquence, lesquels. **Ajouts proposés par Pulse** : un élément absent de la spec et de « Pile retenue » (bibliothèque, écran, règle, réglage), ou exigé par la checklist sécurité, se présente aussi, et se valide avec le plan. Avant la question, écrire `aidd_docs/tasks/in-progress.md` (règle commune 16 : le plan attend sa validation) ; l'effacer avec `pulse-aidd travail-fini` une fois le plan validé. Demander (AskUserQuestion) : « Valider le plan (Recommandé) » / « Je veux changer quelque chose ». Si la personne veut des changements : les appliquer au plan en respectant les « Règles de découpage », relancer le contrôle (étape 3), montrer ce qui change, puis redemander. Un changement de périmètre (une fonctionnalité en plus) se note « En attente » dans `docs/prd.md` ; il se traitera avec `/pulse:refine` une fois le plan écrit.
5. Plan validé. Passer sa ligne « Statut » à « validé le AAAA-MM-JJ » (section « Ajouts proposés par Pulse » seulement s'il y en a), ajouter la ligne « plan validé » à son journal (règles de réalisation), et mettre à jour les lignes « En parallèle avec » des autres plans concernés.
6. Lancer `pulse-aidd guide` : il produit le guide de réalisation `docs/guide/` (les commandes à copier, tâche par tâche). Le présenter en une phrase : « Votre carnet de route est dans `docs/guide/index.md` ; il se met à jour tout seul. »

Terminer avec le bloc de fin de commande. Prochaine étape recommandée : `/pulse:spirc US-XXX`, qui enchaîne réalisation, relecture et commit tâche par tâche ; ou, pour réaliser seulement la première tâche, `/pulse:implement US-XXX <première tâche>`.

## Exemples

- `/pulse:plan US-003` : la conception et 3 tâches présentées en quelques lignes ; après votre accord, le plan est écrit à côté de la spec.
- `/pulse:plan` sans argument : la liste des specs qui attendent leur plan, et la question « laquelle traiter ? ».
- `/pulse:plan US-005` alors que sa spec est encore en brouillon : la commande vous propose de la terminer d'abord avec `/pulse:spec US-005`.

## Références de la commande

!`pulse-aidd contexte plan --partie 1`

!`pulse-aidd contexte plan --partie 2`

!`pulse-aidd contexte plan --partie 3`

Ce contexte contient aussi « Règles de découpage du plan », « Checklist sécurité », « Stratégie de tests », « Motifs d'écrans » et « Modèle : aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md ». Si ce contexte est absent, lancer `pulse-aidd contexte plan` et lire sa sortie en entier, fichier enregistré compris.
