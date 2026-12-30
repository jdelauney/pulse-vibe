### 4. The incoming webhook

Keep this order, from cheapest to most expensive:

1. secret set, otherwise 503;
2. body read **without exceeding 64 KB** (`lireCorpsBorne`), otherwise 413;
3. signature and timestamp checked on the raw body, otherwise 401;
4. content checked (identifier and type), otherwise 400;
5. event processed only once.

Nothing from the event is returned in the response, and the log records neither the body nor the signature.

<!-- fichier: app/api/webhooks/entrant/route.ts -->
```ts
// app/api/webhooks/entrant/route.ts
import { env } from "@src/config/env";
import { RecevoirEvenement } from "@src/core/evenements/use-cases/recevoir-evenement.use-case";
import { getDb } from "@src/db/db-client";
import { DrizzleEvenementRepository } from "@src/db/evenements/evenement.repository";
import { traiterEvenement } from "@src/features/webhooks/traiter-evenement";
import { lireCorpsBorne } from "@src/lib/securite/corps-borne";
import {
  refuse,
  secretManquant,
} from "@src/lib/securite/reponses-de-service";
import { signatureValide } from "@src/lib/securite/signature-webhook";
import { z } from "zod";

const TAILLE_MAX = 64 * 1024;

const evenementSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(100),
});

export async function POST(requete: Request) {
  const secret = env.WEBHOOK_SECRET;
  if (!secret) return secretManquant("WEBHOOK_SECRET");
  const corps = await lireCorpsBorne(requete, TAILLE_MAX);
  if (corps === null) return new Response(null, { status: 413 });
  const valide = signatureValide({
    corps,
    horodatage: requete.headers.get("x-webhook-horodatage"),
    signature: requete.headers.get("x-webhook-signature"),
    secret,
  });
  if (!valide) return refuse();

  let donnees: unknown;
  try {
    donnees = JSON.parse(corps);
  } catch {
    return new Response(null, { status: 400 });
  }
  const evenement = evenementSchema.safeParse(donnees);
  if (!evenement.success) return new Response(null, { status: 400 });

  const recevoir = new RecevoirEvenement(
    new DrizzleEvenementRepository(getDb()),
    traiterEvenement,
  );
  const resultat = await recevoir.executer(evenement.data);
  return Response.json({ resultat });
}
```

The route has no origin check: a service sends no `Origin` header. Register it in `ROUTES_SANS_ORIGINE` of `tests/securite.test.ts`, with its reason:

<!-- ajout: tests/securite.test.ts après: const ROUTES_SANS_ORIGINE: Record<string, string> = { -->
```ts
  "app/api/webhooks/entrant/route.ts":
    "signature HMAC du corps et horodatage vérifiés (routes-de-service)",
```
