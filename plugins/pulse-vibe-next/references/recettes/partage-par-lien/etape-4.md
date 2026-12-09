### 4. Les constantes, les schémas, les lectures et les actions

<!-- fichier: src/features/partages/constants/partages.ts -->
```ts
// src/features/partages/constants/partages.ts
import type { DureePartage } from "@src/core/partages/partage.entity";
import type { ErreurPartage } from "@src/core/partages/use-cases/creer-partage.use-case";

export const LIBELLES_DUREE: Record<DureePartage, string> = {
  "7-jours": "7 jours",
  "30-jours": "30 jours",
  "sans-limite": "Jusqu'à ce que je le ferme",
};

export const MESSAGES_PARTAGE: Record<ErreurPartage, string> = {
  "facture-introuvable": "Cette facture n'existe plus.",
};

/** Le chemin public d'un lien : aussi dans next.config.ts (en-têtes) et nulle part ailleurs. */
export const CHEMIN_PARTAGE = "/partage";
```

L'identifiant reçu est vérifié avant toute requête : un texte qui n'a pas la forme d'un identifiant n'interroge pas la base.

<!-- fichier: src/features/partages/schemas/partage.schema.ts -->
```ts
// src/features/partages/schemas/partage.schema.ts
import { DUREES_PARTAGE } from "@src/core/partages/partage.entity";
import { z } from "zod";

export const creerPartageSchema = z.object({
  factureId: z.uuid(),
  duree: z.enum(DUREES_PARTAGE),
});

export const revoquerPartageSchema = z.object({
  partageId: z.uuid(),
});

export const identifiantSchema = z.uuid();
```

Deux lectures, sans cache : un lien fermé doit se fermer tout de suite. La lecture publique écarte d'abord un texte qui n'a pas la forme d'un jeton, puis cherche par empreinte.

<!-- fichier: src/features/partages/queries/lire-facture-partagee.query.ts -->
```ts
// src/features/partages/queries/lire-facture-partagee.query.ts
import "server-only";
import {
  empreinteDuJeton,
  formeDeJeton,
} from "@src/core/partages/jeton-de-partage";
import type { FacturePartagee } from "@src/core/partages/partage.entity";
import { getDb } from "@src/db/db-client";
import { DrizzlePartageRepository } from "@src/db/partages/partage.repository";

export async function lireFacturePartagee(
  jeton: string,
): Promise<FacturePartagee | null> {
  if (!formeDeJeton(jeton)) return null;
  return new DrizzlePartageRepository(getDb()).lireFacturePartagee(
    await empreinteDuJeton(jeton),
    new Date(),
  );
}
```

<!-- fichier: src/features/partages/queries/partages-de-facture.query.ts -->
```ts
// src/features/partages/queries/partages-de-facture.query.ts
import "server-only";
import { getDb } from "@src/db/db-client";
import { DrizzlePartageRepository } from "@src/db/partages/partage.repository";
import { identifiantSchema } from "../schemas/partage.schema";

/** La facture de la personne et ses liens ouverts, ou null (adresse fausse, facture d'une autre personne). */
export async function partagesDeFacture(
  utilisateurId: string,
  factureId: string,
) {
  if (!identifiantSchema.safeParse(factureId).success) return null;
  const depot = new DrizzlePartageRepository(getDb());
  const facture = await depot.factureDe(utilisateurId, factureId);
  if (!facture) return null;
  const liens = await depot.listerOuverts(utilisateurId, factureId, new Date());
  return { client: facture.client, liens };
}
```

L'action de création rend le lien complet, construit sur l'adresse officielle du site (`adresseDuSite()`) et jamais sur un en-tête de la requête. Le jeton n'est ni journalisé ni gardé : il part seulement dans la réponse.

<!-- fichier: src/features/partages/actions/creer-partage.action.ts -->
```ts
// src/features/partages/actions/creer-partage.action.ts
"use server";

import { adresseDuSite } from "@src/config/site";
import { CreerPartage } from "@src/core/partages/use-cases/creer-partage.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzlePartageRepository } from "@src/db/partages/partage.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { refresh } from "next/cache";
import { returnServerError } from "next-safe-action";
import { CHEMIN_PARTAGE, MESSAGES_PARTAGE } from "../constants/partages";
import { creerPartageSchema } from "../schemas/partage.schema";

export const creerPartageAction = actionConnectee
  .metadata({ nom: "creerPartage" })
  .inputSchema(creerPartageSchema)
  .action(async ({ parsedInput, ctx }) => {
    const creer = new CreerPartage(new DrizzlePartageRepository(getDb()));
    const resultat = await creer.executer({
      utilisateurId: ctx.utilisateur.id,
      factureId: parsedInput.factureId,
      duree: parsedInput.duree,
    });
    if (!resultat.ok) returnServerError(MESSAGES_PARTAGE[resultat.raison]);
    refresh();
    return {
      lien: `${adresseDuSite()}${CHEMIN_PARTAGE}/${resultat.valeur.jeton}`,
    };
  });
```

<!-- fichier: src/features/partages/actions/revoquer-partage.action.ts -->
```ts
// src/features/partages/actions/revoquer-partage.action.ts
"use server";

import { getDb } from "@src/db/db-client";
import { DrizzlePartageRepository } from "@src/db/partages/partage.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { refresh } from "next/cache";
import { revoquerPartageSchema } from "../schemas/partage.schema";

export const revoquerPartageAction = actionConnectee
  .metadata({ nom: "revoquerPartage" })
  .inputSchema(revoquerPartageSchema)
  .action(async ({ parsedInput, ctx }) => {
    await new DrizzlePartageRepository(getDb()).revoquer(
      ctx.utilisateur.id,
      parsedInput.partageId,
      new Date(),
    );
    refresh();
    return { revoque: true };
  });
```
