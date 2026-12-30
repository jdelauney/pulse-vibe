# The Pulse cycle at a glance

```
/pulse:init → /pulse:brainstorm → /pulse:prd → /pulse:tech → (/pulse:ui identite) → /pulse:us
   (or, for a quick start: /pulse:init → /pulse:nouveau, which does all this in one conversation)
   → for each US: /pulse:spec <US-XXX or request> → (/pulse:ui maquettes <US-XXX>) → /pulse:plan <US-XXX>
   → for each task: /pulse:implement <US-XXX> <task> → /pulse:review → (fix) → /pulse:commit
     (or all at once: /pulse:spirc <US-XXX>, or /pulse:spirc version)
   → (/pulse:cicd) → /pulse:deploy
```

Steps in parentheses are optional. `/pulse:nouveau` replaces brainstorm, PRD and US with a single conversation, then moves on to the visual identity and the technical choices. To work on a parallel version: answer « Une version parallèle pour l'US, publiée quand vous l'acceptez sur le site du dépôt » to the sending question of `/pulse:implement` or `/pulse:spirc` ; the parallel version and its proposal are then prepared automatically. `/pulse:pr` prepares them by hand.

`/pulse:spirc <US-XXX> [tâche | "demande"]` orchestrates Implementation, Review and Commit of a US's plan with independent agents (and creates the spec and the plan if missing); it also accepts a free request (« ajouter un filtre… »), added to the plan.
Usable at any time: `/pulse:init` (prepare, then bring the checks up to date), `/pulse:status` (where am I?), `/pulse:guide` (the next commands), `/pulse:fix`, `/pulse:annuler` (go back without losing anything), `/pulse:get-help` (prepare a help request), `/pulse:refine`, `/pulse:explain`, `/pulse:learn`, `/pulse:pr`, `/pulse:security`, `/pulse:secrets` (the project's keys, never showing their value), `/pulse:seo` (be found on Google and by AI assistants), `/pulse:rediger` (page copy, in the site's voice), `/pulse:perf` (speed as visitors experience it), `/pulse:search-console` (what Google sees of the site, after go-live), `/pulse:audit-website` (the report on a live site, the user's or someone else's), `/pulse:memory`, `/pulse:auto-fix`, `/pulse:test` and `/pulse:ui` (for `audit` and `polish`).
