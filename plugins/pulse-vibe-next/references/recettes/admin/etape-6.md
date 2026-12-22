### 6. Le renvoi rapide et le cache

Dans `proxy.ts`, ajouter `/admin` au `matcher` (recette `langues` appliquée : ajoutez plutôt `"/admin"` à `PAGES_CONNECTEES`) :

<!-- remplacer-ligne: proxy.ts début: matcher: [ -->
```ts
  matcher: ["/compte/:path*", "/admin/:path*"],
```

Dans `next.config.ts`, les pages d'administration dépendent de la session :

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette admin : pages d'administration.
  "/admin/:path*",
```

