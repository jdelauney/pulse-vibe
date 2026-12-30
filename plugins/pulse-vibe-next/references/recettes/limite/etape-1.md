### 1. The limiters' contract

Three limiters can count: the database (default), Redis (option) and memory (tests). They are three interchangeable classes (Strategy pattern) implementing the same interface, placed in `src/core/shared/`: the guard of step 6 uses them without knowing which one is chosen.

<!-- fichier: src/core/shared/limiteur.port.ts -->
```ts
// src/core/shared/limiteur.port.ts
// Contrat commun des limiteurs de requêtes : base (Neon), Redis (Upstash) ou mémoire (patron Strategy).

export type RegleLimite = { nombre: number; fenetreMs: number };

/** `reset` : instant (en millisecondes) où la fenêtre se termine. */
export type ResultatLimite = { accepte: boolean; reset: number };

export interface Limiteur {
  /** Compte une tentative pour `cle` et dit si elle reste dans la règle. */
  verifier(
    cle: string,
    regle: RegleLimite,
    maintenant: number,
  ): Promise<ResultatLimite>;
}
```

