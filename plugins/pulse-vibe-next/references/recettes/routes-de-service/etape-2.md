### 2. The signature of a webhook

A webhook receives events from another service (shop, form tool, sending platform). Anyone can call its address: only the **signature** proves the event comes from the service. It is computed on the **raw body**, as received, before any JSON reading: one more space changes the signature, and `JSON.stringify(JSON.parse(corps))` breaks it.

This recipe's model, common among services:

- header `x-webhook-horodatage`: sending time, in seconds since 1970;
- header `x-webhook-signature`: `sha256=` followed by the hexadecimal HMAC-SHA256 of `<horodatage>.<corps>`, with `WEBHOOK_SECRET`;
- a gap of more than 5 minutes with the server time is refused: an intercepted event cannot be replayed the next day.

A service that signs differently (Stripe, GitHub, Shopify) has its documentation: adapt `signatureAttendue` to its format, or use its library (`paiement` recipe for Stripe). The comparison always goes through `secretEgal`, in constant time.

<!-- fichier: src/lib/securite/signature-webhook.ts -->
```ts
// src/lib/securite/signature-webhook.ts
import "server-only";
import { createHmac } from "node:crypto";
import { secretEgal } from "./secret-egal";

/** Écart toléré entre l'heure d'envoi et l'heure du serveur : 5 minutes. */
export const TOLERANCE_SECONDES = 300;

/** La signature d'un corps : « sha256= » suivi du HMAC-SHA256 hexadécimal de « <horodatage>.<corps> ». */
export function signatureAttendue(
  secret: string,
  horodatage: string,
  corps: string,
): string {
  const hmac = createHmac("sha256", secret)
    .update(`${horodatage}.${corps}`)
    .digest("hex");
  return `sha256=${hmac}`;
}

/** Vrai si la signature est celle du secret, pour ce corps, envoyée il y a moins de 5 minutes. */
export function signatureValide(entree: {
  corps: string;
  horodatage: string | null;
  signature: string | null;
  secret: string | undefined;
  maintenant?: number;
}): boolean {
  const { corps, horodatage, signature, secret } = entree;
  if (!secret || !horodatage || !signature) return false;
  if (!/^\d{1,12}$/.test(horodatage)) return false;
  const maintenant = entree.maintenant ?? Date.now();
  const ecart = Math.abs(maintenant / 1000 - Number(horodatage));
  if (ecart > TOLERANCE_SECONDES) return false;
  return secretEgal(signature, signatureAttendue(secret, horodatage, corps));
}
```
