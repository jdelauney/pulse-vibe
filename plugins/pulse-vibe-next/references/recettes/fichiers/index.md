# Recipe: fichiers

> When to use: signed-in people send files (photos, PDF) and find them again later, at an S3 service or on the server.

## Prerequisites

- The pack skeleton (`pulse-aidd pile squelette`): `src/db/db-client.ts` (`getDb()`, type `Db`), `src/config/env.ts` (`env` object, t3 env), `src/core/shared/result.ts` (`Result`, `ok()`, `echec()`), `src/lib/errors/{erreur-service,reponse-erreur}.ts`, `tests/helpers/base-de-test.ts` (`creerBaseDeTest()`).
- `next.config.ts` with the CSP and its `sources` object (skeleton from pulse-next 0.9.0 or later). Project created with an older version: first ask the user to type `/pulse:security entetes`, which sets the skeleton's headers.
- The `connexion` recipe (`pulse-aidd pile recette connexion`): `utilisateurConnecte()`, `actionConnectee` (`ctx.utilisateur` = `{ id, nom, email }`), the `user` table, the `app/(connecte)/` group, `proxy.ts` and the test helper `e2e/aides/connexion.ts` (`connecterNouvelUtilisateur(page)`).
- **Storage, to choose before any code.** Vercel: an S3-compatible service (`s3` storage), because its functions have no durable disk. Docker or server: ask the user where to keep the sent files: « dans un dossier de votre serveur (rien d'autre à ouvrir ; pensez à le sauvegarder) ou chez un service de stockage en ligne compatible S3 (un compte de plus, payant selon l'usage ; la place et la conservation sont gérées par lui) ? ». Write the answer under the « **Hébergement** » line of `docs/technical.md`: `**Stockage des fichiers** : dossier` or `s3` (line absent: `dossier`). Then read the recipe again: `pulse-aidd pile recette` shows only the `stockage:` blocks of the recorded choice.
- `dossier` storage: no account, no package; files go to `FICHIERS_DOSSIER`, outside `public/`, through two site routes with a signed token.
- `s3` storage: packages `npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner` (latest versions; recipe verified with 3.1176.0 for both). The user chooses the service, after you note its price there (space, requests, downloads). The private bucket, the key limited to it and the CORS rule are created at this service (step 1).

## Environment variables

| Name | Role |
|---|---|
| `S3_ENDPOINT` | S3 service address, in `https://` (not a secret) |
| `S3_REGION` | Bucket region code, given by the service |
| `S3_BUCKET` | Bucket name |
| `S3_ACCESS_KEY_ID` | Identifier of the bucket access key |
| `S3_SECRET_ACCESS_KEY` | Secret of this key (`VOTRE_CLE_ICI`) |
| `S3_FORCE_PATH_STYLE` | `true` if the service requires the bucket name in the path (`false` by default) |
| `FICHIERS_DOSSIER` | Folder of the files, outside `public/` (not a secret) |
| `FICHIERS_SECRET` | Signs the upload and read addresses (at least 32 characters, random) |

`S3_…` variables: `s3` storage; `FICHIERS_…`: `dossier` storage. Lines for `src/config/env.ts`, test values and `.env.example`: step 1.

## Created or modified files

| File | Role |
|---|---|
| `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts` (modified) | The `S3_…` variables (`s3` storage), or the two of the folder (`dossier` storage) |
| `next.config.ts` (modified) | `s3` storage: the service address in the CSP's `connect-src`. All: the page and downloads out of caches (step 11) |
| `.gitignore` (modified, dossier); `Dockerfile`, `compose.production.yml` (modified, docker) | Folder: out of Git; a volume for docker. Docker and `s3`: the service address given at build time |
| `src/core/fichiers/fichier.entity.ts` | Allowed types, maximum size, statuses, `FichierVue` (plain data) and `Fichier` class (matching-upload rule) |
| `src/core/fichiers/fichier.errors.ts` | Expected error codes |
| `src/core/fichiers/fichier.rules.ts` | `ReglesFichier` class: object key, key ownership |
| `src/core/fichiers/fichier-repository.port.ts` | `FichierRepository` interface: what the use-cases expect from the database |
| `src/core/fichiers/stockage-fichiers.port.ts` | `StockageFichiers` interface: what the use-cases expect from storage |
| `src/core/fichiers/use-cases/preparer-envoi.use-case.ts` | `PreparerEnvoi` class: reserves a row, signs the upload address |
| `src/core/fichiers/use-cases/confirmer-envoi.use-case.ts` | `ConfirmerEnvoi` class: compares what storage received, validates or deletes |
| `src/core/fichiers/use-cases/supprimer-fichier.use-case.ts` | `SupprimerFichier` class: deletes the row, then the object |
| `src/db/fichiers/fichier.table.ts` | `fichiers` table |
| `drizzle/<numéro>_<nom>.sql` | Generated migration |
| `src/db/fichiers/fichier.repository.ts` | `DrizzleFichierRepository` class: writes and reads, ownership condition |
| `src/adapters/storage/storage.adapter.ts` | `StockageS3Adapter` class (`s3` storage: S3 client) or `StockageDisqueAdapter` (`dossier` storage: disk, signed tokens), signed addresses, failures as `ErreurService`; `stockageFichiers(env)` picks the class |
| `app/api/fichiers/envoi/route.ts`, `app/api/fichiers/lecture/route.ts` (dossier) | Receive and return a file, on presentation of a signed 5-minute token; the upload route is registered in `tests/securite.test.ts` (modified) |
| `src/features/fichiers/constants/fichiers.ts`, `constants/erreur-messages.ts` | Failure message, message of each error code |
| `src/features/fichiers/schemas/fichier.schema.ts` | Allowed types and size (Zod) |
| `src/features/fichiers/actions/preparer-envoi.action.ts`, `confirmer-envoi.action.ts`, `supprimer-fichier.action.ts` | The three actions |
| `src/features/fichiers/queries/lister-fichiers.query.ts`, `trouver-fichier.query.ts` | The two reads (`server-only`) |
| `src/features/fichiers/components/sections/champ-envoi-fichier.tsx` | Upload field (props) |
| `src/features/fichiers/components/sections/liste-fichiers.tsx` | File list (props) |
| `src/features/fichiers/components/containers/envoi-fichier.container.tsx` | Connects the actions and the file upload |
| `src/features/fichiers/components/containers/liste-fichiers.container.tsx` | Reads the session and the list |
| `app/api/fichiers/[id]/route.ts` | Download by signed address |
| `app/(connecte)/fichiers/page.tsx` | « Mes fichiers » page |
| `proxy.ts` (modified) | `"/fichiers/:path*"` in the `matcher` |
| `src/core/fichiers/__tests__/fichier.rules.test.ts` | Unit tests of `ReglesFichier` |
| `src/core/fichiers/use-cases/__tests__/sut-fichiers.ts` | In-memory classes implementing both ports, shared by the use-case tests |
| `src/core/fichiers/use-cases/__tests__/preparer-envoi.use-case.test.ts`, `confirmer-envoi.use-case.test.ts`, `supprimer-fichier.use-case.test.ts` | Unit tests of the three use-cases, one file each |
| `src/features/fichiers/schemas/__tests__/fichier.schema.test.ts` | Unit tests of the schema |
| `src/adapters/storage/__tests__/storage.adapter.test.ts` | Adapter tests (SDK client double, or temporary folder) |
| `src/db/fichiers/__tests__/fichier.repository.test.ts` | Integration tests with PGlite |
| `e2e/fichiers.spec.ts` | Playwright end-to-end tests |

## Steps

<!-- commande: npm install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner stockage: s3 -->

Path of an upload:

1. The browser asks the `preparerEnvoiAction` action for an upload address, with the file's name, type and size.
2. The server checks the session, type and size. It reserves a database row (status `en_attente`), then signs a **PUT** address valid 5 minutes, for this exact type and size.
3. `s3` storage: the browser sends the file **directly to the S3 service**, bypassing the site (on Vercel, a Server Action body is limited to 1 MB). `dossier` storage: it sends it to the site route `/api/fichiers/envoi`, which checks token, type and size before writing to disk.
4. The browser calls `confirmerEnvoiAction`: the server asks storage what it received, compares, then sets the row to `envoye`.
5. To read, the link `/api/fichiers/<id>` checks the session and the owner, then redirects to a signed 5-minute **GET** address.

The `fichiers` domain: `src/core/fichiers/` (business logic), `src/db/fichiers/` (database), `src/features/fichiers/` (screen, actions, reads). The storage adapter lives in `src/adapters/storage/`.

- Step 1 – Storage and variables: `pulse-aidd pile recette fichiers etape 1`
- Step 2 – Business logic: entity, errors, rules and ports: `pulse-aidd pile recette fichiers etape 2`
- Step 3 – The use-cases: `pulse-aidd pile recette fichiers etape 3`
- Step 4 – The table and its migration: `pulse-aidd pile recette fichiers etape 4`
- Step 5 – The repository: `pulse-aidd pile recette fichiers etape 5`
- Step 6 – The S3 adapter: `pulse-aidd pile recette fichiers etape 6`
- Step dossier-du-serveur – Server folder (dossier storage): `pulse-aidd pile recette fichiers etape dossier-du-serveur`
- Step 7 – Constants and schema: `pulse-aidd pile recette fichiers etape 7`
- Step 8 – Actions and reads: `pulse-aidd pile recette fichiers etape 8`
- Step 9 – The download: `pulse-aidd pile recette fichiers etape 9`
- Step 10 – The screen: sections, containers and page: `pulse-aidd pile recette fichiers etape 10`
- Step 11 – The redirect to sign-in: `pulse-aidd pile recette fichiers etape 11`
- Step 12 – The CSP allows the S3 service: `pulse-aidd pile recette fichiers etape 12`
- Step 13 – Try it: `pulse-aidd pile recette fichiers etape 13`
- Step 14 – Go live: `pulse-aidd pile recette fichiers etape 14`
## Gherkin scenarios to add to the spec

```gherkin
# language: fr
Fonctionnalité: Fichiers

  Règle: Seuls les types et tailles autorisés sont acceptés

    @US-XXX-1 @unitaire
    Exemple: Une photo PNG de 2 Mo est acceptée
      Étant donné Camille choisit « facture-mars.png », une image PNG de 2 Mo
      Quand le serveur contrôle la demande d'envoi
      Alors la demande est acceptée

    @US-XXX-2 @unitaire @securite
    Plan du scénario: Un fichier interdit ou trop lourd est refusé avec un message clair
      Étant donné Camille choisit « <fichier> »
      Quand le serveur contrôle la demande d'envoi
      Alors Camille lit « <message> »

      Exemples:
        | fichier                     | message                                                    |
        | gros.pdf de 5 Mo et 1 octet | Fichier trop lourd : 5 Mo au maximum.                       |
        | outil.exe                   | Type de fichier refusé : JPEG, PNG, WebP ou PDF seulement.  |

  Règle: La clé d'un fichier commence par l'identifiant de sa propriétaire

    @US-XXX-3 @unitaire @securite
    Exemple: La clé du fichier de Camille commence par l'identifiant de Camille
      Étant donné Camille envoie une image PNG
      Quand la clé de l'objet est construite
      Alors elle commence par l'identifiant de Camille

  Règle: Un envoi se prépare avec une adresse signée et une ligne en attente

    @US-XXX-3 @unitaire
    Exemple: Camille reçoit une adresse d'envoi et une ligne en attente est réservée
      Étant donné Camille choisit une image PNG autorisée
      Quand le serveur prépare l'envoi
      Alors Camille reçoit une adresse d'envoi pour sa clé
      Et une ligne « en_attente » est réservée

  Règle: Une personne accède seulement à ses propres fichiers

    @US-XXX-4 @integration
    Exemple: Camille ouvre sa facture
      Étant donné Camille a envoyé « facture-mars.png »
      Quand Camille ouvre ce fichier
      Alors le fichier est trouvé

    @US-XXX-4 @integration @securite
    Exemple: Léo ne peut pas ouvrir la facture de Camille
      Étant donné Camille a envoyé « facture-mars.png »
      Et Léo est connecté avec son propre compte
      Quand Léo demande ce fichier par son identifiant
      Alors le fichier est introuvable

    @US-XXX-4 @integration @securite
    Exemple: La liste de Léo ne contient pas la facture de Camille
      Étant donné Camille a envoyé « facture-mars.png »
      Et Léo est connecté avec son propre compte
      Quand Léo affiche ses fichiers
      Alors sa liste est vide

    @US-XXX-4 @integration @securite
    Exemple: La base refuse à Léo de confirmer ou d'effacer la ligne de Camille
      Étant donné Camille a réservé un envoi « en_attente »
      Quand la base reçoit de Léo la confirmation puis l'effacement de cette ligne
      Alors rien n'est supprimé
      Et l'envoi de Camille reste « en_attente »

    @US-XXX-4 @unitaire @securite
    Exemple: Léo ne peut pas confirmer l'envoi de Camille
      Étant donné Camille a préparé l'envoi d'une image PNG
      Quand Léo demande au serveur de confirmer cet envoi
      Alors le fichier est introuvable
      Et l'envoi de Camille reste « en_attente »

    @US-XXX-4 @unitaire
    Exemple: Camille supprime son fichier : la ligne et l'objet disparaissent
      Étant donné Camille a envoyé une image PNG
      Quand Camille supprime ce fichier
      Alors la ligne et l'objet sont supprimés

    @US-XXX-4 @unitaire @securite
    Exemple: Léo ne peut pas supprimer le fichier de Camille
      Étant donné Camille a envoyé une image PNG
      Quand Léo essaie de supprimer ce fichier
      Alors le fichier est introuvable
      Et la ligne et l'objet de Camille restent en place

    @US-XXX-4 @manuel @securite
    Exemple: Un lien de téléchargement copié ne sert plus après 5 minutes
      Étant donné Camille a copié l'adresse de téléchargement de sa facture
      Quand quelqu'un ouvre cette adresse 6 minutes plus tard, en navigation privée
      Alors l'accès est refusé

  Règle: Un envoi n'est confirmé que s'il correspond à ce qui était annoncé

    @US-XXX-6 @unitaire
    Exemple: L'envoi conforme passe la ligne à « envoye »
      Étant donné Camille a préparé l'envoi d'une image PNG de 1000 octets
      Et le stockage a reçu une image PNG de 1000 octets
      Quand le serveur confirme l'envoi
      Alors la ligne est « envoye »

    @US-XXX-6 @unitaire @securite
    Plan du scénario: Un envoi différent de l'annonce est effacé avec sa ligne
      Étant donné Camille a préparé l'envoi d'une image PNG de 1000 octets
      Et <réception>
      Quand le serveur confirme l'envoi
      Alors Camille lit « L'envoi n'a pas abouti. Réessayez. »
      Et la ligne et l'objet sont supprimés

      Exemples:
        | réception                                      |
        | le stockage n'a rien reçu                      |
        | le stockage a reçu un objet de 999 octets      |
        | le stockage a reçu un PDF de 1000 octets       |

  Règle: Un envoi non confirmé reste invisible

    @US-XXX-6 @integration @securite
    Exemple: Un fichier « en_attente » n'apparaît ni dans la liste ni au téléchargement
      Étant donné Camille a réservé un envoi « en_attente »
      Quand Camille affiche ses fichiers et ouvre ce fichier
      Alors sa liste est vide
      Et le fichier est introuvable

  Règle: Une panne du stockage est signalée comme une panne de service

    @US-XXX-7 @unitaire @securite
    Exemple: Un refus du stockage lève une erreur de service « stockage » sans la clé de l'objet
      Étant donné le stockage refuse l'accès à un objet de Camille
      Quand le serveur lit cet objet
      Alors une erreur de service « stockage » est levée
      Et son message et sa cause ne contiennent ni la clé de l'objet ni le texte d'origine

    @US-XXX-7 @unitaire
    Exemple: Un objet absent n'est pas une panne : le stockage répond « rien reçu »
      Étant donné le stockage répond « objet absent »
      Quand le serveur lit cet objet
      Alors le serveur obtient « rien reçu »

  Règle: Les adresses signées durent 5 minutes et figent le type et la taille

    @US-XXX-8 @unitaire @securite
    Exemple: L'adresse d'envoi signe le type et la taille exacts
      Quand le serveur signe l'adresse d'envoi d'une image PNG de 1000 octets
      Alors l'adresse expire au bout de 300 secondes
      Et le type et la taille font partie de la signature

    @US-XXX-8 @unitaire
    Exemple: Avec S3_FORCE_PATH_STYLE, le bucket passe dans le chemin de l'adresse
      Quand le serveur signe l'adresse d'envoi pour un service qui demande le nom du bucket dans le chemin
      Alors l'adresse commence par l'hôte du service, suivi du nom du bucket

    @US-XXX-8 @unitaire @securite
    Exemple: L'adresse de lecture force le téléchargement sous un nom nettoyé
      Quand le serveur signe l'adresse de lecture d'un fichier au nom piégé
      Alors l'adresse expire au bout de 300 secondes
      Et le fichier se télécharge en pièce jointe sous un nom nettoyé

  Règle: Un fichier envoyé apparaît dans la liste

    @US-XXX-5 @bout-en-bout
    Exemple: Camille envoie une photo et la voit dans sa liste
      Étant donné Camille est connectée
      Quand Camille envoie « photo-chantier.png »
      Alors « photo-chantier.png » apparaît dans « Mes fichiers »

    @US-XXX-5 @bout-en-bout
    Exemple: L'envoi échoue en route : un message clair, la page reste en place
      Étant donné Camille est connectée
      Et le stockage des fichiers ne répond pas
      Quand Camille envoie « photo-chantier.png »
      Alors le message « L'envoi n'a pas abouti. Réessayez. » s'affiche
      Et la page « Mes fichiers » reste affichée
```

## Ready plan tasks

> US terminée quand : une personne connectée envoie une image ou un PDF autorisé, le retrouve dans sa liste et le télécharge par un lien temporaire ; personne d'autre n'y accède.

- [ ] **Tn – Relier le projet au stockage des fichiers** · US-XXX
  - Objectif : le projet a son stockage privé (bucket S3 en Europe si possible, ou dossier du serveur), une table pour ses fichiers et un adapter de stockage
  - Dépend de : —
  - Fichiers : à créer : `src/core/fichiers/fichier.entity.ts` (classe `Fichier`), `fichier.errors.ts`, `fichier.rules.ts` (classe `ReglesFichier`), `fichier-repository.port.ts` et `stockage-fichiers.port.ts` (interfaces), `src/db/fichiers/fichier.table.ts`, `src/db/fichiers/fichier.repository.ts` (classe `DrizzleFichierRepository`), `src/adapters/storage/storage.adapter.ts` (classe `StockageS3Adapter` ou `StockageDisqueAdapter` ; dossier : `app/api/fichiers/envoi/route.ts`, `app/api/fichiers/lecture/route.ts`), `src/adapters/storage/__tests__/storage.adapter.test.ts`, `src/db/fichiers/__tests__/fichier.repository.test.ts`, migration dans `drizzle/` · à modifier : `src/config/env.ts`, `.env.example`, `tests/helpers/env-de-test.ts` ; dossier : `.gitignore`, `tests/securite.test.ts`
  - Vérification : US-XXX critères 4 et 6 – `npm test` passe ; `npm run db:migrate` crée la table `fichiers`
  - Tests : « Camille ouvre sa facture », « Léo ne peut pas ouvrir la facture de Camille », « La liste de Léo ne contient pas la facture de Camille », « La base refuse à Léo de confirmer ou d'effacer la ligne de Camille », « Un fichier « en_attente » n'apparaît ni dans la liste ni au téléchargement » (intégration) ; « Un refus du stockage lève une erreur de service « stockage » sans la clé de l'objet », « Un objet absent n'est pas une panne : le stockage répond « rien reçu » », « L'adresse d'envoi signe le type et la taille exacts », « L'adresse de lecture force le téléchargement sous un nom nettoyé » (unitaires)
  - Action manuelle : stockage `s3`, créer chez le service le bucket privé, la clé limitée au bucket et la règle CORS, puis remplir `.env` ; stockage `dossier`, tirer `FICHIERS_SECRET`
- [ ] **Tn+1 – Envoyer un fichier** · US-XXX
  - Objectif : une personne connectée envoie une image ou un PDF, contrôlé par le serveur, puis confirmé après vérification dans le stockage
  - Dépend de : Tn
  - Fichiers : à créer : `src/core/fichiers/use-cases/preparer-envoi.use-case.ts`, `confirmer-envoi.use-case.ts`, `supprimer-fichier.use-case.ts` (classes `PreparerEnvoi`, `ConfirmerEnvoi`, `SupprimerFichier`), `src/features/fichiers/constants/fichiers.ts`, `constants/erreur-messages.ts`, `schemas/fichier.schema.ts`, `actions/preparer-envoi.action.ts`, `actions/confirmer-envoi.action.ts`, `actions/supprimer-fichier.action.ts`, `components/sections/champ-envoi-fichier.tsx`, `components/containers/envoi-fichier.container.tsx`, `src/core/fichiers/__tests__/fichier.rules.test.ts`, `src/core/fichiers/use-cases/__tests__/sut-fichiers.ts`, `preparer-envoi.use-case.test.ts`, `confirmer-envoi.use-case.test.ts`, `supprimer-fichier.use-case.test.ts`, `src/features/fichiers/schemas/__tests__/fichier.schema.test.ts` · à modifier : `next.config.ts` (CSP, étape 12, stockage `s3`)
  - Vérification : US-XXX critères 1 à 3 – une image PNG passe ; un `.exe` et un PDF de 6 Mo sont refusés avec le message prévu
  - Tests : « Une photo PNG de 2 Mo est acceptée », « Un fichier interdit ou trop lourd est refusé avec un message clair », « La clé du fichier de Camille commence par l'identifiant de Camille », « Camille reçoit une adresse d'envoi et une ligne en attente est réservée », « L'envoi conforme passe la ligne à « envoye » », « Un envoi différent de l'annonce est effacé avec sa ligne », « Léo ne peut pas confirmer l'envoi de Camille », « Camille supprime son fichier : la ligne et l'objet disparaissent », « Léo ne peut pas supprimer le fichier de Camille » (unitaires)
  - Attention : le serveur contrôle le type et la taille, même si le champ `accept` filtre déjà ; un fichier d'`actions/` commence par `"use server"` et n'exporte que son action ; l'action crée les objets du use-case (`new PreparerEnvoi(new DrizzleFichierRepository(getDb()), stockageFichiers(env))`)
- [ ] **Tn+2 – Retrouver et télécharger ses fichiers** · US-XXX
  - Objectif : une personne voit ses fichiers et les télécharge par un lien temporaire
  - Dépend de : Tn+1
  - Fichiers : à créer : `src/features/fichiers/queries/lister-fichiers.query.ts`, `queries/trouver-fichier.query.ts`, `components/sections/liste-fichiers.tsx`, `components/containers/liste-fichiers.container.tsx`, `app/api/fichiers/[id]/route.ts`, `app/(connecte)/fichiers/page.tsx`, `e2e/fichiers.spec.ts` · à modifier : `proxy.ts`, `next.config.ts` (étape 11)
  - Vérification : US-XXX critères 4 et 5 – envoyer un fichier, le voir dans la liste, le télécharger ; connecté avec un autre compte, `/api/fichiers/<id>` répond « Fichier introuvable. »
  - Tests : « Camille envoie une photo et la voit dans sa liste », « L'envoi échoue en route : un message clair, la page reste en place » (bout en bout) ; « Un lien de téléchargement copié ne sert plus après 5 minutes » (manuel : ouvrir le lien copié en navigation privée après 6 minutes)
  - Action manuelle : stockage `s3`, saisir les variables `S3_…` chez l'hébergeur et ajouter l'adresse du site en ligne à la règle CORS ; stockage `dossier`, les deux variables dans le `.env` du serveur

## Tests
Test code: `pulse-aidd pile recette fichiers tests`
## Security points

- **S1, S2 – Secrets**: `S3_SECRET_ACCESS_KEY` and `FICHIERS_SECRET` stay on the server (`server-only`, without `NEXT_PUBLIC_`). The browser receives only signed 5-minute addresses. Storage failures come out without secret or object key.
- **S3 – Access control**: every repository query and every action filter by `utilisateurId` (from the session); the object key starts with the owner's identifier.
- **S5, S7 – Files**: type (allowlist) and size (5 MB) checked by the action's Zod schema; the PUT signature freezes type and size; `ConfirmerEnvoi` compares what storage received, including the real type read from the first bytes (`File.type` comes from the extension), and deletes any mismatch. The rest of the content is not inspected.
- **S6 – Display**: the file name is displayed as text; it never enters the object key; it is cleaned before the download header.
- **S7 – Private storage**: private bucket, key limited to this bucket; the Route Handler checks the session and the owner before signing a 5-minute GET address. The file is downloaded (`attachment`), never displayed on the site's domain: a booby-trapped file does not run in the site. `dossier` storage: folder outside `public/`, two routes with a signed 5-minute token (an upload writes only once).
- **S9 – Personal data**: deleting an account deletes its rows (`onDelete: "cascade"`); also delete its files (prefix `<id utilisateur>/` in the bucket, or subfolder of the same name).

## Known pitfalls

- **CORS error on upload**: the page address (protocol and port included) must be in `AllowedOrigins`. A rule takes up to 30 seconds to apply. Each Vercel preview has its own address: add the ones in use.
- **403 `SignatureDoesNotMatch`**: the browser must send exactly the signed `Content-Type` (`choisi.type`) and the announced file (same size).
- **Bucket not found, or host name error on upload**: if the service expects the bucket name in the address path, set `S3_FORCE_PATH_STYLE=true`. Also check `S3_ENDPOINT` (without the bucket name) and `S3_REGION`.
- **Upload blocked, console "Refused to connect … violates the following Content Security Policy directive: connect-src"**: the service address is missing from `connect-src`. Check step 12 and that `S3_ENDPOINT` and `S3_BUCKET` are present at build time, then rebuild. The host shown in the message must be identical to the one in `connect-src`.
- **Key secret lost**: create a new key, replace it everywhere, then delete the old one.
- **Orphan object on deletion**: `SupprimerFichier` deletes the row, then the object: the reverse order would leave on screen a row pointing to a missing object. If deleting the object fails, it stays without a row: it takes space and nothing finds it. Log the failure with the file identifier, without the object key (it contains the person's identifier); a cleanup task will delete objects without a row.
- **« en_attente » rows**: an abandoned upload leaves a row without a file. It stays invisible; a cleanup task can delete it.
- **Storage variables become mandatory**: `env` validates them on load; the build, the site and the end-to-end tests require them. Fill them in `.env` (a dummy value is enough while no real upload happens). Verification build without them (CI): `SKIP_ENV_VALIDATION=1 npm run build`.
- **Languages**: with the `langues` recipe, the page goes under `app/[locale]/(connecte)/fichiers/`; `app/api/fichiers/` stays in place.

## Sources

- AWS SDK for JavaScript v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`) 3.1176.0: signed addresses generated locally and inspected (host depending on `forcePathStyle`, `X-Amz-SignedHeaders`, `X-Amz-Expires`); `signableHeaders` option (`@smithy/types`)
- Next.js 16.4, embedded documentation: `01-app/01-getting-started/15-route-handlers.md`; `01-app/02-guides/server-actions.md` (body limited to 1 MB); `01-app/03-api-reference/04-functions/refresh.md`
- next-safe-action 8.7.3: `dist/index.d.mts` (`returnServerError`), `dist/hooks.d.mts` (`useAction`, `executeAsync`)

## Points to check

- A real upload to an S3 service (end-to-end test and manual path): never run (no account).
- PUT with a size or type other than signed: 403, nothing stored (observed on RustFS on 2026-12-09); confirm at the chosen service.
- The error name `NotFound` of a missing object (`HeadObjectCommand`): the adapter test doubles it. A key without the right to list the bucket often gets a refusal (403) instead: hence this right in step 1.
- `refresh()` in an action called from `startTransition` (outside `<form action>`): the list must update; otherwise, call `router.refresh()` after `confirmerEnvoiAction`.
- The Playwright paths (`e2e/fichiers.spec.ts`): to run by hand. Keep the `try/catch` around the `fetch`: without it, a network cut switches the page to the error screen.
