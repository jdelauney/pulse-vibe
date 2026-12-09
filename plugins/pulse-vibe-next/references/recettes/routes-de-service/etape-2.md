### 2. La signature d'un webhook

Un webhook reçoit des événements d'un autre service (boutique, outil de formulaire, plateforme d'envoi). N'importe qui peut appeler son adresse : seule la **signature** prouve que l'événement vient du service. Elle se calcule sur le **corps brut**, tel que reçu, avant toute lecture en JSON : un espace de plus change la signature.

Le modèle de cette recette, courant chez les services :

- en-tête `x-webhook-horodatage` : l'heure d'envoi, en secondes depuis 1970 ;
- en-tête `x-webhook-signature` : `sha256=` suivi du HMAC-SHA256, en hexadécimal, de `<horodatage>.<corps>`, avec `WEBHOOK_SECRET` ;
- un écart de plus de 5 minutes avec l'heure du serveur est refusé : un événement intercepté ne se rejoue pas le lendemain.

Un service qui signe autrement (Stripe, GitHub, Shopify) a sa documentation : adaptez `signatureAttendue` à son format, ou utilisez sa bibliothèque (recette `paiement` pour Stripe). La comparaison passe toujours par `secretEgal`, en temps constant.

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
