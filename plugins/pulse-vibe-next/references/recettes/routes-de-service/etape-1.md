### 1. The secrets

Each service route has its own secret: a leak opens only one. They are **optional** in `env.ts`, so the site builds without them; a route whose secret is missing answers 503 and logs the variable name.

Generate all three (`pulse-aidd secrets generer <NOM>`): at least 32 characters, letters, digits, `-` and `_`, no space or line break (they travel in a header: each call would answer 401). Then the webhook secret is entered at the service that sends the events; if this service imposes its own, put that one in `WEBHOOK_SECRET`; if it is under 32 characters, lower this variable's `min(32)` to its length.

<!-- ajout: src/config/env.ts après: server: { -->
```ts
    // Recette routes-de-service : un secret par route (32 caractères au moins). Absent : la route répond 503.
    CRON_SECRET: z.string().min(32).optional(),
    REVALIDATION_SECRET: z.string().min(32).optional(),
    WEBHOOK_SECRET: z.string().min(32).optional(),
```

<!-- ajout: .env.example -->
```
CRON_SECRET=
REVALIDATION_SECRET=
WEBHOOK_SECRET=
```

The common response of a service route badly configured or badly called, with no detail for the caller:

<!-- fichier: src/lib/securite/reponses-de-service.ts -->
```ts
// src/lib/securite/reponses-de-service.ts
import "server-only";
import { logger } from "@src/lib/logger";

/** Le secret de la route manque : rien ne passe, et le journal dit quoi régler. */
export function secretManquant(nom: string): Response {
  logger.error({ variable: nom }, "Route de service fermée : secret manquant");
  return new Response(null, { status: 503 });
}

/** Appel refusé (secret ou signature faux) : 401, sans dire ce qui manque. */
export function refuse(): Response {
  return new Response(null, { status: 401 });
}
```
