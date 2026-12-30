### 10. The proxy: login and languages

Replace `proxy.ts` (at the root). The `matcher` now covers every page (next-intl needs it); the list `PAGES_CONNECTEES` takes the lines of the old `matcher`, without `/:path*` (add `"/factures"`, `"/fichiers"`, `"/paiement"` when these recipes are applied, and each logged-in page added later). The redirect to the login comes first, in the language of the address, and only when a page opens (GET). next-intl then handles the prefix, the language detection and the rewrite to `/[locale]/…`.

<!-- fichier: proxy.ts -->
```ts
// proxy.ts
import { routing } from "@src/config/i18n";
import { cheminDansLaLangue, separerLangue } from "@src/lib/i18n/chemins";
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

const gererLangue = createMiddleware(routing);

// Pages du groupe (connecte), écrites sans préfixe de langue
// (les anciennes lignes du matcher, sans « /:path* »).
const PAGES_CONNECTEES = ["/compte"];

export function proxy(request: NextRequest) {
  const { langue, chemin } = separerLangue(request.nextUrl.pathname);
  const estConnectee = PAGES_CONNECTEES.some(
    (page) => chemin === page || chemin.startsWith(`${page}/`),
  );

  // 1. Renvoi rapide vers la connexion, dans la langue de l'adresse (présence du cookie seulement).
  // Seulement l'ouverture d'une page (GET) : une action (POST) continue jusqu'à actionConnectee,
  // qui répond « Connexion requise » dans le formulaire.
  if (request.method === "GET" && estConnectee && !getSessionCookie(request)) {
    return NextResponse.redirect(
      new URL(cheminDansLaLangue(langue, "/connexion"), request.url),
    );
  }
  // 2. Langue : préfixe, détection, puis réécriture vers /[locale]/… par next-intl.
  return gererLangue(request);
}

export const config = {
  // Toutes les pages, sauf /api, /trpc, /_next, /_vercel et les fichiers (adresse avec un point).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
```


The logged-in pages also have an address with the language (`/en/compte`): in `next.config.ts`, so that no cache keeps them, add to `cheminsPrives` each line of `PAGES_CONNECTEES` preceded by `/:langue` and followed by `/:path*`:

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette langues : pages connectées avec le préfixe de langue.
  "/:langue/compte/:path*",
```
