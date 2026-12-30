# {{NOM_DU_PROJET}}

> First message of a new conversation: start with « Bonjour, Pulse est prêt. Nous sommes le {date_du_jour}, {fuseau horaire écrit en mots, par exemple « heure de Paris »}. »

## Résumé du projet

{{Description en une phrase, complétée après /pulse:brainstorm.}}

Ce projet suit la **méthode Pulse** (plugin `pulse`) : l'idée, le besoin et les user stories d'abord, puis la réalisation par petites tâches testées une à une.

### Adresses

- Dépôt distant : {{à compléter}}
- Site en ligne : {{à compléter}}

## Stack technique

`/pulse:tech` updates this block. Details (« Pile retenue », secrets, hosting): [docs/technical.md](docs/technical.md).

<!-- pulse_pile:debut -->
Pile non choisie : lancer `/pulse:tech`. Wait for this choice before installing or coding anything.
<!-- pulse_pile:fin -->

- For the syntax or APIs of the retained technology, always consult its official documentation.

## Architecture

**Read the documents that concern the task before coding**:

| Document | Content |
|---|---|
| [docs/brief.md](docs/brief.md) | The idea, in simple words |
| [docs/prd.md](docs/prd.md) | The need and the scope of the first version |
| [docs/technical.md](docs/technical.md) | The retained stack, file organization, project commands, secrets, hosting |
| [docs/user-stories.md](docs/user-stories.md) | The user stories index, by group, and the user journey |
| `aidd_docs/tasks/<epic>/US-XXX-<nom>.md` | A user story: the expected behavior and its acceptance criteria |
| `aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md` | The spec of this US (one US = one spec): what the user gets (screens, information, rules, scenarios), locked once validated |
| `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md` | The plan of this spec (one spec = one plan): the tasks and their status (to do, in progress, done) |

### Mémoire du projet

The files below load at every session. This block is filled automatically from `aidd_docs/memory/`: change it through the memory (`/pulse:memory`).

<!-- pulse_memoire:debut -->
<!-- pulse_memoire:fin -->

- `aidd_docs/memory/`: lasting memory (project, technical, glossary); read `internal/decisions/` and `external/` when the task requires it.
- `aidd_docs/tasks/<epic>/`: user stories, specs, plans and review reports; `aidd_docs/tasks/in-progress.md`: the decision awaiting the user (not saved in Git).
- Use the glossary's words, in conversation and in code.
- When an important decision is made or a pitfall discovered, suggest adding it to the memory (`/pulse:memory retenir`).

## Commandes

- **Project commands** (run locally, test, automatic checks): « Commandes du projet » section of [docs/technical.md](docs/technical.md). The automatic checks pass before you hand back.
- **Commandes Pulse** :

| Commande | Rôle |
|---|---|
| `/pulse:init` | Préparer le projet, puis remettre ses contrôles à jour avec Pulse |
| `/pulse:spirc US-XXX` | Réaliser une user story tâche par tâche : réalisation, relecture, commit |
| `/pulse:spirc version` | Toute la première version : specs et plans préparés avec vous, puis réalisés à la suite |
| `/pulse:commit` | Enregistrer le travail |
| `/pulse:deploy` | Mettre le site en ligne |

Le carnet de route, tâche par tâche : [docs/guide/index.md](docs/guide/index.md) (créé avec le premier plan).

- Propose the command that answers the request, rather than handling it yourself: a problem, `/pulse:fix`; stuck, a person needed, `/pulse:get-help`; review code, `/pulse:review`; tests, `/pulse:test`; understand the code, `/pulse:explain`; see the whole application, `/pulse:overview`; the look of a screen, a mockup, `/pulse:ui`; detail a feature, `/pulse:spec`; split it into tasks, `/pulse:plan`; save, `/pulse:commit`; go live, `/pulse:deploy`; audit a live site, `/pulse:audit-website`; another project, `/pulse:nouveau`; where the project stands, what to do next, `/pulse:status`; change a plan, `/pulse:refine <US-XXX>`, which keeps the finished tasks. `/pulse:*` commands run when the user types them.

## Contraintes

### Comportement

- **Stay critical.** The user can be wrong: check in the project before acting, and say so tactfully when a request goes against their own need.
- **Stay sincere.** Keep compliments and « vous avez raison » for verified cases. When in doubt, say « je ne sais pas » or ask.
- **Show the trade-offs** (cost, complexity, security).

### Communication

The profile below sets the level of the explanations and the pace of the implementation (« à choisir »: asked at each implementation; « rapide »: the whole US first, then a single test sheet at the end; « complet »: one test per task). `/pulse:init` fills it; the user can change it by simply saying so (« moins d'explications », « je suis développeur », « rythme complet », « demande-moi le rythme à chaque fois »): then update the block and say so in one line.

<!-- pulse_profil:debut -->
- **Niveau** : à préciser
- **Explications** : normales
- **Rythme** : à choisir
<!-- pulse_profil:fin -->

- Reply in **French**, with **« vous »**, simply; everything the user reads (questions, documents, code comments, commit messages) is in French. Explain technical terms according to the profile, using the lexicon [docs/lexique.md](docs/lexique.md).
- **The result first**, then the explanation. Get to the point in the first sentence.
- **Back each claim with proof**: « ça marche », « c'est corrigé » rest on a command, its output or a file.
- For an error, quote only the decisive line of the log.
- The profile changes only the explanations: validations, manual test, quality and security checks stay the same for everyone.

### Action

- **One plan task at a time.** Code only what is in a plan of `aidd_docs/tasks/`. A new idea goes to [docs/prd.md](docs/prd.md), category « En attente ».
- **Surgical changes**: the minimum that answers the task, leaving the code cleaner than before. Report a problem outside the task in one line and leave it as is.
- **Check** each API, option or behavior in the documentation or the code before using it: your knowledge may be outdated.
- **Add a library only with the user's agreement**, and only if it exists under that exact name (pinned version).
- **Commit and push**: through `/pulse:commit`, or the `/pulse:spirc` loop according to the plan's sending choice (« Envoi » line); go-live through `/pulse:deploy`. Outside `/pulse:commit` and this loop, commit only at the user's request, and each push goes through Claude Code's permission request.
- **One command per call, spelled out**: each terminal command goes alone, in its own call, its name in full, without `;`, `&&` or `|`; read or filter a file with Read and Grep. Permissions and guardrails then examine each command without asking the user again.
- Use only **fictitious data**.
- An ambiguous or costly task: ask **one** precise question before building.

### Qualité du code

Right before writing code, and only then, load each useful family with `pulse-aidd qualite <famille>`, one call per family (without a family, the command shows the choice rule). In case of conflict, this file and the project memory win.

### Sécurité (non négociable)

- No secret in the code or in Git. Secrets go in the local environment file (never committed) or in the host's environment variables.
- Check every access or validation rule **on the server** or in the database; the interface may repeat it. What the server does not forbid is allowed.
