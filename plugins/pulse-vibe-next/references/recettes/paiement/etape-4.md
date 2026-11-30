### 4. Les tables et leur migration

<!-- fichier: src/db/paiement/commande.table.ts base: neon,postgres -->
```ts
// src/db/paiement/commande.table.ts
import { STATUTS_COMMANDE } from "@src/core/paiement/commande.entity";
import { user } from "@src/db/compte/auth.table";
import { integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const commande = pgTable("commande", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilisateurId: text("utilisateur_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  libelle: text("libelle").notNull(),
  // Montant en centimes (entier) : 1900 = 19,00 €.
  montantCentimes: integer("montant_centimes").notNull(),
  devise: text("devise").notNull().default("eur"),
  statut: text("statut", { enum: STATUTS_COMMANDE })
    .notNull()
    .default("en_attente"),
  stripeSessionId: text("stripe_session_id").unique(),
  creeLe: timestamp("cree_le", { withTimezone: true }).notNull().defaultNow(),
  payeeLe: timestamp("payee_le", { withTimezone: true }),
});
```

<!-- fichier: src/db/paiement/evenement-stripe.table.ts base: neon,postgres -->
```ts
// src/db/paiement/evenement-stripe.table.ts
import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

// Un événement Stripe déjà traité ne l'est jamais deux fois (Stripe peut le renvoyer).
export const evenementStripe = pgTable("evenement_stripe", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  recuLe: timestamp("recu_le", { withTimezone: true }).notNull().defaultNow(),
});
```

Base MariaDB : identifiants en `varchar` (celui de la commande tiré par l'application), dates en UTC à la milliseconde (`datetime`), statut en `enum` de la colonne.

<!-- fichier: src/db/paiement/commande.table.ts base: mariadb -->
```ts
// src/db/paiement/commande.table.ts
import { STATUTS_COMMANDE } from "@src/core/paiement/commande.entity";
import { user } from "@src/db/compte/auth.table";
import {
  datetime,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";

export const commande = mysqlTable("commande", {
  id: varchar("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  utilisateurId: varchar("utilisateur_id", { length: 36 })
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  libelle: text("libelle").notNull(),
  // Montant en centimes (entier) : 1900 = 19,00 €.
  montantCentimes: int("montant_centimes").notNull(),
  devise: varchar("devise", { length: 3 }).notNull().default("eur"),
  statut: mysqlEnum("statut", STATUTS_COMMANDE).notNull().default("en_attente"),
  stripeSessionId: varchar("stripe_session_id", { length: 255 }).unique(),
  creeLe: datetime("cree_le", { mode: "date", fsp: 3 })
    .notNull()
    .$defaultFn(() => new Date()),
  payeeLe: datetime("payee_le", { mode: "date", fsp: 3 }),
});
```

<!-- fichier: src/db/paiement/evenement-stripe.table.ts base: mariadb -->
```ts
// src/db/paiement/evenement-stripe.table.ts
import { datetime, mysqlTable, varchar } from "drizzle-orm/mysql-core";

// Un événement Stripe déjà traité ne l'est jamais deux fois (Stripe peut le renvoyer).
export const evenementStripe = mysqlTable("evenement_stripe", {
  id: varchar("id", { length: 255 }).primaryKey(),
  type: varchar("type", { length: 255 }).notNull(),
  recuLe: datetime("recu_le", { mode: "date", fsp: 3 })
    .notNull()
    .$defaultFn(() => new Date()),
});
```

`drizzle.config.ts` lit déjà `src/db/*/*.table.ts` : rien à déclarer ailleurs. Générez la migration, relisez le SQL créé dans `drizzle/`, puis appliquez-la :

<!-- commande: npm run db:generate -->
```bash
npm run db:generate
npm run db:migrate
```

