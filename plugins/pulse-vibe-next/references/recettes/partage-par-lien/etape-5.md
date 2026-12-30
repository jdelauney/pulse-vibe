### 5. The link's public page

The `/partage/<jeton>` page opens without an account. An unknown, revoked or expired link shows the same message: the page never says whether a token existed.

Three ways keep it out of search engines:

- `robots: { index: false, follow: false }` in its metadata;
- the `X-Robots-Tag: noindex` header on the whole `/partage/` prefix, set by `next.config.ts`, which also covers a file or image served under it;
- the page is absent from the sitemap and **absent from `robots.txt`**: a `Disallow: /partage/` would publish the prefix and keep robots from reading the `noindex`.

`referrer: "no-referrer"`: a link clicked in the invoice does not send the page address, hence the token, to the visited site.

<!-- fichier: src/features/partages/components/sections/facture-partagee.tsx -->
```tsx
// src/features/partages/components/sections/facture-partagee.tsx
import type { FacturePartagee } from "@src/core/partages/partage.entity";
import { LIBELLES_STATUT } from "@src/features/factures/constants/factures";
import { formaterDate, formaterMontant } from "@src/lib/helpers/format/format";

export function DetailFacturePartagee({
  facture,
}: {
  facture: FacturePartagee;
}) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
      <dt className="text-muted-foreground">Client</dt>
      <dd className="font-medium">{facture.client}</dd>
      <dt className="text-muted-foreground">Montant</dt>
      <dd className="tabular-nums">
        {formaterMontant(facture.montantCentimes)}
      </dd>
      <dt className="text-muted-foreground">Statut</dt>
      <dd>{LIBELLES_STATUT[facture.statut]}</dd>
      <dt className="text-muted-foreground">Créée le</dt>
      <dd>{formaterDate(facture.creeLe)}</dd>
    </dl>
  );
}

export function LienFerme() {
  return (
    <div className="rounded-lg border border-dashed p-8 text-center">
      <p className="font-medium">Ce lien n'est plus valable.</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Demandez un nouveau lien à la personne qui vous l'a envoyé.
      </p>
    </div>
  );
}
```

<!-- fichier: src/features/partages/components/containers/facture-partagee.container.tsx -->
```tsx
// src/features/partages/components/containers/facture-partagee.container.tsx
import { lireFacturePartagee } from "../../queries/lire-facture-partagee.query";
import {
  DetailFacturePartagee,
  LienFerme,
} from "../sections/facture-partagee";

export async function FacturePartageeContainer({
  params,
}: {
  params: Promise<{ jeton: string }>;
}) {
  const { jeton } = await params;
  const facture = await lireFacturePartagee(jeton);
  return facture ? <DetailFacturePartagee facture={facture} /> : <LienFerme />;
}
```

With Cache Components, place the read **under `<Suspense>`**: the page stays synchronous and passes the `params` promise to the container.

<!-- fichier: app/partage/[jeton]/page.tsx -->
```tsx
// app/partage/[jeton]/page.tsx
import { Skeleton } from "@src/components/ui/skeleton";
import { FacturePartageeContainer } from "@src/features/partages/components/containers/facture-partagee.container";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "Facture partagée",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PagePartage(props: PageProps<"/partage/[jeton]">) {
  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Facture partagée</h1>
      <Suspense fallback={<Skeleton className="h-32 w-full" />}>
        <FacturePartageeContainer params={props.params} />
      </Suspense>
    </main>
  );
}
```

In `next.config.ts`, add the prefix to `cheminsNonIndexes` (`X-Robots-Tag` header):

<!-- ajout: next.config.ts après: const cheminsNonIndexes: string[] = [ -->
```ts
  // Recette partage-par-lien : liens secrets, fichiers et images compris.
  "/partage/:path*",
```

Then to `cheminsPrives`: otherwise a shared cache (host, company proxy) would keep a copy of the page, readable after revocation.

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette partage-par-lien : une copie gardée survivrait à la révocation.
  "/partage/:path*",
```

A preview image served under `/partage/` and displayed by another site (a messaging app's share card) also needs the prefix in `sourcesCrossOrigin`. Invoices have none: nothing to add here.
