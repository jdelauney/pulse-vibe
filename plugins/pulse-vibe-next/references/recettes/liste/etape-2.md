### 2. The use case « créer une facture »

Creating an invoice applies a business rule (positive amount), so the write goes through a use case (architecture.md §5, point 2): a class that receives its repository through the constructor. The port, an interface, describes only what the use case needs; the repository of step 5 implements it.

<!-- fichier: src/core/factures/facture-repository.port.ts -->
```ts
// src/core/factures/facture-repository.port.ts
import type { Facture } from "./facture.entity";

/** Ce que le métier attend du stockage des factures (patron Repository). */
export interface FactureRepository {
  inserer(
    utilisateurId: string,
    donnees: { client: string; montantCentimes: number },
  ): Promise<Facture>;
}
```

<!-- fichier: src/core/factures/use-cases/creer-facture.use-case.ts -->
```ts
// src/core/factures/use-cases/creer-facture.use-case.ts
import { ok, type Result } from "@src/core/shared/result";
import type { ErreurFacture } from "../facture.errors";
import { ReglesMontantFacture } from "../facture.rules";
import type { FactureRepository } from "../facture-repository.port";

/** Créer une facture : reçoit son stockage par le constructeur (inversion de dépendance). */
export class CreerFacture {
  private readonly regles = new ReglesMontantFacture();

  constructor(private readonly factures: FactureRepository) {}

  async executer(entree: {
    utilisateurId: string;
    client: string;
    montant: string;
  }): Promise<Result<{ id: string }, ErreurFacture>> {
    const montant = this.regles.montantEnCentimes(entree.montant);
    if (!montant.ok) return montant;
    const facture = await this.factures.inserer(entree.utilisateurId, {
      client: entree.client,
      montantCentimes: montant.valeur,
    });
    return ok({ id: facture.id });
  }
}
```

The Zod schema of step 6 applies the same rule in the browser; the use case guarantees it for every entry point (action, import, webhook).

