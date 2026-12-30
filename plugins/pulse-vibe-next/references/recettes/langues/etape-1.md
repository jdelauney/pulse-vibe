### 1. The routing

With `localePrefix: "as-needed"`, the French addresses stay unchanged (e-mail links, Stripe return, redirects of the actions of `connexion`, bookmarks); English gets the prefix `/en`. This configuration is read at startup, so it lives in `src/config/`.

<!-- fichier: src/config/i18n.ts -->
```ts
// src/config/i18n.ts
import { defineRouting } from "next-intl/routing";

// Langues du site, lues au démarrage par le proxy, la navigation et les pages.
export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  // Le français garde ses adresses sans préfixe (/compte) ; l'anglais a le sien (/en/compte).
  localePrefix: "as-needed",
});

export type Langue = (typeof routing.locales)[number];
```

