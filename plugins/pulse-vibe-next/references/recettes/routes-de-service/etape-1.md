### 1. Les secrets

Chaque route de service a son propre secret : une fuite n'en ouvre qu'une. Ils sont **facultatifs** dans `env.ts`, pour que le site se construise sans eux ; une route dont le secret manque répond 503 et note au journal le nom de la variable.

| Nom | Rôle |
|---|---|
| `CRON_SECRET` | Tâches planifiées. Sur Vercel, ce nom est imposé : Vercel l'envoie lui-même dans l'en-tête `Authorization` |
| `REVALIDATION_SECRET` | Rafraîchissement du cache à la demande, appelé par un outil d'édition ou un script |
| `WEBHOOK_SECRET` | Signature des événements envoyés par un service extérieur |

Les trois sont générés (`pulse-aidd secrets generer <NOM>`) : 32 caractères au moins, lettres, chiffres, `-` et `_`, sans espace ni retour à la ligne (ils voyagent dans un en-tête). Le secret du webhook se saisit ensuite chez le service qui envoie les événements ; si ce service impose le sien, mettre ce dernier dans `WEBHOOK_SECRET` ; s'il fait moins de 32 caractères, abaisser à sa longueur le `min(32)` de cette variable.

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

La réponse commune d'une route de service mal réglée ou mal appelée, sans aucun détail pour l'appelant :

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
