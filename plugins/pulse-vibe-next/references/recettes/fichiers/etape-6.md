### 6. The S3 adapter

For `s3` storage (always on Vercel). `dossier` storage (docker, server): follow the "Server folder" step instead.

In `src/adapters/storage/`, the `StockageS3Adapter` class implements the `StockageFichiers` port (Adapter pattern) and receives its configuration through the constructor (the actions and the Route Handler pass it the `env` object). It talks to any S3-compatible service: service address (`S3_ENDPOINT`), region and address style come from the variables. Any SDK failure becomes an `ErreurService("stockage", …)`. Its message contains neither secret nor object key (the key starts with a person's identifier). Its `cause` keeps only three technical fields (`name`, `Code`, HTTP code), read one by one, never the original error text (architecture.md §8). `safe-action` logs and shows a generic message; the Route Handler of step 9 uses `reponseErreur()`.

<!-- fichier: src/adapters/storage/storage.adapter.ts stockage: s3 -->
```ts
// src/adapters/storage/storage.adapter.ts
import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { ObjetRecu } from "@src/core/fichiers/fichier.entity";
import type { StockageFichiers } from "@src/core/fichiers/stockage-fichiers.port";
import { ErreurService } from "@src/lib/errors/erreur-service";
import { OCTETS_DE_SIGNATURE, typeReel } from "@src/lib/securite/type-reel";

const DUREE_ADRESSE_SECONDES = 5 * 60;

/** Ce que l'adapter lit de la configuration : l'objet `env` du squelette convient tel quel. */
export type ConfigurationS3 = {
  S3_ENDPOINT: string;
  S3_REGION: string;
  S3_BUCKET: string;
  S3_ACCESS_KEY_ID: string;
  S3_SECRET_ACCESS_KEY: string;
  S3_FORCE_PATH_STYLE: boolean;
};

/**
 * Champs techniques de l'erreur du SDK, sans son texte : le texte peut citer une clé d'objet,
 * qui commence par l'identifiant d'une personne.
 */
function causeTechnique(erreur: unknown) {
  const brute = (erreur ?? {}) as Record<string, unknown>;
  const meta = (brute.$metadata ?? {}) as Record<string, unknown>;
  const texte = (v: unknown) => (typeof v === "string" ? v : undefined);
  return {
    name: texte(brute.name),
    code: texte(brute.Code),
    httpStatusCode:
      typeof meta.httpStatusCode === "number" ? meta.httpStatusCode : undefined,
  };
}

function panneDeStockage(erreur: unknown): ErreurService {
  return new ErreurService("stockage", "Le stockage des fichiers a échoué", {
    cause: causeTechnique(erreur),
  });
}

/**
 * La seule porte de sortie vers le service S3 (bucket privé), patron Adapter : elle traduit le SDK
 * en mots du projet (le port StockageFichiers). Toute panne devient une
 * ErreurService("stockage", …) sans secret ni donnée personnelle.
 */
export class StockageS3Adapter implements StockageFichiers {
  private readonly client: S3Client;

  constructor(private readonly config: ConfigurationS3) {
    this.client = new S3Client({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      // Adresse « <bucket>.<hôte du service> » par défaut ; « <hôte>/<bucket> » si le service le demande.
      forcePathStyle: config.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: config.S3_ACCESS_KEY_ID,
        secretAccessKey: config.S3_SECRET_ACCESS_KEY,
      },
      // Adresses signées : pas de somme de contrôle ajoutée d'office (tous les services ne la lisent pas).
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }

  // Adresse d'envoi : valable 5 minutes, pour ce type exact et cette taille exacte.
  async adresseEnvoi(params: {
    cle: string;
    typeMime: string;
    taille: number;
  }): Promise<string> {
    try {
      return await getSignedUrl(
        this.client,
        new PutObjectCommand({
          Bucket: this.config.S3_BUCKET,
          Key: params.cle,
          ContentType: params.typeMime,
          ContentLength: params.taille,
        }),
        {
          expiresIn: DUREE_ADRESSE_SECONDES,
          signableHeaders: new Set(["content-type"]),
        },
      );
    } catch (erreur) {
      throw panneDeStockage(erreur);
    }
  }

  // Adresse de lecture : valable 5 minutes, téléchargement sous le nom d'origine.
  async adresseLecture(params: { cle: string; nom: string }): Promise<string> {
    const nomSur = params.nom.replace(/[^\w.\- ]/g, "_");
    try {
      return await getSignedUrl(
        this.client,
        new GetObjectCommand({
          Bucket: this.config.S3_BUCKET,
          Key: params.cle,
          ResponseContentDisposition: `attachment; filename="${nomSur}"`,
        }),
        { expiresIn: DUREE_ADRESSE_SECONDES },
      );
    } catch (erreur) {
      throw panneDeStockage(erreur);
    }
  }

  // Ce que le service a réellement reçu (null si rien), et son type lu dans ses premiers octets.
  async lireObjet(cle: string): Promise<ObjetRecu | null> {
    try {
      const reponse = await this.client.send(
        new HeadObjectCommand({ Bucket: this.config.S3_BUCKET, Key: cle }),
      );
      const taille = reponse.ContentLength ?? 0;
      let debut: Uint8Array = new Uint8Array();
      if (taille > 0) {
        // Requête partielle : seulement les premiers octets, quelle que soit la taille du fichier.
        const partie = await this.client.send(
          new GetObjectCommand({
            Bucket: this.config.S3_BUCKET,
            Key: cle,
            Range: `bytes=0-${OCTETS_DE_SIGNATURE - 1}`,
          }),
        );
        debut = (await partie.Body?.transformToByteArray()) ?? debut;
      }
      return {
        taille,
        typeMime: reponse.ContentType ?? "",
        typeReel: typeReel(debut),
      };
    } catch (erreur) {
      if (erreur instanceof Error && erreur.name === "NotFound") return null;
      throw panneDeStockage(erreur);
    }
  }

  async supprimerObjet(cle: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.config.S3_BUCKET, Key: cle }),
      );
    } catch (erreur) {
      throw panneDeStockage(erreur);
    }
  }
}

/** Le stockage du projet (patron Factory) : les actions et le Route Handler l'obtiennent ici, avec `env`. */
export function stockageFichiers(config: ConfigurationS3): StockageFichiers {
  return new StockageS3Adapter(config);
}
```

Verified with `@aws-sdk/client-s3` 3.1176.0: without `requestChecksumCalculation: "WHEN_REQUIRED"`, the PUT address contains an empty-file checksum (`x-amz-checksum-crc32=AAAAAA==`); with `signableHeaders`, `content-type` and `content-length` are part of the signature (`X-Amz-SignedHeaders=content-length;content-type;host`). Both forms of the signed address: step 12.
