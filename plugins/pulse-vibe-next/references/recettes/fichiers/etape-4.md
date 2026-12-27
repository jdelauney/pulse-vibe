### 4. La table et sa migration

<!-- fichier: src/db/fichiers/fichier.table.ts base: neon,postgres -->
```ts
// src/db/fichiers/fichier.table.ts
import { STATUTS_FICHIER } from "@src/core/fichiers/fichier.entity";
import { user } from "@src/db/compte/auth.table";
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const fichiers = pgTable("fichiers", {
  id: uuid().primaryKey().defaultRandom(),
  utilisateurId: text("utilisateur_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  // Clé de l'objet dans le stockage : "<id utilisateur>/<id fichier>.<extension>".
  cle: text().notNull().unique(),
  nom: text().notNull(),
  typeMime: text("type_mime").notNull(),
  taille: integer().notNull(),
  statut: text({ enum: STATUTS_FICHIER }).notNull().default("en_attente"),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
});
```

Base MariaDB : identifiant `varchar(36)` tiré par l'application, textes indexés en `varchar`, date en UTC à la milliseconde (`datetime`).

<!-- fichier: src/db/fichiers/fichier.table.ts base: mariadb -->
```ts
// src/db/fichiers/fichier.table.ts
import { STATUTS_FICHIER } from "@src/core/fichiers/fichier.entity";
import { user } from "@src/db/compte/auth.table";
import {
  datetime,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

export const fichiers = mysqlTable("fichiers", {
  id: varchar({ length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  utilisateurId: varchar("utilisateur_id", { length: 36 })
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  // Clé de l'objet dans le stockage : "<id utilisateur>/<id fichier>.<extension>".
  cle: varchar({ length: 255 }).notNull().unique(),
  nom: text().notNull(),
  typeMime: varchar("type_mime", { length: 255 }).notNull(),
  taille: int().notNull(),
  statut: mysqlEnum(STATUTS_FICHIER).notNull().default("en_attente"),
  creeLe: datetime("cree_le", { mode: "date", fsp: 3 })
    .notNull()
    .$defaultFn(() => new Date()),
});
```

`drizzle.config.ts` lit déjà `src/db/*/*.table.ts` : rien à déclarer ailleurs. Générer la migration, relire le SQL créé dans `drizzle/`, puis appliquer la migration :

<!-- commande: npm run db:generate -->
```bash
npm run db:generate
npm run db:migrate
```

