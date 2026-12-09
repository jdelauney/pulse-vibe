### 3. Un exemple : l'aperçu d'un lien

La personne connectée colle une adresse ; le site affiche le titre de la page. Exemple à adapter (import d'une image, lecture d'un flux) : seule la lecture du contenu change, `recupererAdresse` reste.

Le titre est extrait du texte reçu, coupé à 200 caractères, et s'affiche comme du texte : React l'échappe. Jamais de `dangerouslySetInnerHTML` avec un contenu venu d'un autre site.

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

L'action passe par `actionConnectee` : un visiteur sans compte ne fait pas travailler le serveur. Chaque appel va chercher une page sur un autre site : avec la recette `limite`, ajoutez une règle par compte (par exemple 20 aperçus par minute). Un refus ou une panne donnent le même message, sans détail : la réponse ne dit pas si une adresse interne existe.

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

Une recette qui ajoute un appel à une adresse saisie (image distante, flux, API d'un autre site) passe par `recupererAdresse` à la place de `fetch()`. Le contrôle de fin de tour du pack signale un `fetch(variable)` côté serveur (constat `adresse-variable`).
