### 3. Received events: business logic and storage

A service resends an event until it gets a 2xx response, sometimes twice even after. Each event carries an identifier given by the service: the `evenements_recus` table keeps it, and an event already received is not processed again (**idempotence**). The scheduled task of step 6 deletes rows older than 30 days.

Order matters: process, **then** record. If processing fails, nothing is recorded, the route answers 500 and the service resends the event later.

<!-- fichier: src/core/evenements/evenement.entity.ts -->
```ts
// src/core/evenements/evenement.entity.ts
/** Un événement reçu d'un service : son identifiant (donné par le service) et son type. */
export type EvenementRecu = { id: string; type: string };

/** Durée de conservation des identifiants reçus : au-delà, un renvoi serait de toute façon refusé (horodatage). */
export const CONSERVATION_JOURS = 30;
```

<!-- fichier: src/core/evenements/evenement-repository.port.ts -->
```ts
// src/core/evenements/evenement-repository.port.ts
import type { EvenementRecu } from "./evenement.entity";

export interface EvenementRepository {
  dejaRecu(id: string): Promise<boolean>;
  enregistrer(evenement: EvenementRecu, recuLe: Date): Promise<void>;
  purgerAvant(date: Date): Promise<void>;
}
```

<!-- fichier: src/core/evenements/use-cases/recevoir-evenement.use-case.ts -->
```ts
// src/core/evenements/use-cases/recevoir-evenement.use-case.ts
import type { EvenementRecu } from "../evenement.entity";
import type { EvenementRepository } from "../evenement-repository.port";

export type Traitement = (evenement: EvenementRecu) => Promise<void>;

export class RecevoirEvenement {
  constructor(
    private readonly evenements: EvenementRepository,
    private readonly traiter: Traitement,
  ) {}

  /** « deja-recu » : l'événement a déjà été traité ; rien n'est refait. */
  async executer(
    evenement: EvenementRecu,
    maintenant = new Date(),
  ): Promise<"traite" | "deja-recu"> {
    if (await this.evenements.dejaRecu(evenement.id)) return "deja-recu";
    await this.traiter(evenement);
    await this.evenements.enregistrer(evenement, maintenant);
    return "traite";
  }
}
```

<!-- fichier: src/core/evenements/use-cases/purger-evenements.use-case.ts -->
```ts
// src/core/evenements/use-cases/purger-evenements.use-case.ts
import { CONSERVATION_JOURS } from "../evenement.entity";
import type { EvenementRepository } from "../evenement-repository.port";

export class PurgerEvenements {
  constructor(private readonly evenements: EvenementRepository) {}

  async executer(maintenant = new Date()): Promise<void> {
    const limite = new Date(
      maintenant.getTime() - CONSERVATION_JOURS * 24 * 60 * 60 * 1000,
    );
    await this.evenements.purgerAvant(limite);
  }
}
```

<!-- fichier: src/db/evenements/evenement.table.ts base: neon,postgres -->
```ts
// src/db/evenements/evenement.table.ts
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const evenementsRecus = pgTable(
  "evenements_recus",
  {
    id: text().primaryKey(),
    type: text().notNull(),
    recuLe: timestamp("recu_le", { withTimezone: true }).notNull(),
  },
  (table) => [index("evenements_recus_recu_le_idx").on(table.recuLe)],
);
```

MariaDB database: identifier in `varchar(200)` (the maximum length the route accepts), date in UTC `datetime`.

<!-- fichier: src/db/evenements/evenement.table.ts base: mariadb -->
```ts
// src/db/evenements/evenement.table.ts
import { datetime, index, mysqlTable, varchar } from "drizzle-orm/mysql-core";

export const evenementsRecus = mysqlTable(
  "evenements_recus",
  {
    id: varchar({ length: 200 }).primaryKey(),
    type: varchar({ length: 100 }).notNull(),
    recuLe: datetime("recu_le", { mode: "date", fsp: 3 }).notNull(),
  },
  (table) => [index("evenements_recus_recu_le_idx").on(table.recuLe)],
);
```

<!-- commande: npm run db:generate -->
```bash
npm run db:generate
npm run db:migrate
```

Two simultaneous deliveries of one event can both pass `dejaRecu` and be processed twice; the second fails on insert (primary key), the route answers 500, and the service resends the event, then "already received". So write each processing so that a second run changes nothing (an order marked paid stays paid).

<!-- fichier: src/db/evenements/evenement.repository.ts -->
```ts
// src/db/evenements/evenement.repository.ts
import "server-only";
import type { EvenementRecu } from "@src/core/evenements/evenement.entity";
import type { EvenementRepository } from "@src/core/evenements/evenement-repository.port";
import type { Db } from "@src/db/db-client";
import { eq, lt } from "drizzle-orm";
import { evenementsRecus } from "./evenement.table";

export class DrizzleEvenementRepository implements EvenementRepository {
  constructor(private readonly db: Db) {}

  async dejaRecu(id: string): Promise<boolean> {
    const [ligne] = await this.db
      .select({ id: evenementsRecus.id })
      .from(evenementsRecus)
      .where(eq(evenementsRecus.id, id))
      .limit(1);
    return ligne !== undefined;
  }

  async enregistrer(evenement: EvenementRecu, recuLe: Date): Promise<void> {
    await this.db.insert(evenementsRecus).values({ ...evenement, recuLe });
  }

  async purgerAvant(date: Date): Promise<void> {
    await this.db
      .delete(evenementsRecus)
      .where(lt(evenementsRecus.recuLe, date));
  }
}
```

The project's own processing: one function per event type, stored in a `Map` (a plain object would also answer to types like `constructor`). The example only writes to the log; replace it with the real work (mark an order paid, add a registration).

<!-- fichier: src/features/webhooks/traiter-evenement.ts -->
```ts
// src/features/webhooks/traiter-evenement.ts
import "server-only";
import type { EvenementRecu } from "@src/core/evenements/evenement.entity";
import type { Traitement } from "@src/core/evenements/use-cases/recevoir-evenement.use-case";
import { logger } from "@src/lib/logger";

/** Le travail fait pour chaque type d'événement attendu. */
const TRAITEMENTS = new Map<string, Traitement>([
  // ["commande.payee", async (evenement) => { … }],
]);

/** Traite un événement ; un type sans traitement est seulement noté au journal. */
export async function traiterEvenement(evenement: EvenementRecu): Promise<void> {
  const traiter = TRAITEMENTS.get(evenement.type);
  if (traiter) {
    await traiter(evenement);
    return;
  }
  logger.info(
    { evenement: evenement.id, type: evenement.type },
    "Événement reçu sans traitement prévu",
  );
}
```
