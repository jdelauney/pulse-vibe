### 5. The repository

`DrizzleCommandeRepository` implements the port `CommandeRepository`. Every query on a user's order starts with the **ownership condition** (`utilisateurId`, from the session). The database arrives through the constructor: `getDb()` in the application, `creerBaseDeTest()` in the tests. The method called by a use case (`creer`) returns the entity `Commande`; the read that serves only the screen (`trouverParSession`) returns plain data (`CommandeAffichee`).

<!-- fichier: src/db/paiement/commande.repository.ts -->
```ts
// src/db/paiement/commande.repository.ts
import "server-only";
import {
  Commande,
  type CommandeAffichee,
  type EtatOffre,
  type Offre,
  type ResultatConfirmation,
} from "@src/core/paiement/commande.entity";
import type { CommandeRepository } from "@src/core/paiement/commande-repository.port";
import type { Db } from "@src/db/db-client";
import { and, desc, eq } from "drizzle-orm";
import { commande } from "./commande.table";
import { evenementStripe } from "./evenement-stripe.table";

/** Le stockage des commandes dans la base (Drizzle) : implémente le port du métier. */
export class DrizzleCommandeRepository implements CommandeRepository {
  constructor(private readonly db: Db) {}

  async etatPourOffre(
    utilisateurId: string,
    libelle: string,
  ): Promise<EtatOffre> {
    const lignes = await this.db
      .select({ statut: commande.statut, sessionId: commande.stripeSessionId })
      .from(commande)
      .where(
        and(
          eq(commande.utilisateurId, utilisateurId),
          eq(commande.libelle, libelle),
        ),
      )
      .orderBy(desc(commande.creeLe));
    return {
      dejaPayee: lignes.some((ligne) => ligne.statut === "payee"),
      sessionEnAttente:
        lignes.find((ligne) => ligne.statut === "en_attente" && ligne.sessionId)
          ?.sessionId ?? null,
    };
  }

  async creer(donnees: {
    utilisateurId: string;
    offre: Offre;
  }): Promise<Commande> {
    const [ligne] = await this.db
      .insert(commande)
      .values({
        utilisateurId: donnees.utilisateurId,
        libelle: donnees.offre.libelle,
        montantCentimes: donnees.offre.montantCentimes,
        devise: donnees.offre.devise,
      })
      .returning();
    return new Commande({
      id: ligne.id,
      utilisateurId: ligne.utilisateurId,
      libelle: ligne.libelle,
      montantCentimes: ligne.montantCentimes,
      devise: ligne.devise,
      statut: ligne.statut,
    });
  }

  async attacherSession(
    id: string,
    utilisateurId: string,
    sessionId: string,
  ): Promise<void> {
    await this.db
      .update(commande)
      .set({ stripeSessionId: sessionId })
      .where(
        and(eq(commande.id, id), eq(commande.utilisateurId, utilisateurId)),
      );
  }

  // Un seul bloc : l'événement est noté et la commande mise à jour, ou rien du tout.
  async enregistrerConfirmation(confirmation: {
    evenementId: string;
    type: string;
    commandeId: string;
    montantCentimes: number;
    devise: string;
  }): Promise<ResultatConfirmation> {
    return this.db.transaction(async (tx) => {
      const nouveau = await tx
        .insert(evenementStripe)
        .values({ id: confirmation.evenementId, type: confirmation.type })
        .onConflictDoNothing()
        .returning({ id: evenementStripe.id });
      if (nouveau.length === 0) {
        return "deja_traite";
      }
      // Seule une commande « en_attente », au montant et dans la devise payés, passe « payee ».
      const misesAJour = await tx
        .update(commande)
        .set({ statut: "payee", payeeLe: new Date() })
        .where(
          and(
            eq(commande.id, confirmation.commandeId),
            eq(commande.statut, "en_attente"),
            eq(commande.montantCentimes, confirmation.montantCentimes),
            eq(commande.devise, confirmation.devise),
          ),
        )
        .returning({ id: commande.id });
      return misesAJour.length > 0 ? "payee" : "ignore";
    });
  }

  /** La commande de cette personne pour cette session de paiement, ou null. */
  async trouverParSession(
    sessionId: string,
    utilisateurId: string,
  ): Promise<CommandeAffichee | null> {
    const [ligne] = await this.db
      .select({
        libelle: commande.libelle,
        statut: commande.statut,
        montantCentimes: commande.montantCentimes,
      })
      .from(commande)
      .where(
        and(
          eq(commande.stripeSessionId, sessionId),
          eq(commande.utilisateurId, utilisateurId),
        ),
      );
    return ligne ?? null;
  }
}
```

MariaDB database: a write does not return its rows. `creer` generates the identifier, then reads the order back; `enregistrerConfirmation` records the event with `INSERT IGNORE` (an event already recorded is ignored) and counts the affected rows (`affectedRows`).

<!-- remplacer: src/db/paiement/commande.repository.ts base: mariadb -->
```ts
  async creer(donnees: {
    utilisateurId: string;
    offre: Offre;
  }): Promise<Commande> {
    const id = crypto.randomUUID();
    await this.db.insert(commande).values({
      id,
      utilisateurId: donnees.utilisateurId,
      libelle: donnees.offre.libelle,
      montantCentimes: donnees.offre.montantCentimes,
      devise: donnees.offre.devise,
    });
    const [ligne] = await this.db
      .select()
      .from(commande)
      .where(eq(commande.id, id));
    if (!ligne) throw new Error("La base n'a pas renvoyé la commande créée.");
    return new Commande({
      id: ligne.id,
      utilisateurId: ligne.utilisateurId,
      libelle: ligne.libelle,
      montantCentimes: ligne.montantCentimes,
      devise: ligne.devise,
      statut: ligne.statut,
    });
  }
```

<!-- remplacer: src/db/paiement/commande.repository.ts base: mariadb -->
```ts
  async enregistrerConfirmation(confirmation: {
    evenementId: string;
    type: string;
    commandeId: string;
    montantCentimes: number;
    devise: string;
  }): Promise<ResultatConfirmation> {
    return this.db.transaction(async (tx) => {
      const [nouveau] = await tx
        .insert(evenementStripe)
        .ignore()
        .values({ id: confirmation.evenementId, type: confirmation.type });
      if (nouveau.affectedRows === 0) {
        return "deja_traite";
      }
      // Seule une commande « en_attente », au montant et dans la devise payés, passe « payee ».
      const [misesAJour] = await tx
        .update(commande)
        .set({ statut: "payee", payeeLe: new Date() })
        .where(
          and(
            eq(commande.id, confirmation.commandeId),
            eq(commande.statut, "en_attente"),
            eq(commande.montantCentimes, confirmation.montantCentimes),
            eq(commande.devise, confirmation.devise),
          ),
        );
      return misesAJour.affectedRows > 0 ? "payee" : "ignore";
    });
  }
```
