# Règles de découpage du plan (`/pulse:plan`, `/pulse:refine`)

Rédiger toutes les réponses et les livrables en français. Vouvoyer la personne.

Apply these rules to every new or changed task.

1. **Découpage vertical** : Deliver something the user can see and test in under 2 minutes per task (« Créer une tâche et la voir dans la liste »). Avoid isolated technical layers.
2. **Petite** : Limit each task to 3 files and 3 acceptance criteria. Split it if either limit is exceeded.
3. **Ordre** : Put all tasks in the plan’s single `## Tâches` section.
   - première tâche = si le squelette reste à poser (« Mise en place » de `docs/technical.md` l'indique « À réaliser avec la première tâche du premier plan », ou les fichiers qu'elle annonce sont absents) : sa mise en place, qui reprend les étapes de « Mise en place » ; puis, dans tous les cas, le **squelette visible** (l'écran principal s'affiche avec sa structure, même vide), testable avec la commande « lancer en local » de « Commandes du projet » ;
   - Then order US slices from the happy path to errors, edge cases and access rules.
   - Include each public screen’s metadata (title, description, canonical address from technical design « Référencement ») and sitemap entry in its task.
   - enfin, **seulement** dans le plan de la **dernière US Indispensable du parcours** (`docs/user-stories.md`) : si « Être trouvé » de `docs/prd.md` répond oui, une tâche **« Fondations du référencement »** (`/pulse:seo bases` ; recette `seo` d'un pack de pile), puis la tâche **« Mettre en ligne la première version »** · — (elle dépend de toutes les tâches des US Indispensables). Pour les autres plans, la mise en ligne se fait avec `/pulse:deploy` une fois le plan terminé.
4. **Données** : Create storage and access controls per « Données et contrôle d'accès » in `docs/technical.md` in the first slice that needs them (« Créer une demande et la voir dans ma liste, enregistrée »).
5. **Actions manuelles** : Mark every user action required by the stack (apply a schema in the provider console, create a service account, enter a host environment variable, save a secret key locally) with `- Action manuelle : …`. The guide highlights it. Give step-by-step instructions at task time per « Les gestes de la personne ».
6. Write the US identifier `- [ ] **Tn – Titre** · US-XXX`, user goal, prerequisite task in this or another US plan, files to create or modify from design « Fichiers » (use the component’s level folder) and manual acceptance checks by US ID and criterion number. Under `- Tests : …` list automated spec scenarios by title or criterion tag, with test level per « Stratégie de tests » (run `pulse-aidd reference tests/strategie.md` if missing from context). Write « aucun » when there is no decision to test, e.g. setup or layout. For a numeric speed target in the spec add `- Performance : <métrique et seuil>` for later verification via `/pulse:perf code`. For a delicate issue in « Points d'attention » add `- Attention : …`.
7. When the design cites a mockup, cite it on the corresponding screen task’s « Vérification » line (« reproduit `docs/design/maquettes/US-XXX-<nom>/retenue/` : zones <lesquelles>, ordinateur et téléphone »).
8. **Autour des tâches** : les sections du modèle (vue d'ensemble avec la priorité et « Envoi : à choisir », ordre des tâches pour plusieurs tâches, avant de commencer, « US terminée quand », points d'attention) restent hors de la liste : le guide lit seulement les lignes `- [ ] **Tn – …**` de `## Tâches` et leurs détails.
9. **En parallèle avec** : List US with at least one `[ ]` or `[~]` task in their ongoing plan that can run concurrently, each in its own session and worktree. Require all four conditions.
   - No direct or transitive dependency either way (registry « Dépend de », plans « S'appuie sur », tasks « Dépend de »).
   - Disjoint task files (« Fichiers »), including shared files either would edit (layout, navigation, data schema, configuration).
   - Disjoint data types created or modified (spec « Informations manipulées », plan design « Données »).
   - Neither US sets up the skeleton or includes « Mettre en ligne la première version ».
   Treat uncertainty as dependence. Apply the relationship both ways. Update only « En parallèle avec » in affected plans under the approval for this plan.
10. **Avec un pack de pile**, une tâche tirée d'une recette (titre ou ligne « Recette : <nom> ») garde le découpage vérifié de sa recette ; toute autre tâche suit les règles 1, 2 et 4 (tranche visible, 3 fichiers au plus, stockage dans la première tranche qui en a besoin). Chaque tâche reste vérifiable par la personne.
