# Code quality rules

The real location of files comes from `docs/technical.md`; `qualite/organisation.md` serves to decide it for a new project and to complete it where it is silent.

1. **Check in the project before using**: a file, module, table or library exists only once seen in the project; a name quoted in an example proves nothing.
2. **Technology, organization and commands**: « Pile retenue », « Organisation des fichiers » and « Commandes du projet » of `docs/technical.md`, otherwise the existing code. Syntax and API of the chosen technology: official documentation, consulted every time.
3. **Priority** in case of conflict: existing code and conventions → `CLAUDE.md` and project memory → common rules and security checklist → these references. Exception: class-based design (`clean-code` §5 bis) and component levels (`composants` §2) apply to new code, even if the existing code differs, unless `docs/technical.md` or the memory records the opposite choice.

| File | Content | Loading |
|---|---|---|
| `qualite/clean-code.md` | Principles, limits, naming, testability, coupling, isolated business rules, classes, SOLID and design patterns, errors, dependencies | `pulse-aidd qualite clean-code` |
| `qualite/organisation.md` | File naming, suffixes, folder structure by tiers, dependency rules, test location | `pulse-aidd qualite organisation`; `/pulse:tech` reads it at step 6.1, new project without a pack |
| `qualite/composants.md` | Presentation / orchestration, state, data flow, form structure, accessibility | `pulse-aidd qualite composants` |
| `qualite/experience.md` | Interface behavior: states of a view, error messages, waiting, undo rather than confirm, forms, keyboard and focus, real data, interface wording | `pulse-aidd qualite experience` |
| `qualite/securite-code.md` | Secured entry points, access control, anti-abuse (S1–S13) | `pulse-aidd qualite securite` |
| `qualite/code-concepts.md` | Code smells, SOLID, refactorings | `pulse-aidd reference qualite/code-concepts.md` |

**Selection rule** (one call per family, right before writing code, by the one who writes it): `clean-code` always; `composants` and `experience` if the task touches the interface; `securite` for a server entry point, an action, a route or the database; `organisation` for a new file or folder. Example: `pulse-aidd qualite clean-code`, then `pulse-aidd qualite securite`, each output read in full (two families together exceed 30,000 characters). Deduce the families from the task's files.

Each family ends with its checklist; `pulse-aidd qualite <famille> --checklists` shows the checklists alone, for reviewing (`clean-code`: its review criteria are in `pulse:reviewer` and `pulse:simplicity-reviewer`). `pulse-aidd qualite --tout` loads them all.
