### 11. Le renvoi vers la connexion

Dans `proxy.ts` (racine du projet), ajouter la page au `matcher`, en conservant les pages déjà listées par d'autres recettes (par exemple `/factures/:path*` de `liste`) :

<!-- remplacer-ligne: proxy.ts début: matcher: -->
```ts
  matcher: ["/compte/:path*", "/fichiers/:path*"],
```

Avec la recette `langues` : suivre `connexion`, étape 12.

La page reste protégée par `utilisateurConnecte()`, et le téléchargement par le Route Handler.

La page et les adresses de téléchargement dépendent de la session. Dans `next.config.ts`, ajouter les deux à `cheminsPrives` (aucun cache ne les garde), et les adresses de téléchargement à `cheminsNonIndexes` (un lien partagé ne finit pas dans un moteur de recherche) :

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

