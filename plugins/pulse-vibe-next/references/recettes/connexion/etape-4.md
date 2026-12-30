### 4. The React client and the better-auth route

The client runs in the browser: it stays in `src/lib/`, outside `src/adapters/` (server only).

<!-- fichier: src/lib/auth-client.ts -->
```ts
// src/lib/auth-client.ts
import { createAuthClient } from "better-auth/react";

/** Lecture de la session dans un composant client (authClient.useSession()). Les écritures passent par les actions. */
export const authClient = createAuthClient();
```

<!-- fichier: app/api/auth/[...all]/route.ts -->
```ts
// app/api/auth/[...all]/route.ts
import { getAuth } from "@src/adapters/auth/auth.adapter";
import { toNextJsHandler } from "better-auth/next-js";

export async function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  return toNextJsHandler(getAuth()).POST(request);
}
```

Register this route in `tests/securite.test.ts`: better-auth checks the request origin itself.

<!-- ajout: tests/securite.test.ts après: const ROUTES_SANS_ORIGINE: Record<string, string> = { -->
```ts
  "app/api/auth/[...all]/route.ts":
    "better-auth vérifie lui-même l'origine (trustedOrigins)",
```

