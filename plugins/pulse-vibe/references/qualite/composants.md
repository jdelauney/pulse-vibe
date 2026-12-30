# Interface components

**Separate what displays from what decides**, with or without an interface library. The concrete mechanism (component, template, view, display function) is that of « Pile retenue » of `docs/technical.md`; its syntax comes from the official documentation.

## 1. Presentation and orchestration

| Aspect | Presentation ("Dumb") | Orchestration ("Smart") |
|---|---|---|
| Role | Display | Get the data, decide, sequence |
| Receives | Ready data + callbacks | Screen parameters, state, data access |
| State | At most a purely visual state (open panel, active tab) | The screen's business state |
| Data | **No** access to storage, network or database | Calls the data access, handles the results |
| Business logic | None: sorting, filtering and rules done upstream | Prepares the data before passing it on |
| Verification | Display with dummy data | Full journey: loading, empty, error, success |

**By default**: Dumb; shared Dumb, with generic vocabulary, if it would serve in another feature. Create a Smart only when the component reads or writes data, keeps business state or decides what to do after a click or a submission.

## 2. Component levels

This split is called **LRS** (Layer React Structure).

| Level | Role | Examples | Rule |
|---|---|---|---|
| **Element** | Generic base brick | button, field, error message, empty state | Reusable everywhere, knows nothing of the business |
| **Composite** | Assembles 2 to 5 elements around one piece of data or a small form | field with label and error, item row, add form | One piece of data or one form; receives its data from outside |
| **Section** | Complete block of a screen | list of items, statistics block | Assembles composites, stays Dumb: everything comes from outside |
| **Container** (screen) | The section **plugged into** the data | items screen | Only level that reads state and triggers actions |

A function about the feature (rules, data, sequencing) goes in its state or its orchestration; a function useful everywhere without interface (date formatting, calculation) is a shared utility.

**One folder per level, from the first component on**, with a component framework (React, Vue, Svelte, Angular…): `containers/` (Smart), then `sections/`, `composites/` and `elements/` (Dumb), in each feature's interface folder; shared generic elements go in `elements/` of the shared folder (or in the folder imposed by the component library, for example shadcn's `components/ui/`). A presentation component that reads data or triggers an action moves up to `containers/`. These folders apply to new code, even if the existing code, or code taken from another project, is arranged differently.

## 3. State

- **Single source**: each piece of data has one owner (a feature's state, or the server); if two components share it, lift it to their common parent.
- **Derived state recomputed by orchestration at each display** (total, filtered list, label) and passed down ready, rather than copied into a second variable to keep in sync.
- **Local state first**: what concerns only the interface (field being typed, open panel) stays in its component; a global state (signed-in user, theme) only when actually shared.
- **Every state change goes through a named action** (`addItem`, `toggleItem`, `removeItem`).
- **Explicit variants** for a screen's state: `{ status: loading | ready | error, items, errorMessage }` rather than several booleans.
- A displayed item is identified by **its data's identifier**, rather than by its position in the list.

## 4. Centralized data access

- All of a feature's reads and writes go through **a single access module** (`fetchItems`, `insertItem`, `deleteItem`), the only one to touch storage, network or database.
- A service's client (database, authentication, API) is **created once** then reused by all screens.
- The access module returns ready data or an error with an understandable message; the technical detail stays in the log.
- If the device's local storage is used, it goes through two generic functions (read with a default value, write); reading tolerates missing, damaged or old-format data; the key is prefixed with the project name.
- Sign-in, sign-out and session reading: a single module.
- Access control is checked on the server or in the database, never only by hiding a button (`qualite/securite-code.md`).

## 5. Data flow

- **Data flows down**: the screen reads the data, prepares it (sorting, filtering, formatting) and passes it to the sections, which pass it to the composites.
- **Events flow up**: a presentation component signals what happened through a callback (`onToggle`, `onSubmit`); orchestration decides what follows (named action → data access → new state → new display).
- Global listeners gathered in a single place; each added only once, even after a new display.
- For a long list, when the technology leaves this to the code: a single listener on the container, which finds the item by its identifier, rather than one listener per row.

## 6. The states of a view

The five states of each view that loads data (loading, empty, error, partial, success): `qualite/experience.md` § 1 to 3. Orchestration chooses the state; a presentation component displays it.

## 7. Forms

Validation timing, focus, preserved input, submit button: `qualite/experience.md` § 5. Structure: the section carries the fields and the browser validation, for comfort; orchestration submits and receives the errors per field; the server validates with the same rules (S5).

## 8. Accessibility

- **Structure**: the platform's semantic elements (headings ordered level after level, lists, main areas); a single main heading per screen.
- **Action or navigation**: an action is a real button, a screen change a real link, rather than a block made clickable.
- **Labels**: each field has a visible, associated label; a button with ambiguous text gets a precise accessible name (« Supprimer l'élément « <titre> » »); an image carries a useful alternative text, or an empty one if decorative.
- **Keyboard, focus and announced messages**: `qualite/experience.md` § 6.
- Sufficient **contrast** in light and dark mode; information is also conveyed by something other than color; animations respect the "reduce motion" preference.

## 9. Naming

| What | Convention | Example |
|---|---|---|
| Presentation component | Name of what it displays | `ItemRow`, `ItemList`, `ItemForm` |
| Shared element | Generic name, outside business vocabulary | `Button`, `TextField`, `EmptyState`, `ErrorMessage` |
| Orchestration | Feature + role | `ItemsScreen`, `ItemCreateContainer` |
| Data access, state actions | verb + noun | `fetchItems`, `insertItem`, `addItem`, `toggleItem` |
| Callbacks | `onX` | `onToggle`, `onSubmit`, `onClose` |
| Visual states | `is…` | `isClosed`, `isLoading`, `isOpen` |

Case (of components, of files) follows the convention of the chosen technology and of the project.

## 10. Splitting and grouping

- **Without a component framework** (page in plain JavaScript): as long as a screen stays short and the application has few screens, a single file arranged in blocks (state, presentation, actions, startup) is enough.
- **Split when a signal appears**: file over ~200 to 300 lines, several independent screens or areas, a second feature, access to remote data. Presentation, state (and its actions) and data access then separate; orchestration links them.
- **Group by feature**; shared elements and utilities apart. **One entry point** creates the state once and plugs in each screen.
- **Reuse before creating**: look for the components and utilities already present; share a generic element rather than copying it.
- If the technology recreates on each display a component defined inside another, define each component at module level.

## 11. Component inputs and composition

- A component's inputs (properties, parameters) are **strictly typed if the language allows it**, otherwise documented; the component leaves them intact.
- **Variants through a lookup table** (`VARIANTS = { default: …, danger: … }` and a `variant` input) rather than a series of booleans (`isRed`, `isLarge`) that can contradict each other.
- **Composition through nested content** rather than a multitude of content inputs (the action button of an `EmptyState`).
- An element that wraps a native element (button, field) passes on the native attributes it does not handle itself (accessibility, identifier, type).
- Safe defaults: a button is plain by default; form submission is requested explicitly.
- A component receives only what it displays, never the whole application state.

## 12. Tests

- The user's **manual test of the states** of each view (`qualite/experience.md` § 1) stays mandatory.
- Automated tests **only if** a test tool appears in « Commandes du projet » of `docs/technical.md`.
- Test the **pure logic** first (validation, calculations, data preparation).
- Test a presentation component with **dummy data**, on what the user perceives (texts, roles, accessible names), rather than on style.
- Orchestration is covered by the manual test, or by end-to-end tests if they are chosen.

## 13. Display security

- All data entered or coming from the database is displayed **as text**, with the normal escaping mechanism of the chosen technology. **Never** build HTML by joining strings with an input, nor insert raw markup that bypasses escaping (S6).
- An address supplied by a user becomes a link only after its scheme is checked (`https:`).
- An external link opened in a new tab prevents the opened page from acting on the original page.

## 14. Checklist (implementation and review)

- [ ] Each imported module exists or was created in the task; components already present are reused.
- [ ] With a component framework: each component in the folder of its level (`containers/`, `sections/`, `composites/`, `elements/`, § 2), from the first one on.
- [ ] Presentation components receive ready data and leave storage, network, database and business logic to orchestration.
- [ ] Only orchestration reads state, calls the data access and triggers actions.
- [ ] Single source of truth; derived state computed; each piece of data in a single place.
- [ ] Data access centralized per feature; service client created once.
- [ ] Data flows down, events flow up through callbacks; items identified by their data's identifier.
- [ ] Each view that loads data plugs in its states (chosen by orchestration, displayed by presentation); their behavior follows `qualite/experience.md`, reviewed at the end of the plan by `pulse:ux-reviewer`.
- [ ] Forms: browser and server validation with the same rules, errors received per field.
- [ ] Accessibility: semantic structure, labels, precise accessible names, contrast.
- [ ] Inputs displayed as text, never inserted as markup (S6).
- [ ] Proportionate splitting, grouped by feature; compliant naming.
- [ ] Automatic checks of « Commandes du projet » of `docs/technical.md` passed; manual test of the states done.
