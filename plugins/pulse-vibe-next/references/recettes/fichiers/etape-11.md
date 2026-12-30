### 11. The redirect to sign-in

In `proxy.ts` (project root), add the page to the `matcher`, keeping the pages other recipes already listed (for example `/factures/:path*` from `liste`):

<!-- remplacer-ligne: proxy.ts début: matcher: -->
```ts
  matcher: ["/compte/:path*", "/fichiers/:path*"],
```

With the `langues` or `csp-stricte` recipe: follow `connexion`, step 12.

The page stays protected by `utilisateurConnecte()`, and the download by the Route Handler.

The page and the download addresses depend on the session. In `next.config.ts`, add both to `cheminsPrives` (no cache keeps them), and the download addresses to `cheminsNonIndexes` (a shared link stays out of search engines):

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette fichiers : page et téléchargements.
  "/fichiers/:path*",
  "/api/fichiers/:path*",
```

<!-- ajout: next.config.ts après: const cheminsNonIndexes: string[] = [ -->
```ts
  // Recette fichiers : téléchargements.
  "/api/fichiers/:path*",
```

