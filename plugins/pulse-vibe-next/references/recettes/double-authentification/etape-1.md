### 1. The tables

better-auth's `twoFactor` plugin adds a column to the account (`two_factor_enabled`) and a `two_factor` table. The emailed code does not need this table, but better-auth reads it at each verified code: it must exist. The blocks below come from the better-auth 1.7.25 CLI (`npx auth@1.7.25 generate`, `twoFactor` plugin), added to `src/db/compte/auth.table.ts` (MariaDB database: 1.7.27, `--dialect mysql`).

The import gains `integer` (MariaDB: `int`):

<!-- remplacer-ligne: src/db/compte/auth.table.ts début: import { boolean, index, pgTable, text, timestamp } from "drizzle-orm/pg-core"; base: neon,postgres -->
```ts
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
```

<!-- remplacer: src/db/compte/auth.table.ts base: mariadb -->
```ts
import {
  boolean,
  index,
  int,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
```

The `user` table gains its column, after `image`:

<!-- ajout: src/db/compte/auth.table.ts après: image: text("image"), -->
```ts
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
```

The plugin's table, at the end of the file:

<!-- ajout: src/db/compte/auth.table.ts base: neon,postgres -->
```ts

// Plugin twoFactor (recette double-authentification).
export const twoFactor = pgTable(
  "two_factor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until"),
  },
  (table) => [
    index("twoFactor_secret_idx").on(table.secret),
    index("twoFactor_userId_idx").on(table.userId),
  ],
);
```

<!-- ajout: src/db/compte/auth.table.ts base: mariadb -->
```ts

// Plugin twoFactor (recette double-authentification).
export const twoFactor = mysqlTable(
  "two_factor",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    secret: varchar("secret", { length: 255 }).notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: varchar("user_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(true),
    failedVerificationCount: int("failed_verification_count").default(0),
    lockedUntil: timestamp("locked_until", { fsp: 3 }),
  },
  (table) => [
    index("twoFactor_secret_idx").on(table.secret),
    index("twoFactor_userId_idx").on(table.userId),
  ],
);
```

Generate the migration, review the SQL created in `drizzle/` (one `ALTER TABLE "user" ADD COLUMN` and one `CREATE TABLE "two_factor"`; MariaDB: names between backticks), then apply it:

<!-- commande: npm run db:generate -->
```bash
npm run db:generate
npm run db:migrate
```
