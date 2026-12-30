# Clean code

When in doubt: **readable before clever**. Syntax and conventions of the chosen technology: « Pile retenue » of `docs/technical.md`, existing code, official documentation.

## 1. Principles

- **KISS**: the simplest solution that works; optimize only an observed problem.
- **DRY**: a piece of information in a single place. Code that looks alike but serves different purposes stays separate.
- **YAGNI**: code exactly what the spec asks; a parameter, option, layer, file or dependency comes the day the need exists.
- **Single responsibility**: a class, method or function does one thing, a file has one subject; data, display and configuration stay separate. Split in two a name containing "and" (`saveAndRender`).
- **Check before using**: a file, module, function, table or library exists only once seen in the project. Missing: create it if the task plans it, otherwise report it.

### Numeric limits

| Measure | Limit | If exceeded |
|---|---|---|
| Lines per method, function or component | ≤ 30 | Well-named sub-functions |
| Nesting levels (conditions, loops) | ≤ 3 | Early returns, extraction |
| Parameters per method or function | ≤ 4 | Named object (or structure) |
| Lines per file | ≤ 300 | Single-responsibility modules |
| Branches of an "if / else if" chain | ≤ 3 | Lookup table with a fallback value |

These are signals: a clear 32-line function beats three artificial ones.

## 2. Naming

- Case of variables, functions, types and files: the language's and the project's convention.
- **Identifiers in simple English**, displayed texts and comments in French (unless the project's `CLAUDE.md` says otherwise).
- Booleans `is`, `has`, `should`, in positive logic (`isVisible`); functions named with a verb that says **what** (`addItem`, `formatDate`); plural for a collection (`items`).
- The name states the content, in full (`maxTitleLength`): no abbreviation (`mtl`), no vague name (`data`, `temp`, `info`, `manager`, `handleData`, `process`).

## 3. Constants: no magic value

A number or string with business meaning gets a name (`MAX_TITLE_LENGTH = 120`, cited in the condition and in the error message), declared once at the top of the file, or in a shared constants module if it serves several places. Values that belong together (statuses, roles, categories) form a named closed set (enumeration, frozen object). Lookup table with fallback: `label = STATUS_LABELS[item.status] ELSE "Inconnu"`.

## 4. Functions and methods

- A single level of abstraction per method or function.
- A method **computes** (returns a value) **or** **acts** (writes, displays, sends).
- A boolean "flag" parameter (`render(true)`) becomes two explicit methods or an object of named options.
- Received parameters stay intact: return a new value. Variables immutable by default if the language allows it, each in the shortest scope.
- A complex condition becomes a named variable (`isLate`); conditional expressions stay on a single level.
- Never execute code built from a string.

## 5. Testability, coupling and business rules

Location by project tier (`.rules`, `domain/`, ports): `qualite/organisation.md` §5 and §6.

### Business rules: a single place, no outside dependency

- A business rule (calculation, status, right, threshold, business validation) lives in the feature's **domain**: a method of the entity it concerns (`invoice.isOverdue(today)`), or a rules class (`.rules`) when it covers several entities. Keep it out of display components, route handlers, database queries and migration scripts.
- The domain is **pure**, independent of the interface, data, network and framework; the current time, randomness and environment variables are passed to it as parameters.
- **One rule = one method named with the glossary's words** (`canPublish`, `computeLateFee`); its thresholds are named constants of the same module.
- **A single version**: if the rule serves the screen and the server (S5), both call the same method when the language allows it; otherwise the server version is authoritative and the other cites it in a comment.

### Testable

- **Separate deciding from acting**: a pure calculation; the effects (writing, sending, displaying) in a thin layer that calls it.
- **Dependencies come in through the door**: data, today's date, sending service, storage access arrive through the constructor (or as a parameter), instead of a direct import of a database client, the system time or a global variable.
- Mutable state lives in an instance (private fields) or is passed as a parameter, never global or in a singleton.
- Hard to test: split the class or method again, then test it.
- Each business rule has its tests: nominal case, limits (exact threshold, empty value, zero), refused cases. Location: `qualite/organisation.md` §7.

```
class Invoice:                          // entity: the pure rule, in the object it concerns
  constructor(dueDate, status, email)   // checks its invariants
  method isOverdue(today):
    RETURN this.dueDate < today AND this.status != InvoiceStatus.PAID
class SendReminders:                    // use case: dependencies (interfaces) through the constructor
  constructor(invoices: InvoiceRepository, mailer: Mailer, clock: Clock)
  method execute():
    FOR EACH invoice IN filter(this.invoices.findOpen(), i => i.isOverdue(this.clock.today()))
      this.mailer.send(invoice.email, ...)
```

### Loose coupling

- **Depend only on what you use**: pass the useful fields rather than a full database object.
- **Dependencies point toward the business**: display and data access depend on the rules, never the reverse.
- **Technical details stay at the edge**: the format of an external service, a table or a library is translated in the only module that talks to it.
- Rely on what a module or feature exposes (its `index`, or the open folders when the framework advises against the `index`), never on its internals.
- Ask the module that owns a value for it, rather than an access chain (`order.customer.account.settings.currency`).
- **An abstraction when it serves**: add an interface (port), factory or use case when a business rule, a second implementation or a test requires it. A read or write without a business rule calls its data access directly: a layer that only relays a call doubles the code to read and change.

## 5 bis. Classes, SOLID and design patterns

Write logic **in classes**: business entities and value objects, rules, use cases and services, engines and calculations that keep state, repositories and adapters. Example: `class BookingService` with `constructor(private readonly repository: BookingRepository)`; a function factory (`createBookingService({ repository })` returning functions) does not satisfy this rule. The interface follows its framework's convention (React components and hooks stay functions) and entrusts its logic to these classes. The opposite choice recorded in `docs/technical.md` or the project memory wins. If the existing code, or code taken from another project, is written differently: new code follows this section, old code changes through a refactoring task of the plan.

- **Encapsulate**: state is private or read-only; it changes through methods named with the glossary's words, which keep the invariants (checked from the constructor on).
- **SOLID** (smells and remedies: `pulse-aidd reference qualite/code-concepts.md`):
  - **S**: one class, one reason to change;
  - **O**: when cases multiply (a growing `switch` on a type), a new case is a new class, the existing code stays as is;
  - **L**: each implementation keeps every promise of its type;
  - **I**: short interfaces, tailored to whoever uses them;
  - **D**: dependencies received through the constructor, as an interface when a test or a second implementation requires it (§5); objects are assembled in a single place (entry point, container).
- **Composition first**; inheritance only for a true "is a" relation, on a single level.
- **Design patterns**: use one and name it (class name or header comment) when its "Justified when" column is true; otherwise, write the last column's simple version. An abstraction waits for the third real repetition: two cases stay written twice.

| Problem | Pattern | Justified when | Otherwise |
|---|---|---|---|
| Interchangeable ways to do the same thing | Strategy | two ways already exist, or a `switch` on a type grows with each case | a method |
| Create the right object for a type | Factory | the type is known only at runtime, and at least two products exist | `new` at the assembly point |
| Read and write a type's data | Repository | the type is stored in a database or a service | — |
| Talk to an external library or service | Adapter | always, at the edge of the code | — |
| Behavior that changes with the state | State | three or more states, with different transitions | a status and named conditions |
| Notify of a change | Observer | several parties react, unknown to the one that changes | a direct call |
| An action to replay, undo or queue | Command | the action is actually replayed, undone or queued | a function |
| A fixed sequence with variable steps | Template Method | two real sequences share their steps | a function |
| Simple access to a subsystem | Facade | it serves several places, through several modules | the direct call |

- **At the boundaries** (network, server to browser, storage, worker): plain objects (DTO), produced by a conversion method of the class; each instance stays on its side.
- **Small stateless helpers** without a business rule (formatting a date or an amount, converting a unit): functions, in the project's helper module; a class with only static methods becomes a module of functions.

## 6. Comments: explain the why

Comments in French that explain the *why* (intent, constraint, trap avoided: « on enregistre avant d'afficher : si l'affichage échoue, la saisie est gardée »), not the *what*. A different rule in the project's `CLAUDE.md` wins.

- A comment at the top of each file: what it is for, in one or two lines.
- Commented-out code deleted; each "to do" has a follow-up; each comment stays up to date. Functions and files separate the code, rather than banners (`// =====`); the change history stays in Git.
- Each file written in full, never « … le reste ne change pas » in place of the code.

## 7. Typing and data contracts

- **If the language allows it, type strictly**: the strictest mode already configured, no "anything" type; fix what the compiler reports rather than silencing it. **Otherwise, document** the inputs and outputs of exported or shared functions (the language's usual format): expected types, possible values, return on failure. Obvious local variables may stay unannotated.
- Treat all incoming data (input, request, file, external service) as unknown and **validate it at the boundary**: shape, type, length, format.
- States as explicit variants (loading / error / success) rather than booleans that can contradict each other (`isLoading`, `hasError`); if the language allows it, a forgotten variant fails the compilation.

## 8. Error handling

- **Each error is handled or propagates** to a place that handles it; a catch block is never empty.
- **Expected** errors (invalid input, right refused, missing resource): an explicit result (`{ ok: false, message }`). **Unexpected** errors propagate to the project's global handler. Throw the language's error type, with a message.
- The screen or a response shows only an **understandable message**, in French, with a lead (« Vérifiez votre connexion puis réessayez. »). The technical detail (call stack, database query, file path, environment variable name, raw message of a service) goes to the server-side log, **without personal data or tokens** (S11).
- **Check the status** of a network call before using the content: an error status does not always throw.

## 9. Asynchronous code

- Each asynchronous operation is **awaited or explicitly handled**, in a single style per module.
- **Independent** calls started in parallel then awaited together; **dependent** calls chained in order, flat.
- Every network wait has a way out on failure (message, retry offered) and, if possible, a maximum delay.
- During an action triggered by the user, the trigger is disabled, then re-enabled whatever happens.

## 10. Code organization

- **Group by feature**; set apart what is shared. A file or folder is born with its first useful code.
- The location follows the existing code, then « Organisation des fichiers » of `docs/technical.md`, then the file list of the plan's task, and nothing else. Naming, tiers and dependencies between folders: `qualite/organisation.md`.
- Import the module that defines what you use, never a file that re-exports others; **only exception**: a feature's public `index`, when the framework allows it. One-way imports: if A depends on B, B stays independent of A.

## 11. Separate server and client

- Code that reads a **secret**, accesses the database directly or applies a security rule runs **on the server only**: client-side code is **public**, its keys, rules, hidden fields and disabled buttons can be read and bypassed.
- The server sends the client only the useful fields, rather than a full database object.
- The same validation may exist on both sides (comfort on the client); only the server's protects (S5).
- The chosen technology's boundary: « Pile retenue » and « Données et contrôle d'accès » of `docs/technical.md`, then official documentation.

## 12. Dependencies

- **Add a library with the user's agreement**, only when neither the language nor the platform offers a simple solution; without that agreement, import only those of the project's dependency file.
- It **exists under this exact name**, is maintained and comes from an official source (S8): copy the name from that source, never guess it.
- **Pinned version** (committed lock file, or explicit version).
- Its API: official documentation of the installed version, every time.

## 13. Configuration

- Add a configuration option **only to solve an observed problem** (a "recommended" option is not one), in the configuration file **already present**, with the user's agreement.
- Values that change with the environment (addresses, keys, options) go through **environment variables**, declared without a value in the project's example file, per « Secrets et variables d'environnement » of `docs/technical.md`.

## 14. Project check tools

- Style follows the tools already configured. Before delivering, run the checks of « Commandes du projet » of `docs/technical.md`, and only those (« aucune »: nothing to run).
- If a check fails: **fix the cause**, keeping the rule active.

## 15. Anti-patterns

Most frequent in generated code: module or library assumed to exist (§1); layer, option, interface, factory or pattern "for later" (§5, §5 bis); business rule copied into a component, route or query (§5); logic in free functions (§5 bis); rule silenced (§7, §14); empty catch block (§8).

## 16. Checklist

- [ ] Each import points to a module that exists or a dependency present in the project.
- [ ] Methods and functions ≤ 30 lines, ≤ 3 nesting levels, ≤ 4 parameters; files ≤ 300 lines.
- [ ] Files placed according to the existing code, `docs/technical.md` and the plan; existing conventions respected.
- [ ] Explicit names, booleans `is/has/should`, each value with business meaning named as a constant.
- [ ] Each business rule is a named method, written once in the domain, independent of the interface, data, network and framework.
- [ ] Decisions are pure calculations; time, randomness, data access and external services are received through the constructor or as a parameter.
- [ ] Logic is in classes (§5 bis), state encapsulated; the interface entrusts its logic to them; each pattern used is named.
- [ ] Business rules have their tests (nominal, limits, refusals), which pass without database, network or interface.
- [ ] Dependencies point toward the business; external formats are translated at the edge; each feature goes through what the others expose.
- [ ] Comment at the top of the file; comments in French on the *why*.
- [ ] Strict types if the language allows it, otherwise documented inputs and outputs; incoming data validated at the boundary.
- [ ] Each error is handled or propagates to the planned handler; understandable messages; internal details kept on the server.
- [ ] Asynchronous operations all awaited or handled; independent calls in parallel.
- [ ] Server code and client code separated; secrets on the server only.
- [ ] Each added dependency or configuration option was agreed to.
- [ ] Automatic checks of « Commandes du projet » passed.
