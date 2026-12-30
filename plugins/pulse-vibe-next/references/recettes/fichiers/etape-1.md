### 1. Storage and variables

`dossier` storage: nothing to create elsewhere. `s3` storage: at the service the user chose, create:

1. a **private bucket** (no public access, no public site), in the European Union if the service offers it; note its name, the service address (`https://…`, often called "endpoint") and its region code;
2. an **access key limited to this bucket**: read, write, delete and list its objects. Copy its identifier and secret into `.env` at once: the secret is often shown only once;
3. a **CORS rule** on the bucket, for the site address (most common form; replace the online address with the project's):

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://mon-projet.exemple"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

4. if the service documentation requires "path-style" addresses (bucket name in the address path, not before the host), set `S3_FORCE_PATH_STYLE=true`.

Then fill in `.env`.

Add these lines in `server: { … }` of `src/config/env.ts`:

<!-- ajout: src/config/env.ts après: server: { stockage: s3 -->
```ts
    S3_ENDPOINT: z.url({ protocol: /^https$/ }),
    S3_REGION: z.string().min(1),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    // "true" si le service demande le nom du bucket dans le chemin de l'adresse.
    S3_FORCE_PATH_STYLE: z
      .enum(["true", "false"])
      .default("false")
      .transform((valeur) => valeur === "true"),
```

<!-- ajout: src/config/env.ts après: server: { stockage: dossier -->
```ts
    FICHIERS_DOSSIER: z.string().min(1),
    FICHIERS_SECRET: z.string().min(32),
```

Add test values in `VARIABLES_VALIDES` of `tests/helpers/env-de-test.ts` (skeleton helper):

<!-- ajout: tests/helpers/env-de-test.ts après: export const VARIABLES_VALIDES: Record<string, string> = { stockage: s3 -->
```ts
  S3_ENDPOINT: "https://s3.exemple.test",
  S3_REGION: "region-de-test",
  S3_BUCKET: "bucket-de-test",
  S3_ACCESS_KEY_ID: "cle-acces",
  S3_SECRET_ACCESS_KEY: "secret-de-test",
```

<!-- ajout: tests/helpers/env-de-test.ts après: export const VARIABLES_VALIDES: Record<string, string> = { stockage: dossier -->
```ts
  FICHIERS_DOSSIER: "fichiers-de-test",
  FICHIERS_SECRET: "secret-de-test-de-trente-deux-caracteres",
```

Add the names, **without any secret value**, to `.env.example`:

<!-- ajout: .env.example stockage: s3 -->
```
# Fichiers envoyés (recette fichiers) : service compatible S3 ; adresse du service en https://, région et bucket donnés par lui
S3_ENDPOINT=
S3_REGION=
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
# true seulement si le service demande le nom du bucket dans le chemin de l'adresse
S3_FORCE_PATH_STYLE=false
```

<!-- ajout: .env.example stockage: dossier -->
```
# Fichiers envoyés (recette fichiers) : dossier hors de public/ ; docker : /app/fichiers. Secret : openssl rand -hex 32
FICHIERS_DOSSIER=fichiers
FICHIERS_SECRET=
```

Vercel: enter the variables for Production and Preview. Server: write them in the server's `.env`. `dossier` storage: generate `FICHIERS_SECRET` on the server (`openssl rand -hex 32`) and keep the folder out of Git:

<!-- ajout: .gitignore stockage: dossier -->
```
# fichiers envoyés par les visiteurs (recette fichiers)
/fichiers/
```
