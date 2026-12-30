### 6. A real 404 for an unknown `slug`

With Cache Components, an unknown address of this segment answers **200 with `noindex`** to Googlebot and AI robots (the prerendered shell leaves before `notFound()`); Google removes it from results but counts it as a "soft 404". For a real 404, check existence in `proxy.ts` (at the root), which acts before rendering. A `slug` outside the format (`^[a-z0-9-]{1,100}$`) answers 404 without a query. For the others, the proxy calls `existePubliee` of `DrizzleRealisationRepository`: the only database read allowed in the proxy, on an indexed column, never the whole content. If the database is unavailable, the proxy logs a fixed message (`logger.warn`, without request data) and lets the page answer: a "soft 404" is better than a 500 error for the whole segment.

<!-- fichier: proxy.ts -->
```ts
// proxy.ts (à fusionner avec le proxy existant de la recette connexion)
import { getDb } from "@src/db/db-client";
import { DrizzleRealisationRepository } from "@src/db/realisations/realisation.repository";
import { logger } from "@src/lib/logger";
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Page publique : un slug sans contenu publié répond 404 avant le rendu (vrai 404 pour les robots).
  if (pathname.startsWith("/realisations/")) {
    const slug = pathname.split("/")[2] ?? "";
    // Un slug hors du format (lettres minuscules, chiffres, tirets) répond 404 sans toucher la base.
    if (!/^[a-z0-9-]{1,100}$/.test(slug)) {
      return NextResponse.rewrite(new URL("/introuvable", request.url));
    }
    try {
      const realisations = new DrizzleRealisationRepository(getDb());
      if (!(await realisations.existePubliee(slug))) {
        // Adresse sans page : Next.js répond 404 avec app/not-found.tsx.
        return NextResponse.rewrite(new URL("/introuvable", request.url));
      }
    } catch {
      // Base indisponible : la page décide (404 « soft ») plutôt qu'une erreur 500 pour tout le segment.
      logger.warn("Proxy : vérification d'existence impossible");
    }
    return NextResponse.next();
  }

  // Pages connectées : seulement l'ouverture d'une page (GET). Une action (POST) continue jusqu'à
  // actionConnectee, qui répond « Connexion requise » dans le formulaire.
  if (request.method === "GET" && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Une ligne par page du groupe (connecte) : les groupes de routes n'apparaissent pas dans l'adresse.
  matcher: ["/compte/:path*", "/factures/:path*", "/realisations/:slug"],
};
```

The `realisations` block comes first and returns: a public page is never redirected to sign-in. Keep a single `proxy` function and merge the `matcher` lists (the file shows `compte` and `factures`; keep the project's lines).

