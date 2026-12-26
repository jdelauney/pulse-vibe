### 2. La table et sa migration

Une ligne par lien : l'empreinte du jeton (unique), la facture partagée, sa propriétaire, la date de création, la date de fin facultative et la date de révocation. Un lien révoqué garde sa ligne : la personne sait ce qu'elle a partagé et quand elle l'a fermé. La suppression d'une facture ou d'un compte supprime ses liens (`onDelete: "cascade"`).

L'identifiant est tiré par l'application (`crypto.randomUUID()`) : le même repository sert PostgreSQL et MariaDB.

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

Base MariaDB : identifiants en `varchar(36)`, empreinte en `char(64)`, dates en `datetime` UTC à la milliseconde.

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

Générer la migration, relire le fichier SQL créé dans `drizzle/`, puis appliquer la migration :

<!-- commande: npm run db:generate -->
```bash
npm run db:generate
npm run db:migrate
```
