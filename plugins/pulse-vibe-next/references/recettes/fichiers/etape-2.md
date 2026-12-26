### 2. Le métier : entité, erreurs, règles et ports

Le métier ne dépend que de `src/core/`. L'entité `Fichier` porte la règle qui la concerne seule : l'envoi reçu correspond-il à l'annonce ? La clé d'objet, calculée à partir de simples valeurs, vit dans une classe de règles. Les deux ports (des `interface`) décrivent ce dont les use-cases ont besoin ; le repository de l'étape 5 et l'adapter de l'étape 6 les implémentent, des doublures en mémoire les remplacent dans les tests.

<!-- fichier: src/core/fichiers/fichier.entity.ts -->
```ts
// src/core/fichiers/fichier.entity.ts
/** Types de fichiers acceptés, avec l'extension donnée à l'objet rangé. */
export const TYPES_AUTORISES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

export type TypeAutorise = keyof typeof TYPES_AUTORISES;

export const TAILLE_MAX = 5 * 1024 * 1024; // 5 Mo

/** « en_attente » : adresse d'envoi donnée ; « envoye » : présence vérifiée dans le stockage. */
export const STATUTS_FICHIER = ["en_attente", "envoye"] as const;
export type StatutFichier = (typeof STATUTS_FICHIER)[number];

/** Ce que le stockage a réellement reçu pour un objet. */
/**
 * Ce que le stockage a reçu. `typeReel` est lu dans les premiers octets du fichier (null : type
 * inconnu) : le type annoncé par le navigateur se choisit librement, pas le contenu.
 */
export type ObjetRecu = {
  taille: number;
  typeMime: string;
  typeReel: string | null;
};

/** Les données d'un fichier : la forme qui traverse les frontières (base, écran). */
export type FichierVue = {
  id: string;
  utilisateurId: string;
  /** Clé de l'objet dans le stockage : « <id utilisateur>/<id fichier>.<extension> ». */
  cle: string;
  nom: string;
  typeMime: string;
  taille: number;
  statut: StatutFichier;
  creeLe: Date;
};

/** Un fichier et sa règle : l'état reste en lecture seule. */
export class Fichier {
  constructor(private readonly donnees: Readonly<FichierVue>) {}

  get id(): string {
    return this.donnees.id;
  }

  get cle(): string {
    return this.donnees.cle;
  }

  /** L'objet reçu par le stockage est celui qui était annoncé : même taille, même type. */
  envoiConforme(recu: ObjetRecu | null): boolean {
    return (
      recu !== null &&
      recu.taille === this.donnees.taille &&
      recu.typeMime === this.donnees.typeMime &&
      recu.typeReel === this.donnees.typeMime
    );
  }

  versVue(): FichierVue {
    return { ...this.donnees };
  }
}
```

<!-- fichier: src/core/fichiers/fichier.errors.ts -->
```ts
// src/core/fichiers/fichier.errors.ts
export type ErreurFichier = "fichier-introuvable" | "envoi-incomplet";
```

<!-- fichier: src/core/fichiers/fichier.rules.ts -->
```ts
// src/core/fichiers/fichier.rules.ts
import { TYPES_AUTORISES, type TypeAutorise } from "./fichier.entity";

/** Les règles de la clé d'objet : elles portent sur des valeurs, pas sur une seule entité. */
export class ReglesFichier {
  // La clé ne reprend jamais le nom donné par la personne : pas de caractère piégé, pas de collision.
  construireCle(
    utilisateurId: string,
    idFichier: string,
    typeMime: TypeAutorise,
  ): string {
    return `${utilisateurId}/${idFichier}.${TYPES_AUTORISES[typeMime]}`;
  }

  appartientA(cle: string, utilisateurId: string): boolean {
    return cle.startsWith(`${utilisateurId}/`);
  }
}
```

<!-- fichier: src/core/fichiers/fichier-repository.port.ts -->
```ts
// src/core/fichiers/fichier-repository.port.ts
import type { Fichier, TypeAutorise } from "./fichier.entity";

/** Ce dont les use-cases ont besoin pour ranger les fichiers en base (patron Repository). Chaque méthode filtre par propriétaire. */
export interface FichierRepository {
  reserver(donnees: {
    id: string;
    utilisateurId: string;
    cle: string;
    nom: string;
    typeMime: TypeAutorise;
    taille: number;
  }): Promise<void>;
  trouver(id: string, utilisateurId: string): Promise<Fichier | null>;
  marquerEnvoye(id: string, utilisateurId: string): Promise<void>;
  /** Supprime la ligne et rend sa clé d'objet ; null si elle n'existe pas ou appartient à quelqu'un d'autre. */
  supprimer(id: string, utilisateurId: string): Promise<{ cle: string } | null>;
}
```

<!-- fichier: src/core/fichiers/stockage-fichiers.port.ts -->
```ts
// src/core/fichiers/stockage-fichiers.port.ts
import type { ObjetRecu } from "./fichier.entity";

/** Le stockage des objets (service S3 ou dossier du serveur). L'adapter `storage` l'implémente ; un test passe une doublure. */
export interface StockageFichiers {
  /** Adresse d'envoi courte, pour ce type exact et cette taille exacte. */
  adresseEnvoi(params: {
    cle: string;
    typeMime: string;
    taille: number;
  }): Promise<string>;
  /** Adresse de lecture courte, téléchargement sous le nom d'origine. */
  adresseLecture(params: { cle: string; nom: string }): Promise<string>;
  /** Ce que le stockage a réellement reçu (null si rien). */
  lireObjet(cle: string): Promise<ObjetRecu | null>;
  supprimerObjet(cle: string): Promise<void>;
}
```
