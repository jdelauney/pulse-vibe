### 11. The Cloudflare widget and the variables

In the Cloudflare dashboard: open **Turnstile** and add a widget, with the site's domain and `localhost`. Copy the site key and the secret key to `.env`:

```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=VOTRE_CLE_ICI
```

Add the two names to `.env.example`:

<!-- ajout: .env.example -->
```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
```

The site key is public: it goes in `src/config/env-public.ts`, which becomes:

<!-- fichier: src/config/env-public.ts -->
```ts
// src/config/env-public.ts
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { optionsCommunes } from "./env-commun";

// Variables publiques (NEXT_PUBLIC_…), les seules qu'un composant client peut lire :
// importer `envPublic` depuis ce fichier. Une recette qui ajoute une variable publique la déclare
// dans `client` et dans `experimental__runtimeEnv`. Les secrets vont dans env.ts.
export const envPublic = createEnv({
  client: {
    // Recette formulaire-public, option Turnstile : clé de site du widget, publique.
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  },
  // Next.js n'inscrit dans le code du navigateur que les lectures écrites en entier.
  experimental__runtimeEnv: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  },
  ...optionsCommunes,
});
```

If the project already has other public variables, keep the file and add only the two `NEXT_PUBLIC_TURNSTILE_SITE_KEY` lines, and `import { z } from "zod";` if missing. The secret key goes in `src/config/env.ts`, in `server: { … }`:

<!-- ajout: src/config/env.ts après: server: { -->
```ts
    // Recette formulaire-public, option Turnstile : clé secrète du widget (Cloudflare).
    TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
```

Also in `env.ts`, add a check that requires the two keys together: only one would block each submission, or leave the server without a check. It joins the skeleton's `verificationsCroisees` list, just after its declaration:

<!-- ajout: src/config/env.ts après: const verificationsCroisees: VerificationCroisee[] = []; -->
```ts
// Recette formulaire-public, option Turnstile : les deux clés vont ensemble
// (la clé de site est dans env-public.ts).
verificationsCroisees.push((valeurs, ctx) => {
  const cleSite = envPublic.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!cleSite === !valeurs.TURNSTILE_SECRET_KEY) return;
  ctx.addIssue({
    code: "custom",
    path: [cleSite ? "TURNSTILE_SECRET_KEY" : "NEXT_PUBLIC_TURNSTILE_SITE_KEY"],
    message: "les deux clés Turnstile vont ensemble",
  });
});
```
