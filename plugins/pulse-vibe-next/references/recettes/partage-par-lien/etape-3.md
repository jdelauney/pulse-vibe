### 3. Le repository

Le repository porte toute la lecture et l'écriture des liens. Deux conditions reviennent partout :

- **la propriété** : la personne connectée ne crée, ne voit et ne révoque que les liens de ses propres factures (`utilisateurId` vient de la session) ;
- **l'ouverture** : un lien compte seulement s'il n'est ni révoqué ni expiré, vérifié par la base à chaque lecture. Une révocation vaut donc tout de suite, sans cache à vider.

La lecture publique (`lireFacturePartagee`) cherche par empreinte et rend seulement les champs partagés : ni identifiant de facture, ni propriétaire.

<!-- fichier: src/db/partages/partage.repository.ts -->
```ts
// src/db/partages/partage.repository.ts
import "server-only";
import type {
  FacturePartagee,
  PartageVue,
} from "@src/core/partages/partage.entity";
import type { PartageRepository } from "@src/core/partages/partage-repository.port";
import type { Db } from "@src/db/db-client";
import { factures } from "@src/db/factures/facture.table";
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { partages } from "./partage.table";

/** Un lien ni révoqué ni expiré à cet instant. */
function ouvert(maintenant: Date) {
  return and(
    isNull(partages.revoqueLe),
    or(isNull(partages.expireLe), gt(partages.expireLe, maintenant)),
  );
}

/** Le stockage des liens de partage (Drizzle) : implémente le port du métier. */
export class DrizzlePartageRepository implements PartageRepository {
  constructor(private readonly db: Db) {}

  /** Le client d'une facture de la personne, ou null (facture inconnue ou d'une autre personne). */
  async factureDe(
    utilisateurId: string,
    factureId: string,
  ): Promise<{ client: string } | null> {
    const [ligne] = await this.db
      .select({ client: factures.client })
      .from(factures)
      .where(
        and(
          eq(factures.id, factureId),
          eq(factures.utilisateurId, utilisateurId),
        ),
      )
      .limit(1);
    return ligne ?? null;
  }

  async creer(donnees: {
    utilisateurId: string;
    factureId: string;
    empreinte: string;
    creeLe: Date;
    expireLe: Date | null;
  }): Promise<PartageVue | null> {
    const facture = await this.factureDe(
      donnees.utilisateurId,
      donnees.factureId,
    );
    if (!facture) return null;
    const id = crypto.randomUUID();
    await this.db.insert(partages).values({ id, ...donnees });
    return {
      id,
      factureId: donnees.factureId,
      creeLe: donnees.creeLe,
      expireLe: donnees.expireLe,
    };
  }

  /** Les liens encore ouverts d'une facture de la personne, les plus récents d'abord. */
  async listerOuverts(
    utilisateurId: string,
    factureId: string,
    maintenant: Date,
  ): Promise<PartageVue[]> {
    return this.db
      .select({
        id: partages.id,
        factureId: partages.factureId,
        creeLe: partages.creeLe,
        expireLe: partages.expireLe,
      })
      .from(partages)
      .where(
        and(
          eq(partages.utilisateurId, utilisateurId),
          eq(partages.factureId, factureId),
          ouvert(maintenant),
        ),
      )
      .orderBy(desc(partages.creeLe), desc(partages.id));
  }

  /** Ferme un lien de la personne ; sans effet sur le lien d'une autre personne ou déjà fermé. */
  async revoquer(
    utilisateurId: string,
    partageId: string,
    maintenant: Date,
  ): Promise<void> {
    await this.db
      .update(partages)
      .set({ revoqueLe: maintenant })
      .where(
        and(
          eq(partages.id, partageId),
          eq(partages.utilisateurId, utilisateurId),
          isNull(partages.revoqueLe),
        ),
      );
  }

  /** La facture d'un lien ouvert, ou null : inconnu, révoqué et expiré se ressemblent. */
  async lireFacturePartagee(
    empreinte: string,
    maintenant: Date,
  ): Promise<FacturePartagee | null> {
    const [ligne] = await this.db
      .select({
        client: factures.client,
        montantCentimes: factures.montantCentimes,
        statut: factures.statut,
        creeLe: factures.creeLe,
      })
      .from(partages)
      .innerJoin(
        factures,
        and(
          eq(factures.id, partages.factureId),
          eq(factures.utilisateurId, partages.utilisateurId),
        ),
      )
      .where(and(eq(partages.empreinte, empreinte), ouvert(maintenant)))
      .limit(1);
    return ligne ?? null;
  }
}
```
