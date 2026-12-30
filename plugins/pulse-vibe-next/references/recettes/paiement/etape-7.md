### 7. The offer and the action that opens the payment

Adapt the label and the price to the project.

<!-- fichier: src/features/paiement/constants/offre.ts -->
```ts
// src/features/paiement/constants/offre.ts
import type { Offre } from "@src/core/paiement/commande.entity";

// Le prix vit côté serveur : le navigateur ne choisit jamais le montant.
export const OFFRE: Offre = {
  libelle: "Accès complet",
  montantCentimes: 1900,
  devise: "eur",
};
```

The action assembles the objects (composition root): it creates `OuvrirPaiement` with the repository and the adapter, then redirects to the Stripe page. The adapter replaces `{SESSION_ID}` with the session identifier. Return addresses are built from `BETTER_AUTH_URL`, the declared public address, never from a request header. An offer already paid gives a message under the button.

<!-- fichier: src/features/paiement/actions/payer.action.ts -->
```ts
// src/features/paiement/actions/payer.action.ts
"use server";

import { StripePaiementAdapter } from "@src/adapters/payment/payment.adapter";
import { env } from "@src/config/env";
import { OuvrirPaiement } from "@src/core/paiement/use-cases/ouvrir-paiement.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleCommandeRepository } from "@src/db/paiement/commande.repository";
import { actionConnectee } from "@src/lib/safe-action";
import { redirect } from "next/navigation";
import { returnServerError } from "next-safe-action";
import { OFFRE } from "../constants/offre";

export const payerAction = actionConnectee
  .metadata({ nom: "payer" })
  .action(async ({ ctx }) => {
    // Adresse publique déclarée : les adresses de retour ne dépendent d'aucun en-tête de la requête.
    const site = env.BETTER_AUTH_URL;
    const ouvrir = new OuvrirPaiement(
      new DrizzleCommandeRepository(getDb()),
      new StripePaiementAdapter({
        cleSecrete: env.STRIPE_SECRET_KEY,
        secretWebhook: env.STRIPE_WEBHOOK_SECRET,
      }),
    );
    const ouverture = await ouvrir.executer({
      utilisateurId: ctx.utilisateur.id,
      offre: OFFRE,
      urlSucces: `${site}/paiement/merci?session_id={SESSION_ID}`,
      urlAnnulation: `${site}/paiement?annule=1`,
    });
    if (!ouverture.ok) {
      returnServerError("Vous avez déjà payé cette offre.");
    }
    redirect(ouverture.valeur.url);
  });
```
