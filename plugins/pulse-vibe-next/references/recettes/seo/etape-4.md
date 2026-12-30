### 4. Signed-in pages out of Google

<!-- fichier: app/(connecte)/layout.tsx -->
```tsx
// app/(connecte)/layout.tsx
import type { Metadata } from "next";

// Pages réservées aux personnes connectées : hors de Google.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function LayoutConnecte({ children }: LayoutProps<"/">) {
  return children;
}
```

Protection remains the sign-in (`utilisateurConnecte()`, recipe `connexion`); robots.txt is public and stays open.

