### 1. The business core: entity, errors, rules

The core imports only `src/core/`. Statuses and sorts live there: the table, the repository and the screen read them in one place (Biome refuses an import of the feature's `constants/` in `src/db/`). The class `Facture` receives read-only data; `versVue()` returns it as a plain object (`FactureVue`), the shape passed to the database and the screen. The amount rule applies to an input, not to an invoice: it lives in a rules class (`ReglesMontantFacture`).

<!-- fichier: src/core/factures/facture.entity.ts -->
```ts
// src/core/factures/facture.entity.ts
export const STATUTS_FACTURE = ["brouillon", "envoyee", "payee"] as const;
export type StatutFacture = (typeof STATUTS_FACTURE)[number];

/** Ordres possibles de la liste : par date de création ou par montant. */
export const TRIS_FACTURES = [
  "recentes",
  "anciennes",
  "montant-desc",
  "montant-asc",
] as const;
export type TriFactures = (typeof TRIS_FACTURES)[number];

/** Les données d'une facture : la forme qui traverse les frontières (base, écran). */
export type FactureVue = {
  id: string;
  utilisateurId: string;
  client: string;
  montantCentimes: number;
  statut: StatutFacture;
  creeLe: Date;
};

/** Une facture et ses règles : l'état reste en lecture seule, chaque règle est une méthode. */
export class Facture {
  constructor(private readonly donnees: Readonly<FactureVue>) {
    if (donnees.montantCentimes <= 0) {
      throw new RangeError("Le montant d'une facture est positif.");
    }
  }

  get id(): string {
    return this.donnees.id;
  }

  get estPayee(): boolean {
    return this.donnees.statut === "payee";
  }

  versVue(): FactureVue {
    return { ...this.donnees };
  }
}
```

<!-- fichier: src/core/factures/facture.errors.ts -->
```ts
// src/core/factures/facture.errors.ts
export type ErreurFacture = "montant-invalide";
```

<!-- fichier: src/core/factures/facture.rules.ts -->
```ts
// src/core/factures/facture.rules.ts
import { echec, ok, type Result } from "@src/core/shared/result";
import type { ErreurFacture } from "./facture.errors";

/** Format accepté pour un montant saisi en euros : 120 ; 120,5 ; 120.50. */
export const FORMAT_MONTANT = /^\d{1,7}([.,]\d{1,2})?$/;

/** Les règles du montant d'une facture : elles portent sur une saisie, pas sur une facture déjà créée. */
export class ReglesMontantFacture {
  /** Convertit un montant saisi en euros (« 120,50 ») en centimes entiers (12050), sans calcul à virgule. */
  eurosEnCentimes(saisie: string): number {
    const valeur = saisie.trim();
    if (!FORMAT_MONTANT.test(valeur)) return Number.NaN;
    const [euros, decimales = ""] = valeur.split(/[.,]/);
    return Number(euros) * 100 + Number(decimales.padEnd(2, "0"));
  }

  /** Règle du montant : une saisie au bon format, supérieure à 0 €. */
  montantEnCentimes(saisie: string): Result<number, ErreurFacture> {
    const centimes = this.eurosEnCentimes(saisie);
    return centimes > 0 ? ok(centimes) : echec("montant-invalide");
  }
}
```

