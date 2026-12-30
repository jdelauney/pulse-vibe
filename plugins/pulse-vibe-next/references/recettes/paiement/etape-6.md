### 6. The payment adapter

`StripePaiementAdapter` implements the port `PasserellePaiement`: the Stripe client and the signature check live in `src/adapters/payment/`. Both keys arrive through the constructor (the action and the webhook read them in `env`). The client is created on first use: the site build does not need the key. Every Stripe failure becomes an `ErreurService("paiement", …)`: its message has no secret or personal data, and its `cause` keeps only technical fields (`name`, `type`, `code`, `requestId`, HTTP code), read one by one, never the original error text, which can quote an email address or a key (architecture.md §8). In the action, `safe-action` logs the failure and shows a generic message; the webhook of step 8 answers it with `reponseErreur()`.

`lireEvenement` receives the **raw** body: the signature covers these exact bytes. A false signature gives `echec("signature-invalide")`, without throwing.

<!-- fichier: src/adapters/payment/payment.adapter.ts -->
```ts
// src/adapters/payment/payment.adapter.ts
import "server-only";
import type {
  EvenementPaiement,
  Offre,
} from "@src/core/paiement/commande.entity";
import type { ErreurPaiement } from "@src/core/paiement/paiement.errors";
import type { PasserellePaiement } from "@src/core/paiement/passerelle-paiement.port";
import { echec, ok, type Result } from "@src/core/shared/result";
import { ErreurService } from "@src/lib/errors/erreur-service";
import Stripe from "stripe";

const EVENEMENTS_DE_PAIEMENT = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

/** Un paiement encaissé : un événement de paiement dont la session est « paid » et porte une commande. */
function confirmationDe(
  evenement: Stripe.Event,
): EvenementPaiement["confirmation"] {
  if (!EVENEMENTS_DE_PAIEMENT.has(evenement.type)) {
    return null;
  }
  const session = evenement.data.object as Stripe.Checkout.Session;
  if (session.payment_status !== "paid" || !session.client_reference_id) {
    return null;
  }
  return {
    commandeId: session.client_reference_id,
    // Sans montant, aucune commande ne correspond : -1 laisse la commande en attente.
    montantCentimes: session.amount_total ?? -1,
    // Comparée à celle de la commande : 1900 yens ne paient pas 19 €.
    devise: session.currency ?? "",
  };
}

/**
 * Champs techniques de l'erreur de Stripe, sans son texte : le texte peut citer une adresse
 * e-mail, un nom ou une clé.
 */
function causeTechnique(erreur: unknown) {
  const brute = (erreur ?? {}) as Record<string, unknown>;
  const texte = (v: unknown) => (typeof v === "string" ? v : undefined);
  return {
    name: texte(brute.name),
    type: texte(brute.type),
    code: texte(brute.code),
    requestId: texte(brute.requestId),
    statusCode:
      typeof brute.statusCode === "number" ? brute.statusCode : undefined,
  };
}

function panneDePaiement(erreur: unknown): ErreurService {
  return new ErreurService("paiement", "Le service de paiement a échoué", {
    cause: causeTechnique(erreur),
  });
}

/** Les deux clés de Stripe, lues dans `env` par celui qui assemble les objets. */
export type ConfigStripe = {
  cleSecrete: string;
  secretWebhook: string;
};

/**
 * La seule porte de sortie vers Stripe. Toute panne devient une ErreurService("paiement", …)
 * sans secret ni donnée personnelle.
 */
export class StripePaiementAdapter implements PasserellePaiement {
  private client: Stripe | undefined;

  constructor(private readonly config: ConfigStripe) {}

  // Client créé à la première utilisation : la construction du site n'a pas besoin de la clé.
  private obtenirClient(): Stripe {
    this.client ??= new Stripe(this.config.cleSecrete);
    return this.client;
  }

  async creerSession(params: {
    commandeId: string;
    offre: Offre;
    urlSucces: string;
    urlAnnulation: string;
  }): Promise<{ id: string; url: string }> {
    let session: Stripe.Checkout.Session;
    try {
      session = await this.obtenirClient().checkout.sessions.create({
        mode: "payment",
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: params.offre.devise,
              unit_amount: params.offre.montantCentimes,
              product_data: { name: params.offre.libelle },
            },
          },
        ],
        client_reference_id: params.commandeId,
        metadata: { commandeId: params.commandeId },
        locale: "fr",
        success_url: params.urlSucces.replace(
          "{SESSION_ID}",
          "{CHECKOUT_SESSION_ID}",
        ),
        cancel_url: params.urlAnnulation,
      });
    } catch (erreur) {
      throw panneDePaiement(erreur);
    }
    if (!session.url) {
      throw new ErreurService(
        "paiement",
        "Le service de paiement n'a pas donné d'adresse de paiement",
      );
    }
    return { id: session.id, url: session.url };
  }

  async sessionOuverte(id: string): Promise<string | null> {
    let session: Stripe.Checkout.Session;
    try {
      session = await this.obtenirClient().checkout.sessions.retrieve(id);
    } catch (erreur) {
      throw panneDePaiement(erreur);
    }
    return session.status === "open" && session.url ? session.url : null;
  }

  // La signature porte sur les octets exacts du corps : il arrive brut, jamais relu ni transformé.
  lireEvenement(
    corps: string,
    signature: string,
  ): Result<EvenementPaiement, ErreurPaiement> {
    const stripe = this.obtenirClient();
    let evenement: Stripe.Event;
    try {
      evenement = stripe.webhooks.constructEvent(
        corps,
        signature,
        this.config.secretWebhook,
      );
    } catch {
      return echec("signature-invalide");
    }
    return ok({
      id: evenement.id,
      type: evenement.type,
      confirmation: confirmationDe(evenement),
    });
  }
}
```
