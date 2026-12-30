### 11. The page, loading and error

With Cache Components, everything that reads the request (session, `searchParams`) or the database without cache goes **under `<Suspense>`**. The page stays synchronous: it passes the `searchParams` promise to the container without awaiting it. The title, the form and the skeletons are sent at once; the list follows. No `loading.tsx`: it does not cover a read made in a `layout.tsx`; place `<Suspense>` as close as possible to the read.

<!-- fichier: app/(connecte)/factures/page.tsx -->
```tsx
// app/(connecte)/factures/page.tsx
import { Skeleton } from "@src/components/ui/skeleton";
import { CreationFactureContainer } from "@src/features/factures/components/containers/creation-facture.container";
import { FiltresFacturesContainer } from "@src/features/factures/components/containers/filtres-factures.container";
import { ListeFacturesContainer } from "@src/features/factures/components/containers/liste-factures.container";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Mes factures" };

export default function PageFactures(props: PageProps<"/factures">) {
  return (
    <main className="mx-auto max-w-4xl space-y-10 p-6">
      <h1 className="text-2xl font-semibold">Mes factures</h1>

      <section aria-labelledby="titre-nouvelle-facture" className="space-y-4">
        <h2 id="titre-nouvelle-facture" className="text-lg font-medium">
          Nouvelle facture
        </h2>
        <CreationFactureContainer />
      </section>

      <section aria-labelledby="titre-liste-factures" className="space-y-4">
        <h2 id="titre-liste-factures" className="text-lg font-medium">
          Liste
        </h2>
        <Suspense fallback={<Skeleton className="h-16 w-full" />}>
          <FiltresFacturesContainer />
        </Suspense>
        <Suspense fallback={<SqueletteListe />}>
          <ListeFacturesContainer searchParams={props.searchParams} />
        </Suspense>
      </section>
    </main>
  );
}

function SqueletteListe() {
  return (
    <div className="space-y-2" aria-busy="true">
      <p className="sr-only">Chargement des factures…</p>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
```

<!-- fichier: app/(connecte)/factures/error.tsx -->
```tsx
// app/(connecte)/factures/error.tsx
"use client";

import { Button } from "@src/components/ui/button";
import { useEffect } from "react";

export default function ErreurFactures({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-4xl space-y-4 p-6">
      <h2 className="text-lg font-medium">
        Les factures n'ont pas pu être chargées.
      </h2>
      <p className="text-muted-foreground">
        Vérifiez votre connexion, puis réessayez.
      </p>
      <Button type="button" onClick={() => retry()}>
        Réessayer
      </Button>
    </div>
  );
}
```

In `proxy.ts` (recipe `connexion`), if the recipe `langues` or `csp-stricte` is applied: add `"/factures"` to `PAGES_CONNECTEES`. Otherwise, add the page's address to the `matcher`:

<!-- remplacer: proxy.ts -->
```ts
export const config = {
  // Une ligne par page du groupe (connecte) : les groupes de routes n'apparaissent pas dans l'adresse.
  matcher: ["/compte/:path*", "/factures/:path*"],
};
```

The responses of this page depend on the session: in `next.config.ts`, add its address to `cheminsPrives` (no cache keeps them):

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette liste : page connectée.
  "/factures/:path*",
```

If the recipe `langues` is applied: also add `"/:langue/factures/:path*"` there.

