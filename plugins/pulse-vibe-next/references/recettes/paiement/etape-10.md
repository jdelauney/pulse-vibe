### 10. The redirect to sign-in

In `proxy.ts` (project root), add the payment page to the `matcher`, after `/compte` (recipe `connexion`). Keep the pages already listed by other recipes (for example `/factures/:path*` from `liste`), absent from the line below:

<!-- remplacer-ligne: proxy.ts début: matcher: -->
```ts
  matcher: ["/compte/:path*", "/paiement/:path*"],
```

`/api/stripe/webhook` stays out of the `matcher`: Stripe has no session cookie. With the recipe `langues` or `csp-stricte`: see `connexion`, step 12.

The responses of the payment pages depend on the session: in `next.config.ts`, add their addresses to `cheminsPrives` (no cache keeps them):

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette paiement : pages connectées.
  "/paiement/:path*",
```

