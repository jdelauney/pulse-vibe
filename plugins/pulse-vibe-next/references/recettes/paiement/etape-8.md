### 8. The webhook

Read the raw body **once only**, before any other read, with `lireCorpsBorne(requete, TAILLE_MAX)` (text as is, never beyond 512 KB), and pass it unchanged to the adapter: a transformed body makes the signature always invalid. The webhook file assembles the objects: the adapter checks the signature, then the use case `ConfirmerPaiement` processes the event. A false signature answers 400, without writing anything from the message in the log. A failure (database, Stripe) answers with `reponseErreur()`: Stripe then resends the message later.

<!-- fichier: src/features/paiement/webhooks/stripe-paiement.webhook.ts -->
```ts
// src/features/paiement/webhooks/stripe-paiement.webhook.ts
import { StripePaiementAdapter } from "@src/adapters/payment/payment.adapter";
import { env } from "@src/config/env";
import { ConfirmerPaiement } from "@src/core/paiement/use-cases/confirmer-paiement.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleCommandeRepository } from "@src/db/paiement/commande.repository";
import { reponseErreur } from "@src/lib/errors/reponse-erreur";
import { logger } from "@src/lib/logger";
import { lireCorpsBorne } from "@src/lib/securite/corps-borne";

// Un événement de Stripe pèse quelques kilo-octets : au-delà, ce n'est pas Stripe.
const TAILLE_MAX = 512 * 1024;

/** Reçoit un message de Stripe : signature vérifiée par l'adapter, puis traitement une seule fois par événement. */
export async function recevoirWebhookStripe(
  requete: Request,
): Promise<Response> {
  const signature = requete.headers.get("stripe-signature");
  if (!signature) {
    return new Response("Signature absente.", { status: 400 });
  }
  // Corps brut, lu une seule fois et tel quel : la signature porte sur ces octets exacts.
  const corps = await lireCorpsBorne(requete, TAILLE_MAX);
  if (corps === null) {
    return new Response("Message trop long.", { status: 413 });
  }

  try {
    const paiement = new StripePaiementAdapter({
      cleSecrete: env.STRIPE_SECRET_KEY,
      secretWebhook: env.STRIPE_WEBHOOK_SECRET,
    });
    const lecture = paiement.lireEvenement(corps, signature);
    if (!lecture.ok) {
      // Le journal ne reçoit ni le corps ni la signature.
      logger.warn("Webhook Stripe refusé : signature invalide");
      return new Response("Signature invalide.", { status: 400 });
    }
    const evenement = lecture.valeur;
    const confirmer = new ConfirmerPaiement(
      new DrizzleCommandeRepository(getDb()),
    );
    const resultat = await confirmer.executer(evenement);
    logger.info(
      { evenementId: evenement.id, type: evenement.type, resultat },
      "Webhook Stripe traité",
    );
    return Response.json({ recu: true });
  } catch (erreur) {
    // Une panne répond 500 ou 503 : Stripe renvoie le message plus tard.
    return reponseErreur(erreur, "Webhook Stripe");
  }
}
```

<!-- fichier: app/api/stripe/webhook/route.ts -->
```ts
// app/api/stripe/webhook/route.ts
import { recevoirWebhookStripe } from "@src/features/paiement/webhooks/stripe-paiement.webhook";

export async function POST(requete: Request) {
  return recevoirWebhookStripe(requete);
}
```

Register the webhook route, protected by the Stripe signature, in `tests/securite.test.ts`:

<!-- ajout: tests/securite.test.ts après: const ROUTES_SANS_ORIGINE: Record<string, string> = { -->
```ts
  "app/api/stripe/webhook/route.ts": "signature de Stripe vérifiée",
```
