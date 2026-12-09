### 3. Les use-cases

`OuvrirPaiement` combine la base et Stripe (deux ports) et refuse de faire payer deux fois : une offre déjà payée est refusée, une page de paiement encore ouverte est rendue telle quelle (deux onglets, un double clic). Pour une offre qui s'achète plusieurs fois (des crédits), retirez le refus `deja-payee`. `OuvrirPaiement` et `ConfirmerPaiement` garde la règle « seul un paiement encaissé compte » : les deux passent par un use-case, une classe qui reçoit ses dépendances (des interfaces) par le constructeur et expose `executer` (architecture.md §5, point 2). La partie atomique de la confirmation (noter l'événement et passer la commande en `payee` d'un seul bloc) reste dans le repository, car une transaction doit envelopper les deux écritures.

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
