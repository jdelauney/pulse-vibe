### 6. The quick redirect and the cache

In `proxy.ts`, if the `langues` or `csp-stricte` recipe is applied: add `"/admin"` to `PAGES_CONNECTEES`. Otherwise, add `/admin` to the `matcher`, keeping the other recipes' lines:

<!-- remplacer-ligne: proxy.ts début: matcher: [ -->
```ts
  matcher: ["/compte/:path*", "/admin/:path*"],
```

Administration pages depend on the session: in `next.config.ts`, add them to `cheminsPrives` (no cache keeps them):

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette admin : pages d'administration.
  "/admin/:path*",
```

