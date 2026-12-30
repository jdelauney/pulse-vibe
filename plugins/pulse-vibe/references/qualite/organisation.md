# File organization and naming

When in doubt: **a file is where one expects to find it, and its name says what it contains**. The names and the `.ts` extension of the examples are not imposed; the real extension comes from the chosen language.

## 1. When to apply this guide

Order of priority, strongest first:

1. **The existing code**: in a project that already has its organization, follow it. Existing files keep their name and place; a reorganization is a separate task, decided by the user.
2. **The conventions imposed by the chosen framework** (routes folder, files with a fixed name, configuration location), per its official documentation.
3. **« Organisation des fichiers » of `docs/technical.md`**: the project's single reference.
4. **This guide**: it serves to **decide** « Organisation des fichiers » of a new project (`/pulse:tech`) and to complete the three previous sources where they are silent.


## 2. Naming files and folders

Form: **`[nom].[suffixe].[extension]`**, in **kebab-case** (lowercase, words separated by hyphens).

```
item.entity.ts            name = business subject, suffix = role
create-item.use-case.ts   name in several words: hyphens
item-card.tsx             interface component: kebab-case too
item.rules.test.ts        the test takes the tested file's name, .test last
```

- **The name** designates the subject, in the singular (`item`), or the action for a use case (`create-item`), with the words of the project glossary (`aidd_docs/memory/glossary.md`) translated into simple English, like identifiers.
- **The suffix** states the file's role; it is optional when the folder is enough to say it. **A single role suffix** per file; only `.test` can be added to it, always last.
- **Unaccented lowercase and hyphens** (no space, accent, capital or underscore); version number (`item-v2.ts`) and date stay out of the name.
- **Folders** in kebab-case too; plural for a collection (`features/`, `adapters/`), singular for a subject (`features/item/`) or a layer (`domain/`).
- The file's name and that of its main export match: `item-card.tsx` exports `ItemCard`, `create-item.use-case.ts` exports `createItem`.

### Exceptions: when the language or tool imposes something else


| Case | Convention to follow | Example |
|---|---|---|
| Importable Python modules | snake_case, underscore in place of the dot | `item_rules.py`, `test_item_rules.py` |
| Java, Kotlin, C# | file name = class name, in PascalCase | `ItemRepository.java` |
| Go | lowercase, underscore between words, `_test` for tests | `item_repository.go`, `item_repository_test.go` |
| Files whose name the framework fixes | the exact name required by the documentation | `page.tsx`, `layout.tsx`, `+page.svelte`, `manage.py` |
| Conventional root files | the customary name | `README.md`, `LICENSE`, `Dockerfile`, `Makefile`, `CLAUDE.md` |
| Configuration files and "dot" files | the name the tool expects | `.gitignore`, `.env.example`, `tsconfig.json`, `vite.config.ts` |
| Public entry point of a feature (if the framework allows it, §6) | `index` + language extension | `index.ts`, `__init__.py` |

In these languages, the suffix moves into the name per the language's convention (`item_repository.py`, `ItemRepository.java`): the role stays readable.

## 3. Suffix catalog

Choose the suffix from this catalog. A project that needs another suffix first adds it to « Organisation des fichiers » of `docs/technical.md`, with its role and layer.

| Suffix | Role | Layer (see §5) | Example |
|---|---|---|---|
| `.entity` | Business class: its data, its invariants and the rules that concern it, independent of the outside | `domain/` | `item.entity.ts` |
| `.rules` | Class of pure business rules covering several entities | `domain/` | `item.rules.ts` |
| `.use-case` | Class of a use case: orchestrates the domain and the ports received through its constructor | `application/` | `create-item.use-case.ts` |
| `.port` | Interface the application expects from the outside | `application/ports/` | `item-repository.port.ts` |
| `.repository` | Class that reads and writes the data (implements a port) | `infrastructure/` | `item.repository.ts` |
| `.adapter` | Class connecting to an external service (payment, email, API; implements a port) | `infrastructure/adapters/` | `email.adapter.ts` |
| `.schema` | Validation of incoming data or database schema | by use | `item.schema.ts` |
| `.types` | Shared types, declarations only | the layer that defines them | `item.types.ts` |
| `.config` | Configuration read at startup | `config/` or root | `app.config.ts` |
| `.component` | Interface component, if the project prefers to state it | `ui/` | `item-card.component.tsx` |
| `.test` | Test of the file of the same name | in the same folder as the tested file, or in its `__tests__/` subfolder (§7) | `item.rules.test.ts` |

`.component` is optional: a project chooses `item-card.tsx` **or** `item-card.component.tsx`, and keeps to it everywhere. Tests use `.test`, never `.spec` (the method's specs are `SPEC-US-XXX-<nom>.md`).

## 4. The repository root

```
.
├── docs/            project documents (brief, PRD, US index) — private, never published
├── aidd_docs/       project memory, and tasks/<epic>/: US, specs and plans — private, never published
├── src/             all the application code (see §5)
├── tests/
│   └── e2e/         end-to-end tests (full journeys)
├── scripts/         tooling scripts (checks, migrations, data import)
├── public/          files served as is (images, icons) — published
├── .env.example     names of the environment variables, without values
├── .gitignore
├── CLAUDE.md
└── README.md
```

- Only the build result and `public/` are published; everything else always stays private, `.env*` files included.
- Tool configuration files stay at the root when the tool expects them there.
- If the framework imposes another location for the code (routes at the root, `app/` folder outside `src/`), follow the framework and note it in « Organisation des fichiers ».

## 5. The code: progressive tiers, split by feature

The code is **first split by feature** (`features/<nom>/`), rather than by type (`controllers/`, `services/`, `models/`); inside a feature, the **layers** appear when the project needs them. Each feature's public `index`: §6.

### Tier 1 — simple

For an application with few business rules and a single data source.

```
src/
├── app/                 entry points: routes, pages, main screen, startup
├── features/
│   └── item/            everything about items: index.ts, item.rules.ts,
│                        item.rules.test.ts, item.repository.ts; ui/: containers/, sections/,
│                        composites/, elements/
├── shared/              what serves several features (components, utility functions)
└── config/
```

### Tier 2 — business

When a feature carries real business rules to be tested without database or interface.

```
src/features/item/
├── index.ts
├── domain/            item.entity.ts, item.rules.ts
├── application/       create-item.use-case.ts
├── infrastructure/    item.repository.ts
└── ui/                containers/items.container.tsx, sections/item-list.tsx, composites/item-card.tsx
```

`app/`, `shared/` and `config/` stay as in tier 1.

### Tier 3 — hexagonal

When the project depends on several external services (database, payment, email, AI) that are interchangeable, or to be replaced by doubles in tests.

```
src/
├── app/                 assembles: chooses which adapter plugs into which port
├── features/item/
│   ├── index.ts, domain/, ui/   as in tier 2
│   ├── application/     create-item.use-case.ts; ports/: item-repository.port.ts, notifier.port.ts
│   └── infrastructure/  item.repository.ts; adapters/: email.adapter.ts
├── shared/              domain/, application/ports/, infrastructure/adapters/
└── config/
```

### Choose and change tier

| Observation | Tier |
|---|---|
| Few business rules, a single data source, a few screens | 1 |
| Business rules that deserve their own tests (calculations, statuses, rights) | 2 |
| Several external services, or a service expected to be replaced | 3 |

- `/pulse:tech` chooses the tier from the needs and writes it in « Organisation des fichiers », with the chosen suffixes.
- **Move up a tier when the need is observed** (YAGNI); it is a task of the plan, decided before implementation. A small project stays at the simplest tier that meets the need.
- The features of a project follow the same tier; a trivial feature may stay flat if « Organisation des fichiers » provides for it.
- Each interface component lives in its feature's `ui/`, filed by level at all tiers: `ui/containers/`, `ui/sections/`, `ui/composites/`, `ui/elements/` (`qualite/composants.md` § 2); `shared/` receives only what **actually** serves at least two features, under a name that states its subject (`shared/date-format.ts`), rather than a catch-all `utils/` or `helpers/` folder.

## 6. Dependency rules


| Folder | May import | Must never import |
|---|---|---|
| `domain/` | `shared/domain/`, the standard library | `application/`, `infrastructure/`, `ui/`, framework, database, network |
| `application/` | `domain/`, its `ports/`, `shared/` | `infrastructure/`, `ui/`, a concrete implementation |
| `infrastructure/` | `domain/`, `application/ports/`, `shared/`, data and service access libraries | `ui/`, `app/` |
| `ui/` | `application/` (use cases), `domain/` (types), `shared/` | `infrastructure/` directly |
| `app/` | everything: assembly happens here | — |
| `shared/` | `shared/` and the libraries, respecting the same rules between its layers | a feature, `app/` |

If the domain needs the database or a service, it goes through a port in `application/ports/`, implemented in `infrastructure/`. At tier 1, without layers, the same rule holds between files: the rules (`.rules`) stay independent of the interface and of data access.

### A feature's public index

- Each feature exposes what it shares through **a single `index` file** at its root, which lists explicitly, item by item, what is exported (rather than a global export of the folder).
- A feature imports another **only through its `index`**, never its internal files.
- Inside a feature, import the file that defines what you use directly, rather than its own `index`.
- One-way imports between features: if two features need each other, the common part goes to `shared/`.
- **When the framework advises against re-export files** (e.g. Next.js), the feature has no `index`: import the target file directly, and « Organisation des fichiers » of `docs/technical.md` lists the folders another feature may import.

## 7. Tests

- **Unit and integration tests near the tested file**, same name with `.test`, in the same folder **or** in its `__tests__/` subfolder. A project chooses one of the two forms and keeps to it (« Organisation des fichiers »).
- **End-to-end tests** (full journey in the application) in `tests/e2e/`, named by journey: `create-item.e2e.test.ts`.
- Shared test data and doubles: `tests/fixtures/`; a double specific to a feature stays next to its tests.
- If the language's test tool imposes another location (mandatory `tests/`, `test_` prefix in Python), follow the tool and note it in « Organisation des fichiers ».

## 8. Anti-patterns

Catch-all `utils/`, `helpers/` or `components/` folder; invented suffix (`.manager`, `.helper`, `.handler`) instead of the catalog (§3); folders created empty "for later"; existing files renamed or moved to follow this guide (§1).

## 9. Checklist

- [ ] Each new file is at the location set by « Organisation des fichiers » of `docs/technical.md`, otherwise by the tier in place (§5).
- [ ] Name in kebab-case, with a suffix from the catalog (§2, §3).
- [ ] Code arranged by feature, then by layer (§5); no folder created empty "for later".
- [ ] Imports in the allowed direction (§6): the domain imports neither the database nor the framework; a feature does not enter another's internal files.
- [ ] Tests with the same name plus `.test`, at the location chosen by the project (§7).
- [ ] Existing organization followed, no file moved outside the task.
