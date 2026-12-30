### 3. The table and the migration

One row per rule and identifier: IP address, account or email address fingerprint. `drizzle.config.ts` already reads `src/db/*/*.table.ts`.

<!-- fichier: src/db/limite/limite.table.ts base: neon,postgres -->
```ts
// src/db/limite/limite.table.ts
import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Compteurs de la limite de requêtes : une ligne par règle et par adresse IP.
export const limites = pgTable(
  "limites",
  {
    cle: text().primaryKey(),
    compte: integer().notNull(),
    debut: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [index("limites_debut_idx").on(table.debut)],
);
```

MariaDB database: key in `varchar` (a primary key has a length), start in UTC to the millisecond (`datetime`).

<!-- fichier: src/db/limite/limite.table.ts base: mariadb -->
```ts
// src/db/limite/limite.table.ts
import {
  datetime,
  index,
  int,
  mysqlTable,
  varchar,
} from "drizzle-orm/mysql-core";

// Compteurs de la limite de requêtes : une ligne par règle et par adresse IP.
export const limites = mysqlTable(
  "limites",
  {
    cle: varchar({ length: 255 }).primaryKey(),
    compte: int().notNull(),
    debut: datetime({ mode: "date", fsp: 3 }).notNull(),
  },
  (table) => [index("limites_debut_idx").on(table.debut)],
);
```

Generate the migration, review the SQL file created in `drizzle/`, then apply it:

```bash
npm run db:generate
npm run db:migrate
```

<!-- commande: npm run db:generate -->

