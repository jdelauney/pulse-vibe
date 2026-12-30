### 3. An example: link preview

The signed-in user pastes an address; the site shows the page title. To adapt this example (image import, feed reading), change only how the content is read; keep `recupererAdresse`.

The title, extracted from the received text and cut to 200 characters, displays as text: React escapes it. Never use `dangerouslySetInnerHTML` with content from another site.

<!-- fichier: src/features/apercus/titre-de-page.ts -->
```ts
// src/features/apercus/titre-de-page.ts
const ENTITES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/** Le titre d'une page HTML, en texte simple, coupé à 200 caractères ; null s'il manque. */
export function titreDePage(html: string): string | null {
  const trouve = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!trouve?.[1]) return null;
  const titre = trouve[1]
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITES[e] ?? e)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  return titre === "" ? null : titre;
}
```

The action goes through `actionConnectee`: a visitor without an account does not make the server work. Each call fetches a page from another site: with the `limite` recipe, add a per-account rule (for example 20 previews per minute). A refusal and a failure give the same message, without detail.

<!-- fichier: src/features/apercus/actions/apercu-lien.action.ts -->
```ts
// src/features/apercus/actions/apercu-lien.action.ts
"use server";

import { actionConnectee } from "@src/lib/safe-action";
import { recupererAdresse } from "@src/lib/securite/recuperer-adresse";
import { returnServerError } from "next-safe-action";
import { z } from "zod";
import { titreDePage } from "../titre-de-page";

const MESSAGE_ILLISIBLE = "Cette adresse ne peut pas être lue.";

async function lireTitre(adresse: string): Promise<string | null> {
  try {
    const reponse = await recupererAdresse(adresse, { tailleMax: 512 * 1024 });
    if (reponse.statut !== 200 || !reponse.type?.startsWith("text/html"))
      return null;
    return titreDePage(new TextDecoder().decode(reponse.corps));
  } catch {
    // Adresse refusée, délai dépassé, site injoignable : la même réponse.
    return null;
  }
}

export const apercuLienAction = actionConnectee
  .metadata({ nom: "apercuLien" })
  .inputSchema(z.object({ adresse: z.string().trim().min(1).max(2000) }))
  .action(async ({ parsedInput }) => {
    const titre = await lireTitre(parsedInput.adresse);
    if (!titre) returnServerError(MESSAGE_ILLISIBLE);
    return { titre };
  });
```

A recipe that calls an entered address (remote image, feed, another site's API) uses `recupererAdresse` instead of `fetch()`. The pack's end-of-turn check reports a server-side `fetch(variable)` (finding `adresse-variable`).
