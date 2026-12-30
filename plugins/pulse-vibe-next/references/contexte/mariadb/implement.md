# Pulse Next.js pack – MariaDB database, to write and review code

`**Base** : mariadb` line of `docs/technical.md`: `pulse-aidd pile recette` shows the blocks for this database, and `pulse-aidd pile entite` writes its dialect. For `src/db/` code written by hand:

- Tables: `mysqlTable` from `drizzle-orm/mysql-core`. Identifier `varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID())`; owner `varchar("utilisateur_id", { length: 36 })`; date `datetime({ mode: "date", fsp: 3 })` (in UTC: the database client sets each connection to UTC); choice `mysqlEnum(VALEURS)`; amount `int` in cents. A text that carries a key, an index or `unique()`: `varchar({ length: <n> })`.
- A write does not return its rows: after `insert`, reread the row by the identifier generated beforehand; after `update` or `delete`, `const [resultat] = await …` then `resultat.affectedRows` (rows found by the condition).
- `onDuplicateKeyUpdate` in place of `onConflictDoUpdate`; `.ignore()` in place of `onConflictDoNothing` (then `affectedRows === 0`: already present). A value read right after a write must stay correct despite two simultaneous requests: put the write and the read in the same `db.transaction`.
- Search: `like` (MariaDB already ignores case and accents). Ascending sort on an optional column: empty cells come first; sorting first by ``sql`${colonne} is null` `` sends them to the end.
- Migration: MariaDB applies a structure change at once, with no way back if the rest fails. Make a single change per migration; on failure, read the log and fix with a new migration.
- Integration tests: the computer's Docker MariaDB (`npm run db:up` before `npm test`); `creerBaseDeTest()` returns an empty database, migrations applied, one per test process.
