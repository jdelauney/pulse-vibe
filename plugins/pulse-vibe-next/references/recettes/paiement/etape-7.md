### 7. L'offre et l'action qui ouvre le paiement

Adaptez le libellé et le prix au projet.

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

L'action assemble les objets (racine de composition) : elle crée `OuvrirPaiement` avec le repository et l'adapter, puis redirige vers la page de Stripe. `{SESSION_ID}` est remplacé par l'adapter avec l'identifiant de la session. Les adresses de retour partent de `BETTER_AUTH_URL`, l'adresse publique déclarée, jamais d'un en-tête de la requête. Une offre déjà payée donne un message sous le bouton.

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
