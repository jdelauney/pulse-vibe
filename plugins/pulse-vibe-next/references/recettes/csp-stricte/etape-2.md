### 2. Chaque page rendue à la visite, avec le nonce

Le nonce change à chaque visite : une page prérendue à la construction ne peut pas le porter. Le layout racine rend donc **toutes les pages à chaque visite** : `instant = false` (sans lui, la construction s'arrête sur « blocking-prerender-dynamic »), puis `await connection()`. C'est le prix de la recette, décrit dans son index.

Le layout lit aussi le nonce (`x-nonce`, posé par `proxy.ts`) et le donne à Base UI : `CSPProvider` le pose sur les `<style>` que ses composants écrivent (zone de défilement, liste déroulante).

<!-- remplacer-ligne: app/layout.tsx début: import { Toaster } from "@src/components/ui/sonner"; -->
```tsx
import { CSPProvider } from "@base-ui/react/csp-provider";
import { Toaster } from "@src/components/ui/sonner";
```

<!-- ajout: app/layout.tsx après: import type { Metadata } from "next"; -->
```tsx
import { headers } from "next/headers";
import { connection } from "next/server";
```

<!-- ajout: app/layout.tsx après: import "./globals.css"; -->
```tsx

// Recette csp-stricte : chaque page est rendue à chaque visite, pour recevoir le nonce de proxy.ts.
export const instant = false;
```

<!-- remplacer-ligne: app/layout.tsx début: export default function RootLayout -->
```tsx
export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  // Nonce de la visite (proxy.ts) ; absent en développement.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
```

<!-- remplacer-ligne: app/layout.tsx début: <NuqsAdapter>{children}</NuqsAdapter> -->
```tsx
          <CSPProvider nonce={nonce}>
            <NuqsAdapter>{children}</NuqsAdapter>
          </CSPProvider>
```

Une page qui utilisait `"use cache"` garde son cache de données : seul le HTML est rendu à chaque visite.
