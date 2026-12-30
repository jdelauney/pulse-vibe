### 9. Unknown addresses

The page `[...reste]` receives every unknown address and calls `notFound()`: `app/[locale]/not-found.tsx` displays, in the site's layout. As a safety, `noindex` keeps `[...reste]` out of Google.

<!-- fichier: app/[locale]/[...reste]/page.tsx -->
```tsx
// app/[locale]/[...reste]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";

// Cette page ne s'affiche jamais : hors de Google quoi qu'il arrive.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Adresse inconnue dans une langue : affiche app/[locale]/not-found.tsx, avec le layout du site.
export default function AdresseInconnue() {
  notFound();
}
```

