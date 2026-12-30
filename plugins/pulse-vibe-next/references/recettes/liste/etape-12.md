### 12. When to use TanStack Query or Zustand

**By default, neither.** The list is read in the server container, shareable state lives in the URL (nuqs), and writes go through an action followed by `refresh()`.

- **TanStack Query**: for data that updates **by itself, without navigation** (regular refresh, infinite scroll, autocomplete). It reads an API route (Route Handler) that checks the session.
- **Zustand**: for interface state **shared between client components without a parent link** (open panel, unsaved cart). Database data stays read from the database; a shareable filter stays in the URL.

TanStack Query mini-example: the unpaid total, refreshed every 30 seconds. Install the package: `npm install @tanstack/react-query` (latest version; verified with 5.104.1). The provider goes in `src/providers/`.

<!-- sans-verification: exemple facultatif, hors chaîne -->
```tsx
// src/providers/tanstack-query.tsx
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

let clientNavigateur: QueryClient | undefined;

function getQueryClient() {
  // Un client neuf par rendu serveur, un seul client réutilisé dans le navigateur.
  if (typeof window === "undefined") return new QueryClient();
  clientNavigateur ??= new QueryClient();
  return clientNavigateur;
}

export function TanstackQueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}
```

<!-- sans-verification: exemple facultatif, hors chaîne -->
```tsx
// app/(connecte)/factures/layout.tsx
import { TanstackQueryProvider } from "@src/providers/tanstack-query";

export default function Layout({ children }: LayoutProps<"/factures">) {
  return <TanstackQueryProvider>{children}</TanstackQueryProvider>;
}
```

Add this method to the class `DrizzleFactureRepository` (`src/db/factures/facture.repository.ts`), and `ne`, `sql` to the import of `"drizzle-orm"`. The method serves only the display: it returns a number, not an entity.

<!-- sans-verification: exemple facultatif, hors chaîne -->
```ts
  async totalImpaye(utilisateurId: string): Promise<number> {
    const [ligne] = await this.db
      .select({
        total:
          sql<number>`coalesce(sum(${factures.montantCentimes}), 0)`.mapWith(
            Number,
          ),
      })
      .from(factures)
      .where(
        and(
          eq(factures.utilisateurId, utilisateurId),
          ne(factures.statut, "payee"),
        ),
      );
    return ligne?.total ?? 0;
  }
```

<!-- sans-verification: exemple facultatif, hors chaîne -->
```ts
// src/features/factures/queries/total-impaye.query.ts
import "server-only";
import { getDb } from "@src/db/db-client";
import { DrizzleFactureRepository } from "@src/db/factures/facture.repository";

export async function totalImpaye(utilisateurId: string): Promise<number> {
  return new DrizzleFactureRepository(getDb()).totalImpaye(utilisateurId);
}
```

<!-- sans-verification: exemple facultatif, hors chaîne -->
```ts
// app/api/factures/total-impaye/route.ts
import { getAuth } from "@src/adapters/auth/auth.adapter";
import { totalImpaye } from "@src/features/factures/queries/total-impaye.query";

export async function GET(request: Request) {
  // La requête est lue avant getAuth() : la route est rendue à la demande, jamais pré-rendue.
  const enTetes = request.headers;
  const session = await getAuth().api.getSession({ headers: enTetes });
  if (!session) {
    return Response.json({ message: "Connexion requise." }, { status: 401 });
  }
  return Response.json({ totalCentimes: await totalImpaye(session.user.id) });
}
```

<!-- sans-verification: exemple facultatif, hors chaîne -->
```tsx
// src/features/factures/components/containers/total-impaye.container.tsx
"use client";

import { formaterMontant } from "@src/lib/helpers/format/format";
import { useQuery } from "@tanstack/react-query";

async function chargerTotalImpaye(): Promise<{ totalCentimes: number }> {
  const reponse = await fetch("/api/factures/total-impaye");
  if (!reponse.ok) throw new Error("Total impayé indisponible");
  return reponse.json();
}

export function TotalImpayeContainer() {
  const { data, error, isPending } = useQuery({
    queryKey: ["factures", "total-impaye"],
    queryFn: chargerTotalImpaye,
    refetchInterval: 30_000,
  });

  if (error) return <p>Le total impayé est indisponible pour le moment.</p>;
  if (isPending) return <p>Calcul du total impayé…</p>;
  return <p>Total impayé : {formaterMontant(data.totalCentimes)}</p>;
}
```

In the page, place `<TotalImpayeContainer />` in its own `<Suspense fallback={<Skeleton className="h-6 w-48" />}>`: with Cache Components, Next.js also prerenders client components, and TanStack Query reads the current time.

Zustand mini-example: a help panel opened from the header and closed from the panel. Install the package: `npm install zustand` (latest version; verified with 5.0.15). The store goes in `src/stores/`, its provider in `src/providers/`. Create the store **in this provider** (`useState`): a global store would be shared between visitors on the server.

<!-- sans-verification: exemple facultatif, hors chaîne -->
```ts
// src/stores/panneau.store.ts
import { createStore } from "zustand/vanilla";

export type PanneauStore = {
  ouvert: boolean;
  ouvrir: () => void;
  fermer: () => void;
};

export const creerPanneauStore = () =>
  createStore<PanneauStore>()((set) => ({
    ouvert: false,
    ouvrir: () => set({ ouvert: true }),
    fermer: () => set({ ouvert: false }),
  }));
```

<!-- sans-verification: exemple facultatif, hors chaîne -->
```tsx
// src/providers/panneau.tsx
"use client";

import {
  creerPanneauStore,
  type PanneauStore,
} from "@src/stores/panneau.store";
import { createContext, type ReactNode, useContext, useState } from "react";
import { useStore } from "zustand";

type PanneauStoreApi = ReturnType<typeof creerPanneauStore>;
const PanneauContext = createContext<PanneauStoreApi | undefined>(undefined);

export function PanneauProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => creerPanneauStore());
  return (
    <PanneauContext.Provider value={store}>{children}</PanneauContext.Provider>
  );
}

export function usePanneau<T>(selecteur: (etat: PanneauStore) => T): T {
  const store = useContext(PanneauContext);
  if (!store) throw new Error("usePanneau s'utilise dans un PanneauProvider.");
  return useStore(store, selecteur);
}
```

Usage in a client container: `const ouvrir = usePanneau((etat) => etat.ouvrir);`, then `ouvrir` passed as a prop to the section. Server components do not read this store.

