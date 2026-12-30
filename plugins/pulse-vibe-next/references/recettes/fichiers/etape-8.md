### 8. Actions and reads

The owner's identifier comes **from the session** (`ctx.utilisateur.id`), never from the input. Each action assembles the objects: the use-case receives the repository and the adapter through its constructor. The action turns a failure into a message, then calls `refresh()`.

<!-- fichier: src/features/fichiers/actions/preparer-envoi.action.ts -->
```ts
// src/features/fichiers/actions/preparer-envoi.action.ts
"use server";

import { randomUUID } from "node:crypto";
import { stockageFichiers } from "@src/adapters/storage/storage.adapter";
import { env } from "@src/config/env";
import { PreparerEnvoi } from "@src/core/fichiers/use-cases/preparer-envoi.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleFichierRepository } from "@src/db/fichiers/fichier.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { demandeEnvoiSchema } from "../schemas/fichier.schema";

// 1. Le serveur contrôle le type et la taille (schéma), réserve une ligne, puis signe une adresse d'envoi courte.
export const preparerEnvoiAction = actionConnectee
  .metadata({ nom: "preparerEnvoi" })
  .inputSchema(demandeEnvoiSchema)
  .action(async ({ parsedInput, ctx }) => {
    const preparer = new PreparerEnvoi(
      new DrizzleFichierRepository(getDb()),
      stockageFichiers(env),
    );
    return preparer.executer({
      ...parsedInput,
      id: randomUUID(),
      utilisateurId: ctx.utilisateur.id,
    });
  });
```

<!-- fichier: src/features/fichiers/actions/confirmer-envoi.action.ts -->
```ts
// src/features/fichiers/actions/confirmer-envoi.action.ts
"use server";

import { stockageFichiers } from "@src/adapters/storage/storage.adapter";
import { env } from "@src/config/env";
import { ConfirmerEnvoi } from "@src/core/fichiers/use-cases/confirmer-envoi.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleFichierRepository } from "@src/db/fichiers/fichier.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { refresh } from "next/cache";
import { returnServerError } from "next-safe-action";
import { MESSAGES_FICHIER } from "../constants/erreur-messages";
import { idFichierSchema } from "../schemas/fichier.schema";

// 2. Après l'envoi par le navigateur : le serveur vérifie ce que le stockage a vraiment reçu.
export const confirmerEnvoiAction = actionConnectee
  .metadata({ nom: "confirmerEnvoi" })
  .inputSchema(idFichierSchema)
  .action(async ({ parsedInput, ctx }) => {
    const confirmer = new ConfirmerEnvoi(
      new DrizzleFichierRepository(getDb()),
      stockageFichiers(env),
    );
    const resultat = await confirmer.executer({
      id: parsedInput.id,
      utilisateurId: ctx.utilisateur.id,
    });
    if (!resultat.ok) returnServerError(MESSAGES_FICHIER[resultat.raison]);
    refresh();
    return { id: resultat.valeur.id };
  });
```

<!-- fichier: src/features/fichiers/actions/supprimer-fichier.action.ts -->
```ts
// src/features/fichiers/actions/supprimer-fichier.action.ts
"use server";

import { stockageFichiers } from "@src/adapters/storage/storage.adapter";
import { env } from "@src/config/env";
import { SupprimerFichier } from "@src/core/fichiers/use-cases/supprimer-fichier.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleFichierRepository } from "@src/db/fichiers/fichier.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { refresh } from "next/cache";
import { returnServerError } from "next-safe-action";
import { MESSAGES_FICHIER } from "../constants/erreur-messages";
import { idFichierSchema } from "../schemas/fichier.schema";

export const supprimerFichierAction = actionConnectee
  .metadata({ nom: "supprimerFichier" })
  .inputSchema(idFichierSchema)
  .action(async ({ parsedInput, ctx }) => {
    const supprimer = new SupprimerFichier(
      new DrizzleFichierRepository(getDb()),
      stockageFichiers(env),
    );
    const resultat = await supprimer.executer({
      id: parsedInput.id,
      utilisateurId: ctx.utilisateur.id,
    });
    if (!resultat.ok) returnServerError(MESSAGES_FICHIER[resultat.raison]);
    refresh();
    return { ok: true };
  });
```

Reads go directly through the repository, without a use-case (architecture.md §6); they return plain data, never an instance.

<!-- fichier: src/features/fichiers/queries/lister-fichiers.query.ts -->
```ts
// src/features/fichiers/queries/lister-fichiers.query.ts
import "server-only";
import { getDb } from "@src/db/db-client";
import { DrizzleFichierRepository } from "@src/db/fichiers/fichier.repository";

export async function listerFichiers(utilisateurId: string) {
  return new DrizzleFichierRepository(getDb()).listerEnvoyes(utilisateurId);
}
```

<!-- fichier: src/features/fichiers/queries/trouver-fichier.query.ts -->
```ts
// src/features/fichiers/queries/trouver-fichier.query.ts
import "server-only";
import { getDb } from "@src/db/db-client";
import { DrizzleFichierRepository } from "@src/db/fichiers/fichier.repository";

/** Le fichier envoyé de cette personne, ou null (inconnu, en attente, ou à quelqu'un d'autre). */
export async function trouverFichier(id: string, utilisateurId: string) {
  return new DrizzleFichierRepository(getDb()).trouverEnvoye(id, utilisateurId);
}
```

