# Splitting rules (`/pulse:plan`, `/pulse:refine`)

1. **Vertical slices**: Deliver something the user can see and test in under 2 minutes per task (« Créer une tâche et la voir dans la liste »). Avoid isolated technical layers.
2. **Small**: Limit each task to 3 files and 3 acceptance criteria. Split it if either limit is exceeded.
3. **Order**: Put all tasks in the plan’s single `## Tâches` section.
   - First task = if the skeleton is still to be set up (« Mise en place » in `docs/technical.md` says « À réaliser avec la première tâche du premier plan », or the files it announces are absent): its setup, following the steps of « Mise en place »; then, in every case, the **visible skeleton** (the main screen displays with its structure, even empty), testable with the « lancer en local » command of « Commandes du projet ».
   - Then order US slices from the happy path to errors, edge cases and access rules.
   - Include each public screen’s metadata (title, description, canonical address from the design’s « Référencement ») and sitemap entry in its task.
   - Last, **only** in the plan of the **last « Indispensable » US of the user journey** (`docs/user-stories.md`): if « Être trouvé » in `docs/prd.md` says yes, a **« Fondations du référencement »** task (`/pulse:seo bases`; `seo` recipe of a stack pack), then the **« Mettre en ligne la première version »** · — task (it depends on every task of the « Indispensable » US). For the other plans, go-live happens with `/pulse:deploy` once the plan is finished.
4. **Data**: Create storage and access controls per « Données et contrôle d'accès » in `docs/technical.md` in the first slice that needs them (« Créer une demande et la voir dans ma liste, enregistrée »).
5. **Manual actions**: Mark every user action required by the stack (apply a schema in the provider console, create a service account, enter a host environment variable, save a secret key locally) with `- Action manuelle : …`. The guide highlights it; step-by-step instructions come at task time.
6. **Content**: `- [ ] **Tn – Titre** · US-XXX`, user goal, prerequisite task in this or another US plan, files to create or modify from the design’s « Fichiers » (use the component’s level folder) and manual acceptance checks by US ID and criterion number. Under `- Tests : …` list the automated spec scenarios by title or criterion tag, with the level of their tag in the spec. Write « aucun » when there is no decision to test, e.g. setup or layout. For a numeric speed target in the spec add `- Performance : <métrique et seuil>` for later verification via `/pulse:perf code`. For a delicate issue in « Points d'attention » add `- Attention : …`.
7. When the design cites a mockup, cite it on the corresponding screen task’s « Vérification » line (« reproduit `docs/design/maquettes/US-XXX-<nom>/retenue/` : zones <lesquelles>, ordinateur et téléphone »).
8. **Around the tasks**: the template's other sections (« Ordre des tâches » only for several tasks) stay outside the list: the guide reads only the `- [ ] **Tn – …**` lines of `## Tâches` and their details.
9. « En parallèle avec »: List US with at least one `[ ]` or `[~]` task in their ongoing plan that can run concurrently, each in its own session and worktree. Require all four conditions.
   - No direct or transitive dependency either way (US index « Dépend de », plans « S'appuie sur », tasks « Dépend de »).
   - Disjoint task files (« Fichiers »), including shared files either would edit (layout, navigation, data schema, configuration).
   - Disjoint data types created or modified (spec « Informations manipulées », plan design « Données »).
   - Neither US sets up the skeleton or includes « Mettre en ligne la première version ».
   Treat uncertainty as dependence. Apply the relationship both ways. Update only « En parallèle avec » in affected plans under the approval for this plan.
10. **With a stack pack**, a task taken from a recipe (title or « Recette : <nom> » line) keeps its recipe's verified split; every other task follows rules 1, 2 and 4. The user can still verify every task.
