### 3. Les événements reçus : métier et stockage

Un service renvoie un événement tant qu'il n'a pas reçu de réponse 2xx, parfois deux fois même après. Chaque événement porte un identifiant donné par le service : la table `evenements_recus` le garde, et un événement déjà reçu n'est pas traité une seconde fois (**idempotence**). Les lignes de plus de 30 jours sont effacées par la tâche planifiée de l'étape 6.

L'ordre compte : traiter, **puis** enregistrer. Si le traitement échoue, rien n'est enregistré, la route répond 500 et le service renvoie l'événement plus tard.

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

Base MariaDB : identifiant en `varchar(200)` (la longueur maximale acceptée par la route), date en `datetime` UTC.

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

Deux envois simultanés du même événement peuvent passer tous les deux `dejaRecu`, et être traités deux fois ; le second échoue à l'insertion (clé primaire), la route répond 500, et le service renvoie l'événement, alors « déjà reçu ». Écrire donc chaque traitement pour qu'un second passage ne change rien (une commande marquée payée le reste).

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

Le traitement propre au projet : une fonction par type d'événement, rangées dans une `Map` (un objet simple répondrait aussi à des types comme `constructor`). L'exemple écrit seulement au journal ; remplacez-le par le vrai travail (marquer une commande payée, ajouter une inscription).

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
