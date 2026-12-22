### 1. La variable

Dans `src/config/env.ts`, ajouter dans `server: { … }` :

<!-- ajout: src/config/env.ts après: server: { -->
```ts
    // Adresses des personnes qui administrent le site, séparées par des virgules (src/core/compte/administration.rules.ts).
    ADMIN_EMAILS: z.string().optional(),
```

