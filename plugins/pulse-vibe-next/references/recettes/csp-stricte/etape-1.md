### 1. Une seconde politique, avec un nonce à chaque visite

La CSP du squelette (`next.config.ts`) garde `'unsafe-inline'` dans `script-src` : Next.js écrit des scripts dans chaque page, et rien d'autre ne les autorise sur une page prérendue. Un script injecté par une faille (XSS) passerait donc aussi.

Cette recette ajoute une **seconde politique**, servie dans le même en-tête. Le navigateur applique les deux : un script doit satisfaire l'une **et** l'autre. La seconde politique n'autorise que les scripts et les `<style>` qui portent le **nonce**, une valeur tirée au hasard par le serveur à chaque visite. La première reste telle quelle, avec les sources ajoutées par les autres recettes (Turnstile, S3, mesure de vitesse) : rien à recopier.

`'strict-dynamic'` laisse passer les scripts chargés par un script qui porte le nonce (morceaux de Next.js, widget Turnstile, mesure de vitesse). `style-src-attr 'unsafe-inline'` garde les attributs `style="…"` que React écrit : ils n'ont ni sélecteur ni `@import`, donc rien à exfiltrer.

En développement, la seconde politique n'est pas servie : le rechargement à chaud de Next.js écrit des scripts sans nonce.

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

Le proxy a besoin de la CSP du site : l'exporter dans `next.config.ts`.

<!-- remplacer-ligne: next.config.ts début: const csp = [ -->
```ts
// Exportée pour proxy.ts (recette csp-stricte), qui la sert avec la politique du nonce.
export const csp = [
```

`proxy.ts` s'applique maintenant à **toutes les pages**, pour leur donner un nonce. Le renvoi vers la connexion vaut seulement pour la liste `PAGES_CONNECTEES` : y reprendre les lignes de l'ancien `matcher`, sans `/:path*` (ajouter `"/factures"`, `"/fichiers"`, `"/paiement"` quand ces recettes sont appliquées, et chaque page connectée ajoutée ensuite).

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

Sans la recette `connexion`, le proxy se réduit à la seconde partie :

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
