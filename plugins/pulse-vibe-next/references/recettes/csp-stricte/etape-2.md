### 2. Every page rendered on visit, with the nonce

The nonce changes on every visit: a page prerendered at build time cannot carry it. So the root layout renders **all pages on every visit**: `instant = false` (without this line, the build stops on "blocking-prerender-dynamic"), then `await connection()`.

The layout also reads the nonce (`x-nonce`, set by `proxy.ts`) and gives it to Base UI: `CSPProvider` sets it on the `<style>` its components write (scroll area, dropdown list).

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

A page that uses `"use cache"` keeps its data cache: only the HTML is rendered on every visit.
