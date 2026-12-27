### 5. La page publique du lien

La page `/partage/<jeton>` s'ouvre sans compte. Un lien inconnu, révoqué ou expiré affiche le même message : la page ne dit jamais si un jeton a existé.

Elle reste hors des moteurs de recherche de trois façons :

- `robots: { index: false, follow: false }` dans ses métadonnées ;
- l'en-tête `X-Robots-Tag: noindex` sur tout le préfixe `/partage/`, posé par `next.config.ts`, qui vaut aussi pour un fichier ou une image servis sous ce préfixe ;
- la page est absente du sitemap et **absente de `robots.txt`** : un `Disallow: /partage/` publierait le préfixe et empêcherait les robots de lire le `noindex`.

`referrer: "no-referrer"` : un lien cliqué dans la facture n'envoie pas l'adresse de la page, donc pas le jeton, au site visité.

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

Avec Cache Components, la lecture se place **sous `<Suspense>`** : la page reste synchrone et passe la promesse `params` au container.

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

Dans `next.config.ts`, ajouter le préfixe à `cheminsNonIndexes` (en-tête `X-Robots-Tag`) :

<!-- ajout: next.config.ts après: const cheminsNonIndexes: string[] = [ -->
```ts
  // Recette partage-par-lien : liens secrets, fichiers et images compris.
  "/partage/:path*",
```

Puis à `cheminsPrives` : sans cela, un cache partagé (hébergeur, proxy d'entreprise) garderait une copie de la page, lisible après la révocation.

<!-- ajout: next.config.ts après: const cheminsPrives: string[] = [ -->
```ts
  // Recette partage-par-lien : une copie gardée survivrait à la révocation.
  "/partage/:path*",
```

Une image d'aperçu servie sous `/partage/` et affichée par un autre site (carte de partage d'une messagerie) demande aussi le préfixe dans `sourcesCrossOrigin`. Les factures n'en ont pas : rien à ajouter ici.
