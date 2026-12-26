### 3. Les use-cases

Chaque écriture combine la base et le stockage : elle passe par un use-case, une classe qui reçoit ses deux ports par le constructeur (architecture.md §5, point 2). Les lectures vont directement au repository (étape 8).

<!-- fichier: src/core/fichiers/use-cases/preparer-envoi.use-case.ts -->
```ts
// src/core/fichiers/use-cases/preparer-envoi.use-case.ts
import type { TypeAutorise } from "../fichier.entity";
import { ReglesFichier } from "../fichier.rules";
import type { FichierRepository } from "../fichier-repository.port";
import type { StockageFichiers } from "../stockage-fichiers.port";

/** Réserve une ligne « en_attente », puis signe une adresse d'envoi courte pour cette clé. */
export class PreparerEnvoi {
  private readonly regles = new ReglesFichier();

  constructor(
    private readonly fichiers: FichierRepository,
    private readonly stockage: StockageFichiers,
  ) {}

  async executer(entree: {
    id: string;
    utilisateurId: string;
    nom: string;
    typeMime: TypeAutorise;
    taille: number;
  }): Promise<{ id: string; adresse: string }> {
    const cle = this.regles.construireCle(
      entree.utilisateurId,
      entree.id,
      entree.typeMime,
    );
    await this.fichiers.reserver({ ...entree, cle });
    const adresse = await this.stockage.adresseEnvoi({
      cle,
      typeMime: entree.typeMime,
      taille: entree.taille,
    });
    return { id: entree.id, adresse };
  }
}
```

`ConfirmerEnvoi` garde la sécurité du parcours : si l'objet diffère de l'annonce (taille, type), il est effacé avec sa ligne ; s'il n'est jamais arrivé, sa ligne est effacée.

<!-- fichier: src/core/fichiers/use-cases/confirmer-envoi.use-case.ts -->
```ts
// src/core/fichiers/use-cases/confirmer-envoi.use-case.ts
import { echec, ok, type Result } from "@src/core/shared/result";
import type { ErreurFichier } from "../fichier.errors";
import type { FichierRepository } from "../fichier-repository.port";
import type { StockageFichiers } from "../stockage-fichiers.port";

/** Compare ce que le stockage a reçu à ce qui était annoncé : conforme, la ligne passe à « envoye » ; sinon tout est effacé. */
export class ConfirmerEnvoi {
  constructor(
    private readonly fichiers: FichierRepository,
    private readonly stockage: StockageFichiers,
  ) {}

  async executer(entree: {
    id: string;
    utilisateurId: string;
  }): Promise<Result<{ id: string }, ErreurFichier>> {
    const fichier = await this.fichiers.trouver(
      entree.id,
      entree.utilisateurId,
    );
    if (!fichier) return echec("fichier-introuvable");

    const recu = await this.stockage.lireObjet(fichier.cle);
    if (!fichier.envoiConforme(recu)) {
      if (recu) await this.stockage.supprimerObjet(fichier.cle);
      await this.fichiers.supprimer(fichier.id, entree.utilisateurId);
      return echec("envoi-incomplet");
    }

    await this.fichiers.marquerEnvoye(fichier.id, entree.utilisateurId);
    return ok({ id: fichier.id });
  }
}
```

<!-- fichier: src/core/fichiers/use-cases/supprimer-fichier.use-case.ts -->
```ts
// src/core/fichiers/use-cases/supprimer-fichier.use-case.ts
import { echec, ok, type Result } from "@src/core/shared/result";
import type { ErreurFichier } from "../fichier.errors";
import type { FichierRepository } from "../fichier-repository.port";
import type { StockageFichiers } from "../stockage-fichiers.port";

/** Supprime la ligne de la propriétaire, puis l'objet rangé dans le stockage. */
export class SupprimerFichier {
  constructor(
    private readonly fichiers: FichierRepository,
    private readonly stockage: StockageFichiers,
  ) {}

  async executer(entree: {
    id: string;
    utilisateurId: string;
  }): Promise<Result<void, ErreurFichier>> {
    const ligne = await this.fichiers.supprimer(
      entree.id,
      entree.utilisateurId,
    );
    if (!ligne) return echec("fichier-introuvable");
    await this.stockage.supprimerObjet(ligne.cle);
    return ok(undefined);
  }
}
```
