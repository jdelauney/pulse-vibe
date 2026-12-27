### 6. Le renvoi rapide et le cache

Dans `proxy.ts`, si la recette `langues` ou `csp-stricte` est appliquée : ajouter `"/admin"` à `PAGES_CONNECTEES`. Sinon, ajouter `/admin` au `matcher`, en gardant les lignes des autres recettes :

<!-- remplacer-ligne: proxy.ts début: matcher: [ -->
```ts
  matcher: ["/compte/:path*", "/admin/:path*"],
```

Les pages d'administration dépendent de la session : dans `next.config.ts`, les ajouter à `cheminsPrives` (aucun cache ne les garde) :

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette admin : pages d'administration.
  "/admin/:path*",
```

