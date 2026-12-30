### 2. The table and its migration

One row per link: token fingerprint (unique), shared invoice, its owner, creation date, optional end date and revocation date. A revoked link keeps its row: the user knows what they shared and when they closed it. Deleting an invoice or an account deletes its links (`onDelete: "cascade"`).

The application generates the identifier (`crypto.randomUUID()`): the same repository serves PostgreSQL and MariaDB.

<!-- fichier: src/db/partages/partage.table.ts base: neon,postgres -->
```ts
// src/db/partages/partage.table.ts
import { user } from "@src/db/compte/auth.table";
import { factures } from "@src/db/factures/facture.table";
import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const partages = pgTable(
  "partages",
  {
    id: uuid().primaryKey(),
    empreinte: text().notNull().unique(),
    factureId: uuid("facture_id")
      .notNull()
      .references(() => factures.id, { onDelete: "cascade" }),
    utilisateurId: text("utilisateur_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    creeLe: timestamp("cree_le", { withTimezone: true }).notNull(),
    expireLe: timestamp("expire_le", { withTimezone: true }),
    revoqueLe: timestamp("revoque_le", { withTimezone: true }),
  },
  (table) => [
    index("partages_utilisateur_facture_idx").on(
      table.utilisateurId,
      table.factureId,
    ),
  ],
);
```

MariaDB database: identifiers in `varchar(36)`, fingerprint in `char(64)`, dates in UTC `datetime` to the millisecond.

<!-- fichier: src/db/partages/partage.table.ts base: mariadb -->
```ts
// src/db/partages/partage.table.ts
import { user } from "@src/db/compte/auth.table";
import { factures } from "@src/db/factures/facture.table";
import {
  char,
  datetime,
  index,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";

export const partages = mysqlTable(
  "partages",
  {
    id: varchar({ length: 36 }).primaryKey(),
    empreinte: char({ length: 64 }).notNull().unique(),
    factureId: varchar("facture_id", { length: 36 })
      .notNull()
      .references(() => factures.id, { onDelete: "cascade" }),
    utilisateurId: varchar("utilisateur_id", { length: 36 })
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    creeLe: datetime("cree_le", { mode: "date", fsp: 3 }).notNull(),
    expireLe: datetime("expire_le", { mode: "date", fsp: 3 }),
    revoqueLe: datetime("revoque_le", { mode: "date", fsp: 3 }),
  },
  (table) => [
    index("partages_utilisateur_facture_idx").on(
      table.utilisateurId,
      table.factureId,
    ),
  ],
);
```

Generate the migration, review the SQL file created in `drizzle/`, then apply the migration:

<!-- commande: npm run db:generate -->
```bash
npm run db:generate
npm run db:migrate
```
