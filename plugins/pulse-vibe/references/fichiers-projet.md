# Pulse project files

| File | Produced by | Content |
|---|---|---|
| `CLAUDE.md` | `/pulse:init` | Project rules, read at every session |
| `README.md` | `/pulse:init`, then `/pulse:tech`, `/pulse:cicd`, `/pulse:commit`, `/pulse:spirc`, `/pulse:deploy` | The application's presentation for someone discovering the repository: description, finished features, installation, usage, badges, images (`docs/images/`). Nothing about the method |
| `docs/brief.md` | `/pulse:brainstorm` | The idea told simply, like a story |
| `docs/prd.md` | `/pulse:prd` | The product need, the scope of the first version (Indispensable, Essentiel, Optionnel, « En attente ») |
| `docs/technical.md` | `/pulse:tech` | The chosen stack and its reasons, the file organization, the project commands, data and access control, secrets, hosting. Single source for everything that depends on the technology |
| `docs/design.md` | `/pulse:ui identite` | The visual identity: register, usage scene, personality, colors, typography, components and their states. Optional; if it exists, the specs, the plan and the code comply with it |
| `docs/design/` | `/pulse:ui` | Identity boards and screen mockups (`maquettes/US-XXX-<nom>/retenue/` = the mockup chosen for a US; `coquille.html` = the header, navigation and footer common to all screens; `captures/` = screenshots, specific to this machine; `references/` = captures and measurements of sites the user likes). Visual reference, to translate into the chosen stack |
| `docs/user-stories.md` | `/pulse:us` | The US index: the groups, the overview (priority, size, dependencies) and the user journey |
| `aidd_docs/tasks/<epic>/US-XXX-<nom>.md` | `/pulse:us` | A user story: business rules, example, acceptance criteria |
| `aidd_docs/tasks/<epic>/SPEC-US-XXX-<nom>.md` | `/pulse:spec` | The specification of a user story (one US = one spec): intent only (screens, information, rules, scenarios, « terminé quand »), locked once validated |
| `aidd_docs/tasks/<epic>/PLAN-SPEC-US-XXX-<nom>.md` | `/pulse:plan` | The plan of a spec (one spec = one plan): the ordered tasks, with their status (to do, in progress, done) |
| `aidd_docs/tasks/<epic>/SMOKE-TEST-US-XXX-<Tâche>-<titre>.md` | `/pulse:review`, `/pulse:implement`, `/pulse:spirc` | A task's test sheet (or `SMOKE-TEST-US-XXX-<nom>.md`: the whole US, at the end, for a grouped test), followed by the user: each gesture in the application and what they should see, with no command to type |
| `aidd_docs/tasks/<epic>/revues/PLAN-SPEC-US-XXX-<nom>/` | `/pulse:review`, `/pulse:spirc` | The review reports of this plan's tasks, one per task: `<Tâche>-<AAAA-MM-JJ>.md` |
| `aidd_docs/securite/<AAAA-MM-JJ>-<US-XXX>.md` | `/pulse:spirc` | The report of the final security audit of an implementation (one plan, or a whole series), with the check after fixes |
| `docs/revue-projet-<AAAA-MM-JJ>.md` | `/pulse:review tout` | The review of the whole project |
| `docs/design/audits/` | `/pulse:ui audit` | Interface audits: `ui-<AAAA-MM-JJ>.md` |
| `docs/securite.md` | `/pulse:security` | The latest security audit |
| `docs/secrets.md` | `/pulse:secrets` | The inventory of secrets (names, provider, where to renew them) and the rotation log. Never a value |
| `docs/incidents/<AAAA-MM-JJ>-<sujet>.md` | `/pulse:secrets fuite`, `/pulse:fix en-ligne` | An incident log: key leak (timeline, traces searched, decision on personal data), or live site problem (what visitors experienced, cause, rollback, fix, test added, lesson). Never a value or a visitor's data |
| `docs/seo.md` | `/pulse:seo` | The SEO sheet: official address, validated titles and descriptions of public pages, private pages, key facts, AI robots policy, tracking (Search Console, Bing). Single source of these texts for the code |
| `docs/voix.md` | `/pulse:rediger` | The site's voice: « vous » or « tu », tone, promise, words to use and to avoid, examples. Read before each text |
| `docs/textes/<page>.md` | `/pulse:rediger` | A page's validated copy: sheet (goal, audience, expected action, facts), text between `<!-- texte -->` and `<!-- /texte -->`, result of the AI writing tics check |
| `docs/audits/site/<hôte>-<AAAA-MM-JJ>.md` and `.json` | `/pulse:audit-website` | The report on a live site: verdict, 3 priorities at most, findings with their proof, what was not checked; the `.json` serves the next comparison |
| `docs/seo/audits/` | `/pulse:seo audit` | SEO audits: `seo-<AAAA-MM-JJ>.md` |
| `docs/audits-skills/<nom>-<AAAA-MM-JJ>.md` | `/pulse-skills:audit-skill`, `/pulse-skills:optimize-skill` | The audit of skills (one skill, a folder or a plugin) against rules K1 to K14; for an optimization, its plan and its before / after results |
| `docs/audits-skills/sauvegardes/<nom>-<AAAA-MM-JJ>/` | `/pulse-skills:optimize-skill` | The skill before optimization, files under their original names, without binary files (images, fonts). Delete once the result is satisfactory, before `/pulse:commit`; a personal skill is backed up in `~/.claude/skills-sauvegardes/` |
| `.claude/skills/<nom>/` | `/pulse-skills:skill-creator`, `/pulse-skills:optimize-skill` | A project skill: its `SKILL.md`, and, if it has any, `references/`, `assets/`, `scripts/` |
| `docs/referencement/search-console-<AAAA-MM-JJ>.md` | `/pulse:search-console` | What Google sees of the site over a period: figures, queries with potential, pages without impressions, 3 actions; `docs/referencement/donnees/<AAAA-MM-JJ>.json` keeps the snapshot used for the next comparison |
| `docs/performance.md`, `docs/performance/mesures/` | `/pulse:perf` | The site's speed: tracked pages, latest measurement (simulation) and real visitors, priorities, budget, history; each detailed measurement in a dated JSON file |
| `docs/aide/demande-<AAAA-MM-JJ>-<sujet>.md` | `/pulse:get-help` | A help request ready to pass on, without secrets |
| `docs/apprentissage.md` | `/pulse:learn` | The user's learning notebook: level, concepts seen, weak points, next reminders. Optional |
| `docs/lexique.md` | all commands | Technical terms already explained, with their everyday image and their status (« vu », « maîtrisé ») |
| `docs/guide/` | `/pulse:guide` (automatic) | The implementation guide: the commands to copy, task by task, one subfolder per group and one file per plan. Leave as is |
| `aidd_docs/tasks/in-progress.md` | `/pulse:nouveau`, `/pulse:brainstorm`, `/pulse:prd`, `/pulse:us`, `/pulse:spirc`, `/pulse:implement`, `/pulse:tech`, `/pulse:ui`, `/pulse:spec`, `/pulse:plan`, `/pulse:search-console` | The decision awaiting the user, to find it again after closing or a `/clear`. Deleted as soon as the decision is made; not committed to Git |
| `aidd_docs/memory/project.md`, `technical.md` | `/pulse:init`, `/pulse:memory` | The lasting memory: vision, choices, conventions, pitfalls |
| `aidd_docs/memory/glossary.md` | `/pulse:brainstorm`, `/pulse:memory` | Business terms and their shared definition |
| `aidd_docs/memory/internal/decisions/` | `/pulse:brainstorm`, `/pulse:tech`, `/pulse:memory` | Decisions hard to undo (read on demand) |
