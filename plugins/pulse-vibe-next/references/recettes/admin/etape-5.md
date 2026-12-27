### 5. Les pages d'administration

<!-- fichier: app/(admin)/layout.tsx -->
```tsx
// app/(admin)/layout.tsx
import type { Metadata } from "next";

// Pages réservées à l'administration : hors de Google.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function LayoutAdmin({ children }: LayoutProps<"/">) {
  return children;
}
```

<!-- fichier: src/features/compte/components/containers/administration.container.tsx -->
```tsx
// src/features/compte/components/containers/administration.container.tsx
import { adminConnecte } from "../../queries/admin-connecte.query";

export async function AdministrationContainer() {
  const admin = await adminConnecte();
  return (
    <p className="text-muted-foreground">
      Bonjour {admin.nom}, vous administrez le site.
    </p>
  );
}
```

<!-- fichier: app/(admin)/admin/page.tsx -->
```tsx
// app/(admin)/admin/page.tsx
import { AdministrationContainer } from "@src/features/compte/components/containers/administration.container";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Administration" };

export default function PageAdministration() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Administration</h1>
      <Suspense fallback={<p className="text-muted-foreground">Chargement…</p>}>
        <AdministrationContainer />
      </Suspense>
    </main>
  );
}
```

Les pages des données gérées par l'administration se placent sous `app/(admin)/admin/<adresse>/`, pour que leur adresse commence par `/admin/` (exigé par le générateur d'entité avec `"acces": "admin"`).

