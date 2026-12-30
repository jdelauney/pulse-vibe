### 2. The pure functions and the in-memory limiter

The pure functions (write the message, short fingerprint of an identifier for the log, key of an email address; the IP address is read with the skeleton's `ipDuClient`) stay functions: without state or business rule, they live in `src/lib/helpers/limite/`. The in-memory limiter is a class that keeps its counters; it serves tests and local development.

<!-- fichier: src/lib/helpers/limite/ip-et-message.ts -->
```ts
// src/lib/helpers/limite/ip-et-message.ts
// Fonctions pures de la limite de requêtes, testées en unitaire.
// L'adresse IP du visiteur se lit avec ipDuClient (src/lib/securite/ip-du-client.ts, squelette).
import { createHash } from "node:crypto";

export function messageLimite(reset: number, maintenant: number): string {
  const minutes = Math.max(1, Math.ceil((reset - maintenant) / 60_000));
  return `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`;
}

/** Empreinte courte d'un identifiant (adresse IP, compte) pour le journal : relie les refus d'une même source sans l'écrire en clair. */
export function empreinteCourte(identifiant: string): string {
  return createHash("sha256").update(identifiant).digest("hex").slice(0, 12);
}

/** Clé d'une limite par adresse e-mail : son empreinte, la même quelle que soit la casse ; jamais l'adresse en clair dans les compteurs. */
export function cleDAdresse(adresse: string): string {
  return `adresse:${empreinteCourte(adresse.trim().toLowerCase())}`;
}
```

<!-- fichier: src/lib/helpers/limite/limiteur-memoire.ts -->
```ts
// src/lib/helpers/limite/limiteur-memoire.ts
// Limiteur en mémoire, pour les tests et le développement local. Sur Vercel, chaque instance
// garde ses propres compteurs : en ligne, utilisez la base (par défaut) ou Redis.
import type {
  Limiteur,
  RegleLimite,
  ResultatLimite,
} from "@src/core/shared/limiteur.port";

const TAILLE_AVANT_MENAGE = 10_000;

/** Limiteur qui compte dans la mémoire de l'instance (patron Strategy : une façon de compter parmi trois). */
export class LimiteurMemoire implements Limiteur {
  private readonly compteurs = new Map<
    string,
    { compte: number; debut: number }
  >();

  async verifier(
    cle: string,
    { nombre, fenetreMs }: RegleLimite,
    maintenant: number,
  ): Promise<ResultatLimite> {
    if (this.compteurs.size > TAILLE_AVANT_MENAGE) {
      this.effacerEcoules(maintenant - fenetreMs);
    }
    const actuel = this.compteurs.get(cle);
    const suivant =
      !actuel || actuel.debut <= maintenant - fenetreMs
        ? { compte: 1, debut: maintenant }
        : { compte: actuel.compte + 1, debut: actuel.debut };
    this.compteurs.set(cle, suivant);
    return {
      accepte: suivant.compte <= nombre,
      reset: suivant.debut + fenetreMs,
    };
  }

  private effacerEcoules(finDeFenetrePrecedente: number): void {
    for (const [cle, valeur] of this.compteurs) {
      if (valeur.debut <= finDeFenetrePrecedente) this.compteurs.delete(cle);
    }
  }
}
```

