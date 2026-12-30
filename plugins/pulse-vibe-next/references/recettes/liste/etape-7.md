### 7. The read and the action

The read translates the URL filters into repository filters and calls the repository directly, without a use case (architecture.md §6). It returns plain data (`FactureVue`) to the screen, never a class instance.

<!-- fichier: src/features/factures/queries/lister-factures.query.ts -->
```ts
// src/features/factures/queries/lister-factures.query.ts
import "server-only";
import { getDb } from "@src/db/db-client";
import { DrizzleFactureRepository } from "@src/db/factures/facture.repository";
import { TAILLE_PAGE } from "../constants/factures";
import type { FiltresFactures } from "../schemas/filtres.schema";

export async function listerFactures(
  utilisateurId: string,
  filtres: FiltresFactures,
) {
  return new DrizzleFactureRepository(getDb()).lister(utilisateurId, {
    statut: filtres.statut === "tous" ? null : filtres.statut,
    recherche: filtres.recherche,
    tri: filtres.tri,
    page: filtres.page,
    taillePage: TAILLE_PAGE,
  });
}
```

The owner's identifier comes **from the session** (`ctx.utilisateur.id`), never from the input. The action creates the use case and the repository, translates a failure into a message, then calls `refresh()`: the page comes back up to date in the same response. The list is read without cache: no cache tag to invalidate. If the read moves to `"use cache"` with `cacheTag`: replace `refresh()` with `updateTag(<étiquette>)` (tag stored in `constants/cache-tags.ts`). Export only the action from this file: every function exported from a `"use server"` file becomes a public endpoint.

<!-- fichier: src/features/factures/actions/creer-facture.action.ts -->
```ts
// src/features/factures/actions/creer-facture.action.ts
"use server";

import { CreerFacture } from "@src/core/factures/use-cases/creer-facture.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleFactureRepository } from "@src/db/factures/facture.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { refresh } from "next/cache";
import { returnServerError } from "next-safe-action";
import { MESSAGES_FACTURE } from "../constants/erreur-messages";
import { creerFactureSchema } from "../schemas/facture.schema";

export const creerFactureAction = actionConnectee
  .metadata({ nom: "creerFacture" })
  .inputSchema(creerFactureSchema)
  .action(async ({ parsedInput, ctx }) => {
    // L'action assemble les objets (racine de composition) : le use-case reçoit son stockage.
    const creer = new CreerFacture(new DrizzleFactureRepository(getDb()));
    const resultat = await creer.executer({
      utilisateurId: ctx.utilisateur.id,
      client: parsedInput.client,
      montant: parsedInput.montant,
    });
    if (!resultat.ok) returnServerError(MESSAGES_FACTURE[resultat.raison]);
    refresh();
    return { id: resultat.valeur.id };
  });
```

