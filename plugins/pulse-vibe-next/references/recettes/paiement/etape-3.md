### 3. The use cases

`OuvrirPaiement` combines the database and Stripe (two ports) and prevents paying twice: an offer already paid is refused, a payment page still open is returned as is (two tabs, a double click). For an offer bought several times (credits), remove the `deja-payee` refusal.

`ConfirmerPaiement` holds the rule "only a collected payment counts".

Each is a use case (architecture.md §5, point 2): a class that receives its dependencies (interfaces) through the constructor and exposes `executer`. The atomic part of the confirmation (recording the event and moving the order to `payee` together) stays in the repository, because one transaction must wrap both writes.

<!-- fichier: src/core/paiement/use-cases/ouvrir-paiement.use-case.ts -->
```ts
// src/core/paiement/use-cases/ouvrir-paiement.use-case.ts
import { echec, ok, type Result } from "@src/core/shared/result";
import type { Offre } from "../commande.entity";
import type { CommandeRepository } from "../commande-repository.port";
import type { RefusPaiement } from "../paiement.errors";
import type { PasserellePaiement } from "../passerelle-paiement.port";

/**
 * Crée la commande « en_attente », ouvre la page de paiement, puis relie les deux. Une offre déjà
 * payée est refusée ; une page de paiement encore ouverte est rendue au lieu d'en ouvrir une seconde.
 */
export class OuvrirPaiement {
  constructor(
    private readonly commandes: CommandeRepository,
    private readonly paiement: PasserellePaiement,
  ) {}

  async executer(entree: {
    utilisateurId: string;
    offre: Offre;
    urlSucces: string;
    urlAnnulation: string;
  }): Promise<Result<{ url: string }, RefusPaiement>> {
    const etat = await this.commandes.etatPourOffre(
      entree.utilisateurId,
      entree.offre.libelle,
    );
    if (etat.dejaPayee) return echec("deja-payee");
    if (etat.sessionEnAttente) {
      const url = await this.paiement.sessionOuverte(etat.sessionEnAttente);
      if (url) return ok({ url });
    }
    const commande = await this.commandes.creer({
      utilisateurId: entree.utilisateurId,
      offre: entree.offre,
    });
    const session = await this.paiement.creerSession({
      commandeId: commande.id,
      offre: entree.offre,
      urlSucces: entree.urlSucces,
      urlAnnulation: entree.urlAnnulation,
    });
    await this.commandes.attacherSession(
      commande.id,
      entree.utilisateurId,
      session.id,
    );
    return ok({ url: session.url });
  }
}
```

<!-- fichier: src/core/paiement/use-cases/confirmer-paiement.use-case.ts -->
```ts
// src/core/paiement/use-cases/confirmer-paiement.use-case.ts
import type {
  EvenementPaiement,
  ResultatConfirmation,
} from "../commande.entity";
import type { CommandeRepository } from "../commande-repository.port";

/** Seul un paiement réellement encaissé compte ; chaque événement n'est traité qu'une fois. */
export class ConfirmerPaiement {
  constructor(private readonly commandes: CommandeRepository) {}

  async executer(evenement: EvenementPaiement): Promise<ResultatConfirmation> {
    if (!evenement.confirmation) return "ignore";
    return this.commandes.enregistrerConfirmation({
      evenementId: evenement.id,
      type: evenement.type,
      ...evenement.confirmation,
    });
  }
}
```
