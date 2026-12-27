### 5. Le rafraîchissement du cache à la demande

Une page publique lue en cache (`"use cache"` et `cacheTag`, recette `seo`) se met à jour quand une action du site appelle `updateTag`. Quand le contenu change **ailleurs** (outil d'édition, import, script), l'outil qui l'a changé appelle cette route avec `REVALIDATION_SECRET`.

La route accepte seulement les étiquettes de sa liste : un appelant ne vide pas tout le cache du site, et une étiquette inconnue répond 400. `revalidateTag(…, "max")` marque le contenu comme ancien ; la visite suivante reçoit encore l'ancien et lance la relecture ; celles d'après voient le nouveau.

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

Appel depuis un script ou un autre service (le secret se lit dans une variable, jamais écrit en clair dans un fichier partagé) :

```bash
curl -fsS -X POST "$SITE_URL/api/revalidation" \
  -H "Authorization: Bearer $REVALIDATION_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"etiquette":"contenus"}'
```
