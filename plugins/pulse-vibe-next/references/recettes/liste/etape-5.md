### 5. The repository

The repository holds all database reads and writes of invoices. Every query starts with the **ownership condition** (`utilisateurId`): a user reads and writes only their own invoices. The class implements the core's port (`DrizzleFactureRepository implements FactureRepository`) and receives the database through the constructor: `getDb()` in the application, `creerBaseDeTest()` in the tests. `inserer`, called by the use case, returns the entity `Facture`; `lister`, used only for display, returns plain objects (`FactureVue`).

<!-- fichier: src/db/factures/facture.repository.ts -->
```ts
// src/db/factures/facture.repository.ts
import "server-only";
import {
  Facture,
  type FactureVue,
  type StatutFacture,
  type TriFactures,
} from "@src/core/factures/facture.entity";
import type { FactureRepository } from "@src/core/factures/facture-repository.port";
import type { Db } from "@src/db/db-client";
import { decalagePourPage } from "@src/lib/helpers/pagination/pagination";
import { and, asc, desc, eq, ilike, type SQL } from "drizzle-orm";
import { factures } from "./facture.table";

export type FiltresListeFactures = {
  statut: StatutFacture | null;
  recherche: string;
  tri: TriFactures;
  page: number;
  taillePage: number;
};

// L'id termine chaque tri : deux factures de même date ou de même montant gardent leur page.
const ORDRE_PAR_TRI: Record<TriFactures, SQL[]> = {
  recentes: [desc(factures.creeLe), desc(factures.id)],
  anciennes: [asc(factures.creeLe), asc(factures.id)],
  "montant-desc": [
    desc(factures.montantCentimes),
    desc(factures.creeLe),
    desc(factures.id),
  ],
  "montant-asc": [
    asc(factures.montantCentimes),
    desc(factures.creeLe),
    desc(factures.id),
  ],
};

/** Rend %, _ et \ ordinaires dans un motif LIKE : la recherche « 100% » cherche le texte « 100% ». */
function echapperMotifLike(texte: string): string {
  return texte.replace(/[\\%_]/g, "\\$&");
}

/** Le stockage des factures dans la base (Drizzle) : implémente le port du métier. */
export class DrizzleFactureRepository implements FactureRepository {
  constructor(private readonly db: Db) {}

  async lister(
    utilisateurId: string,
    filtres: FiltresListeFactures,
  ): Promise<{ factures: FactureVue[]; total: number }> {
    const conditions: SQL[] = [eq(factures.utilisateurId, utilisateurId)];
    if (filtres.statut) {
      conditions.push(eq(factures.statut, filtres.statut));
    }
    // Coupée à 100 caractères : un motif LIKE démesuré ralentit la base pour rien.
    const recherche = filtres.recherche.trim().slice(0, 100);
    if (recherche !== "") {
      conditions.push(
        ilike(factures.client, `%${echapperMotifLike(recherche)}%`),
      );
    }
    const filtre = and(...conditions);

    const [lignes, total] = await Promise.all([
      this.db
        .select()
        .from(factures)
        .where(filtre)
        .orderBy(...ORDRE_PAR_TRI[filtres.tri])
        .limit(filtres.taillePage)
        .offset(decalagePourPage(filtres.page, filtres.taillePage)),
      this.db.$count(factures, filtre),
    ]);
    return { factures: lignes, total };
  }

  async inserer(
    utilisateurId: string,
    donnees: { client: string; montantCentimes: number },
  ): Promise<Facture> {
    const [ligne] = await this.db
      .insert(factures)
      .values({ utilisateurId, ...donnees })
      .returning();
    if (!ligne) throw new Error("La base n'a pas renvoyé la facture créée.");
    return new Facture(ligne);
  }
}
```

MariaDB database: `like` instead of `ilike` (MariaDB comparison already ignores case and accents). An insert does not return the created row: `inserer` generates the identifier, then reads the invoice back.

<!-- remplacer-ligne: src/db/factures/facture.repository.ts début: import { and, asc, desc, eq, ilike, type SQL } from "drizzle-orm"; base: mariadb -->
```ts
import { and, asc, desc, eq, like, type SQL } from "drizzle-orm";
```

<!-- remplacer-ligne: src/db/factures/facture.repository.ts début: ilike(factures.client, base: mariadb -->
```ts
        like(factures.client, `%${echapperMotifLike(recherche)}%`),
```

<!-- remplacer: src/db/factures/facture.repository.ts base: mariadb -->
```ts
  async inserer(
    utilisateurId: string,
    donnees: { client: string; montantCentimes: number },
  ): Promise<Facture> {
    const id = crypto.randomUUID();
    await this.db.insert(factures).values({ id, utilisateurId, ...donnees });
    const [ligne] = await this.db
      .select()
      .from(factures)
      .where(eq(factures.id, id));
    if (!ligne) throw new Error("La base n'a pas renvoyé la facture créée.");
    return new Facture(ligne);
  }
```

`implements FactureRepository`: TypeScript checks that the class provides every method of the port.

