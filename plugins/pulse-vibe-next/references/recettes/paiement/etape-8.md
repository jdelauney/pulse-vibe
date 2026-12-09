### 8. Le webhook

Dans un Route Handler de Next.js 16, le corps brut s'obtient avec `lireCorpsBorne(requete, TAILLE_MAX)` (texte tel quel, jamais au-delà de 512 Ko), lu **une seule fois**, avant toute autre lecture. Le fichier du webhook assemble les objets : l'adapter vérifie la signature, puis le use-case `ConfirmerPaiement` traite l'événement. Une signature fausse répond 400, sans rien écrire du message dans le journal. Une panne (base, Stripe) répond avec `reponseErreur()` : Stripe renvoie alors le message plus tard.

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

Appelée depuis d'autres sites, la route du webhook ne vérifie pas l'origine : `tests/securite.test.ts` l'accepte avec sa raison.

<!-- ajout: tests/securite.test.ts après: const ROUTES_SANS_ORIGINE: Record<string, string> = { -->
```ts
  "app/api/stripe/webhook/route.ts": "signature de Stripe vérifiée",
```
