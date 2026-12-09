### 1. Le métier : jeton, durée, création d'un partage

Le lien contient un **jeton** de 128 bits tiré au hasard : impossible à deviner, même avec des millions d'essais. La base garde seulement son **empreinte** (SHA-256) : une copie de la base ne donne aucun lien valable. Le jeton se montre une seule fois, à la création ; la personne le copie et l'envoie.

Le jeton et son empreinte passent par Web Crypto (`crypto.getRandomValues`, `crypto.subtle`), présent dans Node et dans le navigateur : le métier ne dépend d'aucun paquet.

<!-- fichier: src/core/partages/jeton-de-partage.ts -->
```ts
// src/core/partages/jeton-de-partage.ts
/** 16 octets = 128 bits : un jeton qui ne se devine pas. */
const OCTETS = 16;
/** 16 octets en base64url sans « = » : 22 caractères. */
const FORME = /^[A-Za-z0-9_-]{22}$/;

/** Un nouveau jeton, à montrer une seule fois à la personne qui partage. */
export function nouveauJeton(): string {
  const octets = crypto.getRandomValues(new Uint8Array(OCTETS));
  return btoa(String.fromCharCode(...octets))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Vrai si le texte a la forme d'un jeton : une autre forme n'interroge pas la base. */
export function formeDeJeton(texte: string): boolean {
  return FORME.test(texte);
}

/** L'empreinte SHA-256 du jeton, en hexadécimal : seule elle est gardée en base. */
export async function empreinteDuJeton(jeton: string): Promise<string> {
  const octets = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(jeton),
  );
  return Array.from(new Uint8Array(octets), (o) =>
    o.toString(16).padStart(2, "0"),
  ).join("");
}
```

La durée se choisit à la création : 7 jours, 30 jours ou sans limite. Un lien sans limite reste valable jusqu'à sa révocation.

<!-- fichier: src/core/partages/partage.entity.ts -->
```ts
// src/core/partages/partage.entity.ts
import type { StatutFacture } from "@src/core/factures/facture.entity";

export const DUREES_PARTAGE = ["7-jours", "30-jours", "sans-limite"] as const;
export type DureePartage = (typeof DUREES_PARTAGE)[number];

const JOURS: Record<DureePartage, number | null> = {
  "7-jours": 7,
  "30-jours": 30,
  "sans-limite": null,
};

/** La date de fin d'un lien créé maintenant, ou null pour un lien sans limite. */
export function expirationPour(
  duree: DureePartage,
  maintenant: Date,
): Date | null {
  const jours = JOURS[duree];
  return jours === null
    ? null
    : new Date(maintenant.getTime() + jours * 24 * 60 * 60 * 1000);
}

/** Un lien ouvert, vu par sa propriétaire (jamais son jeton, que la base ne connaît pas). */
export type PartageVue = {
  id: string;
  factureId: string;
  creeLe: Date;
  expireLe: Date | null;
};

/** Ce que voit la personne qui ouvre le lien : seulement ce qui est partagé, sans identifiant. */
export type FacturePartagee = {
  client: string;
  montantCentimes: number;
  statut: StatutFacture;
  creeLe: Date;
};
```

<!-- fichier: src/core/partages/partage-repository.port.ts -->
```ts
// src/core/partages/partage-repository.port.ts
import type { PartageVue } from "./partage.entity";

/** Ce dont le use-case a besoin pour enregistrer un partage. */
export interface PartageRepository {
  /** Enregistre le partage si la facture appartient à la personne ; null sinon. */
  creer(donnees: {
    utilisateurId: string;
    factureId: string;
    empreinte: string;
    creeLe: Date;
    expireLe: Date | null;
  }): Promise<PartageVue | null>;
}
```

Le use-case tire le jeton, passe seulement son empreinte au stockage, et rend le jeton à l'action, qui en fait le lien.

<!-- fichier: src/core/partages/use-cases/creer-partage.use-case.ts -->
```ts
// src/core/partages/use-cases/creer-partage.use-case.ts
import { echec, ok, type Result } from "@src/core/shared/result";
import { empreinteDuJeton, nouveauJeton } from "../jeton-de-partage";
import {
  type DureePartage,
  expirationPour,
  type PartageVue,
} from "../partage.entity";
import type { PartageRepository } from "../partage-repository.port";

export type ErreurPartage = "facture-introuvable";

export class CreerPartage {
  constructor(private readonly partages: PartageRepository) {}

  async executer(demande: {
    utilisateurId: string;
    factureId: string;
    duree: DureePartage;
    maintenant?: Date;
  }): Promise<Result<{ jeton: string; partage: PartageVue }, ErreurPartage>> {
    const maintenant = demande.maintenant ?? new Date();
    const jeton = nouveauJeton();
    const partage = await this.partages.creer({
      utilisateurId: demande.utilisateurId,
      factureId: demande.factureId,
      empreinte: await empreinteDuJeton(jeton),
      creeLe: maintenant,
      expireLe: expirationPour(demande.duree, maintenant),
    });
    // Facture inconnue ou d'une autre personne : la même réponse, rien n'est révélé.
    if (!partage) return echec("facture-introuvable");
    return ok({ jeton, partage });
  }
}
```
