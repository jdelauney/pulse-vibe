### 3. La table et la migration

Une ligne par règle et par identifiant : adresse IP, compte ou empreinte d'adresse e-mail. `drizzle.config.ts` lit déjà `src/db/*/*.table.ts`.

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

Base MariaDB : clé en `varchar` (une clé primaire a une longueur), début en UTC à la milliseconde (`datetime`).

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

Générez la migration, relisez le fichier SQL créé dans `drizzle/`, puis appliquez-la (les adresses de la base de développement sont dans `.env`) :

```bash
npm run db:generate
npm run db:migrate
```

<!-- commande: npm run db:generate -->

