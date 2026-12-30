### 4. The token route

The browser requests the token when the form opens: the page stays static, and the token is never cached (`no-store`).

<!-- fichier: app/api/jeton-formulaire/route.ts -->
```ts
// app/api/jeton-formulaire/route.ts
// Jeton de délai d'un formulaire public, demandé par le navigateur à l'ouverture du formulaire.
import { env } from "@src/config/env";
import { NOM_FORMULAIRE } from "@src/lib/helpers/formulaire-public/champs";
import { JetonFormulaire } from "@src/lib/helpers/formulaire-public/jeton";
import { connection } from "next/server";

export async function GET(request: Request) {
  // Réponse calculée à chaque demande : l'heure fait partie du jeton.
  await connection();
  const formulaire = new URL(request.url).searchParams.get("formulaire") ?? "";
  if (!NOM_FORMULAIRE.test(formulaire)) {
    return Response.json({ erreur: "Formulaire inconnu." }, { status: 400 });
  }
  const jeton = new JetonFormulaire(env.FORMULAIRE_SECRET).signer(
    formulaire,
    Date.now(),
  );
  return Response.json({ jeton }, { headers: { "Cache-Control": "no-store" } });
}
```

