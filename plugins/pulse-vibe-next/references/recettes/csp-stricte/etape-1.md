### 1. A second policy, with a nonce on every visit

The skeleton's CSP (`next.config.ts`) keeps `'unsafe-inline'` in `script-src`: Next.js writes scripts in every page, and nothing else allows them on a prerendered page. A script injected through a flaw (XSS) would therefore pass too.

This recipe adds a **second policy**, served in the same header. The browser applies both: a script must satisfy one **and** the other. The second policy allows only the scripts and `<style>` that carry the **nonce**, a random value drawn by the server on every visit. The first stays as is, with the sources added by the other recipes (Turnstile, S3, speed measurement): nothing to copy over.

`'strict-dynamic'` lets through the scripts loaded by a script that carries the nonce (Next.js chunks, Turnstile widget, speed measurement). `style-src-attr 'unsafe-inline'` keeps the `style="…"` attributes React writes: they have no selector and no `@import`, so nothing to exfiltrate.

In development, the second policy is not served: Next.js hot reload writes scripts without a nonce. Check on the built site.

<!-- fichier: src/lib/securite/csp-stricte.ts -->
```ts
// src/lib/securite/csp-stricte.ts
import { type NextRequest, NextResponse } from "next/server";

/** Nonce de 128 bits, nouveau à chaque visite. */
export function nouveauNonce(): string {
  const octets = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...octets));
}

/** La seconde politique : seuls les scripts et les <style> qui portent le nonce. */
export function politiqueAvecNonce(nonce: string): string {
  return [
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
  ].join("; ");
}

/**
 * Laisse la page se rendre avec un nonce (lu par Next.js et par le layout racine dans x-nonce),
 * et sert les deux politiques. Celle du nonce passe en premier : Next.js lit le nonce dans le
 * premier script-src de l'en-tête.
 */
export function suiteAvecNonce(
  requete: NextRequest,
  cspDuSite: string,
  nonce: string = nouveauNonce(),
): NextResponse {
  if (process.env.NODE_ENV === "development") return NextResponse.next();
  const politique = politiqueAvecNonce(nonce);
  const entetes = new Headers(requete.headers);
  entetes.set("x-nonce", nonce);
  entetes.set("Content-Security-Policy", politique);
  const reponse = NextResponse.next({ request: { headers: entetes } });
  // Deux politiques séparées par une virgule : le navigateur applique les deux.
  reponse.headers.set("Content-Security-Policy", `${politique}, ${cspDuSite}`);
  return reponse;
}
```

The proxy needs the site's CSP: export it in `next.config.ts`.

<!-- remplacer-ligne: next.config.ts début: const csp = [ -->
```ts
// Exportée pour proxy.ts (recette csp-stricte), qui la sert avec la politique du nonce.
export const csp = [
```

`proxy.ts` now applies to **all pages**, to give them a nonce. The redirect to sign-in applies only to the `PAGES_CONNECTEES` list: carry over the lines of the old `matcher`, without `/:path*` (add `"/factures"`, `"/fichiers"`, `"/paiement"` when these recipes are applied, and every signed-in page added later).

<!-- fichier: proxy.ts -->
```ts
// proxy.ts
import { suiteAvecNonce } from "@src/lib/securite/csp-stricte";
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";
import { csp } from "./next.config";

// Pages du groupe (connecte) (les anciennes lignes du matcher, sans « /:path* »).
const PAGES_CONNECTEES = ["/compte"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const estConnectee = PAGES_CONNECTEES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`),
  );
  // 1. Renvoi rapide vers la connexion (présence du cookie seulement). Seulement l'ouverture d'une
  // page (GET) : une action (POST) continue jusqu'à actionConnectee.
  if (request.method === "GET" && estConnectee && !getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  // 2. Toutes les pages : rendues avec un nonce, servies avec les deux politiques.
  return suiteAvecNonce(request, csp);
}

export const config = {
  matcher: [
    {
      // Les pages ; pas /api, ni les fichiers de Next.js, ni les icônes, robots.txt et sitemap.xml
      // (ils gardent la CSP de next.config.ts).
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|robots.txt|sitemap.xml).*)",
      // Les préchargements de liens n'affichent rien : pas de nonce à leur donner.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
```

Without the `connexion` recipe, the proxy is reduced to the second part:

```ts
// proxy.ts (projet sans connexion)
import { suiteAvecNonce } from "@src/lib/securite/csp-stricte";
import type { NextRequest } from "next/server";
import { csp } from "./next.config";

export function proxy(request: NextRequest) {
  return suiteAvecNonce(request, csp);
}

// config : le même matcher que ci-dessus.
```
