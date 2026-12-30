### 5. On-demand cache refresh

A public page read from cache (`"use cache"` and `cacheTag`, `seo` recipe) updates when a site action calls `updateTag`. When the content changes **elsewhere** (editing tool, import, script), the tool that changed it calls this route with `REVALIDATION_SECRET`.

The route accepts only the tags on its list: a caller cannot clear the site's whole cache, and an unknown tag answers 400. `revalidateTag(…, "max")` marks the content as stale; the next visit still gets the old one and triggers the re-read; later visits see the new one.

<!-- fichier: app/api/revalidation/route.ts -->
```ts
// app/api/revalidation/route.ts
import { env } from "@src/config/env";
import { lireCorpsBorne } from "@src/lib/securite/corps-borne";
import {
  refuse,
  secretManquant,
} from "@src/lib/securite/reponses-de-service";
import { porteurValide } from "@src/lib/securite/secret-egal";
import { revalidateTag } from "next/cache";
import { z } from "zod";

// Les étiquettes de cache que ce service peut rafraîchir (constantes cache-tags.ts des fonctionnalités).
const ETIQUETTES = ["contenus"] as const;

const demandeSchema = z.object({ etiquette: z.enum(ETIQUETTES) });

export async function POST(requete: Request) {
  const secret = env.REVALIDATION_SECRET;
  if (!secret) return secretManquant("REVALIDATION_SECRET");
  if (!porteurValide(requete.headers.get("authorization"), secret))
    return refuse();
  const corps = await lireCorpsBorne(requete, 1024);
  if (corps === null) return new Response(null, { status: 413 });

  let donnees: unknown;
  try {
    donnees = JSON.parse(corps);
  } catch {
    return new Response(null, { status: 400 });
  }
  const demande = demandeSchema.safeParse(donnees);
  if (!demande.success) return new Response(null, { status: 400 });

  revalidateTag(demande.data.etiquette, "max");
  return Response.json({ rafraichi: demande.data.etiquette });
}
```

<!-- ajout: tests/securite.test.ts après: const ROUTES_SANS_ORIGINE: Record<string, string> = { -->
```ts
  "app/api/revalidation/route.ts":
    "secret REVALIDATION_SECRET vérifié en temps constant (routes-de-service)",
```

Call from a script or another service (the secret is read from a variable, never written in clear in a shared file):

```bash
curl -fsS -X POST "$SITE_URL/api/revalidation" \
  -H "Authorization: Bearer $REVALIDATION_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"etiquette":"contenus"}'
```
