### 12. The quick redirect to sign-in (`proxy.ts`)

`proxy.ts` goes at the project root, next to `app/`.

<!-- fichier: proxy.ts -->
```ts
// proxy.ts
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  // Seulement l'ouverture d'une page (GET). Une action (POST) continue jusqu'à
  // actionConnectee, qui répond « Connexion requise » dans le formulaire.
  if (request.method === "GET" && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Une ligne par page du groupe (connecte) : les groupes de routes n'apparaissent pas dans l'adresse.
  matcher: ["/compte/:path*"],
};
```

`getSessionCookie` only checks that the cookie exists (it also recognizes the production `__Secure-` prefix). It does not validate it: the real check stays in `utilisateurConnecte()` and `actionConnectee`.

For each signed-in page created later, add its address to the `matcher` (`"/factures/:path*"`). If the `langues` or `csp-stricte` recipe is applied: add it to `PAGES_CONNECTEES` instead, without `/:path*`.

Keep the `request.method === "GET"` test: a Server Action sends a POST to the page address; redirected by the proxy, it would stop without any message. It thus reaches `actionConnectee`, which answers « Connexion requise ».

The responses of signed-in pages and of the better-auth route depend on the session: in `next.config.ts`, add their addresses to `cheminsPrives` (no cache keeps them):

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette connexion : pages connectées et session.
  "/compte/:path*",
  "/api/auth/:path*",
```

For each signed-in page created later, also add its address to `cheminsPrives`.

