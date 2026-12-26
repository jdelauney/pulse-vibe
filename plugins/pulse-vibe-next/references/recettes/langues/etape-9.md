### 9. Les adresses inconnues

La page `[...reste]` reçoit toute adresse inconnue et appelle `notFound()` : `app/[locale]/not-found.tsx` s'affiche, dans le layout du site. Par sûreté, `noindex` garde `[...reste]` hors de Google.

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

