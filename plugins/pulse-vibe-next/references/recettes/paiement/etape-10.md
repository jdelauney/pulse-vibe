### 10. Le renvoi vers la connexion

Dans `proxy.ts` (racine du projet), ajouter la page de paiement au `matcher`, à la suite de `/compte` (recette `connexion`). Conserver les pages déjà listées par d'autres recettes (par exemple `/factures/:path*` de `liste`), absentes de la ligne ci-dessous :

<!-- remplacer-ligne: proxy.ts début: matcher: -->
```ts
  matcher: ["/compte/:path*", "/paiement/:path*"],
```

`/api/stripe/webhook` reste hors du `matcher` : Stripe n'a pas de cookie de session. Avec la recette `langues` : voir `connexion`, étape 12.

Les réponses des pages de paiement dépendent de la session : dans `next.config.ts`, ajouter leurs adresses à `cheminsPrives` (aucun cache ne les garde) :

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette paiement : pages connectées.
  "/paiement/:path*",
```

