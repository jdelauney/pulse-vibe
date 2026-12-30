### 4. The database limiter

The `DrizzleLimiteurRepository` repository implements `Limiteur` and receives the database through its constructor. A single query counts the attempt: it creates the row, increments it, or resets it to 1 if the window has elapsed (`onConflictDoUpdate`, i.e. Postgres `INSERT … ON CONFLICT DO UPDATE`). Postgres locks the row during the update: two simultaneous submissions are counted one after the other, without exceeding the limit. About one check in fifty also deletes counters older than a day, without a scheduled task.

<!-- fichier: src/db/limite/limite.repository.ts base: neon,postgres -->
```ts
// src/db/limite/limite.repository.ts
import "server-only";
import type {
  Limiteur,
  RegleLimite,
  ResultatLimite,
} from "@src/core/shared/limiteur.port";
import type { Db } from "@src/db/db-client";
import { inArray, lt, sql } from "drizzle-orm";
import { limites } from "./limite.table";

const UN_JOUR_MS = 86_400_000;
const LOT_DE_MENAGE = 500;

/**
 * Limiteur rangé dans Postgres (Neon) : une ligne par clé, comptée en une seule requête.
 * Postgres verrouille la ligne pendant la mise à jour : deux envois simultanés sont comptés l'un après l'autre.
 */
export class DrizzleLimiteurRepository implements Limiteur {
  /**
   * `nettoyer` décide, à chaque vérification, d'effacer au passage les compteurs de plus d'un jour
   * (environ une fois sur cinquante par défaut).
   */
  constructor(
    private readonly db: Db,
    private readonly nettoyer: () => boolean = () => Math.random() < 0.02,
  ) {}

  async verifier(
    cle: string,
    { nombre, fenetreMs }: RegleLimite,
    maintenant: number,
  ): Promise<ResultatLimite> {
    const instant = new Date(maintenant).toISOString();
    const finDeLaFenetrePrecedente = new Date(
      maintenant - fenetreMs,
    ).toISOString();
    const fenetreEcoulee = sql`${limites.debut} <= ${finDeLaFenetrePrecedente}::timestamptz`;
    const [ligne] = await this.db
      .insert(limites)
      .values({ cle, compte: 1, debut: new Date(maintenant) })
      .onConflictDoUpdate({
        target: limites.cle,
        set: {
          compte: sql`case when ${fenetreEcoulee} then 1 else ${limites.compte} + 1 end`,
          debut: sql`case when ${fenetreEcoulee} then ${instant}::timestamptz else ${limites.debut} end`,
        },
      })
      .returning({ compte: limites.compte, debut: limites.debut });
    if (this.nettoyer()) {
      await this.effacerAnciens(maintenant);
    }
    return {
      accepte: ligne.compte <= nombre,
      reset: ligne.debut.getTime() + fenetreMs,
    };
  }

  private async effacerAnciens(maintenant: number): Promise<void> {
    const anciens = this.db
      .select({ cle: limites.cle })
      .from(limites)
      .where(lt(limites.debut, new Date(maintenant - UN_JOUR_MS)))
      .limit(LOT_DE_MENAGE);
    await this.db.delete(limites).where(inArray(limites.cle, anciens));
  }
}
```

MariaDB database: the same query is written `INSERT … ON DUPLICATE KEY UPDATE` (`onDuplicateKeyUpdate`), which does not return the row: a transaction reads it back before the next submission can touch it. MariaDB applies assignments in order: `compte` still reads the old `debut`, changed right after. The cleanup directly deletes 500 rows at most.

<!-- fichier: src/db/limite/limite.repository.ts base: mariadb -->
```ts
// src/db/limite/limite.repository.ts
import "server-only";
import type {
  Limiteur,
  RegleLimite,
  ResultatLimite,
} from "@src/core/shared/limiteur.port";
import type { Db } from "@src/db/db-client";
import { eq, lt, sql } from "drizzle-orm";
import { limites } from "./limite.table";

const UN_JOUR_MS = 86_400_000;
const LOT_DE_MENAGE = 500;

/**
 * Limiteur rangé dans MariaDB : une ligne par clé, comptée et relue dans une transaction.
 * MariaDB verrouille la ligne jusqu'à la fin de la transaction : deux envois simultanés sont comptés l'un après l'autre.
 */
export class DrizzleLimiteurRepository implements Limiteur {
  /**
   * `nettoyer` décide, à chaque vérification, d'effacer au passage les compteurs de plus d'un jour
   * (environ une fois sur cinquante par défaut).
   */
  constructor(
    private readonly db: Db,
    private readonly nettoyer: () => boolean = () => Math.random() < 0.02,
  ) {}

  async verifier(
    cle: string,
    { nombre, fenetreMs }: RegleLimite,
    maintenant: number,
  ): Promise<ResultatLimite> {
    const instant = new Date(maintenant);
    const fenetreEcoulee = sql`${limites.debut} <= ${new Date(maintenant - fenetreMs)}`;
    const ligne = await this.db.transaction(async (tx) => {
      await tx
        .insert(limites)
        .values({ cle, compte: 1, debut: instant })
        .onDuplicateKeyUpdate({
          set: {
            compte: sql`if(${fenetreEcoulee}, 1, ${limites.compte} + 1)`,
            debut: sql`if(${fenetreEcoulee}, ${instant}, ${limites.debut})`,
          },
        });
      const [lue] = await tx
        .select({ compte: limites.compte, debut: limites.debut })
        .from(limites)
        .where(eq(limites.cle, cle));
      return lue;
    });
    if (this.nettoyer()) {
      await this.effacerAnciens(maintenant);
    }
    return {
      accepte: ligne.compte <= nombre,
      reset: ligne.debut.getTime() + fenetreMs,
    };
  }

  private async effacerAnciens(maintenant: number): Promise<void> {
    await this.db
      .delete(limites)
      .where(lt(limites.debut, new Date(maintenant - UN_JOUR_MS)))
      .limit(LOT_DE_MENAGE);
  }
}
```
