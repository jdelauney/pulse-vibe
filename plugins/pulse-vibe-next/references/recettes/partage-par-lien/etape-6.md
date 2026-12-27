### 6. La gestion des liens par la propriétaire

La page `/factures/<id>/partage` est connectée : `proxy.ts` et `cheminsPrives` la couvrent déjà par `/factures/:path*` (recette `liste`). Elle montre la facture, le formulaire de création et les liens encore ouverts, chacun avec son bouton « Fermer ce lien ».

Le lien créé s'affiche **une seule fois**, dans un champ à copier : la base ne garde que son empreinte et ne peut pas redonner le lien. Un lien perdu se ferme, et la personne en crée un autre.

<!-- fichier: src/features/partages/components/containers/creation-partage.container.tsx -->
```tsx
// src/features/partages/components/containers/creation-partage.container.tsx
"use client";

import { Button } from "@src/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@src/components/ui/field";
import { Input } from "@src/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@src/components/ui/native-select";
import {
  DUREES_PARTAGE,
  type DureePartage,
} from "@src/core/partages/partage.entity";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { toast } from "sonner";
import { creerPartageAction } from "../../actions/creer-partage.action";
import { LIBELLES_DUREE } from "../../constants/partages";

export function CreationPartageContainer({ factureId }: { factureId: string }) {
  const [duree, setDuree] = useState<DureePartage>("7-jours");
  const [lien, setLien] = useState<string | null>(null);
  const { executeAsync, result, isPending } = useAction(creerPartageAction);

  async function creer() {
    const reponse = await executeAsync({ factureId, duree });
    if (reponse?.data) {
      setLien(reponse.data.lien);
      toast.success("Lien créé. Copiez-le maintenant : il ne s'affichera plus.");
    }
  }

  async function copier() {
    if (!lien) return;
    await navigator.clipboard.writeText(lien);
    toast.success("Lien copié.");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field className="w-auto">
          <FieldLabel htmlFor="duree-partage">Valable</FieldLabel>
          <NativeSelect
            id="duree-partage"
            value={duree}
            onChange={(e) =>
              setDuree(
                DUREES_PARTAGE.find((d) => d === e.target.value) ?? "7-jours",
              )
            }
          >
            {DUREES_PARTAGE.map((d) => (
              <NativeSelectOption key={d} value={d}>
                {LIBELLES_DUREE[d]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Button type="button" onClick={creer} disabled={isPending}>
          {isPending ? "Création…" : "Créer un lien"}
        </Button>
      </div>
      {result.serverError ? (
        <p role="alert" className="text-sm text-destructive">
          {result.serverError}
        </p>
      ) : null}
      {lien ? (
        <Field>
          <FieldLabel htmlFor="lien-partage">Lien à envoyer</FieldLabel>
          <div className="flex gap-2">
            <Input id="lien-partage" value={lien} readOnly />
            <Button type="button" variant="outline" onClick={copier}>
              Copier
            </Button>
          </div>
          <FieldDescription>
            Toute personne qui a ce lien voit la facture, sans compte.
          </FieldDescription>
        </Field>
      ) : null}
    </div>
  );
}
```

<!-- fichier: src/features/partages/components/containers/revoquer-partage.container.tsx -->
```tsx
// src/features/partages/components/containers/revoquer-partage.container.tsx
"use client";

import { Button } from "@src/components/ui/button";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { revoquerPartageAction } from "../../actions/revoquer-partage.action";

export function RevoquerPartageContainer({ partageId }: { partageId: string }) {
  const { executeAsync, isPending } = useAction(revoquerPartageAction);
  return (
    <Button
      type="button"
      variant="outline"
      disabled={isPending}
      onClick={async () => {
        const reponse = await executeAsync({ partageId });
        if (reponse?.data) toast.success("Lien fermé.");
      }}
    >
      Fermer ce lien
    </Button>
  );
}
```

<!-- fichier: src/features/partages/components/sections/liens-ouverts.tsx -->
```tsx
// src/features/partages/components/sections/liens-ouverts.tsx
import type { PartageVue } from "@src/core/partages/partage.entity";
import { formaterDate } from "@src/lib/helpers/format/format";
import type { ReactNode } from "react";

/** La section affiche ; le bouton de fermeture vient du container (`fermer`). */
export function LiensOuverts({
  liens,
  fermer,
}: {
  liens: PartageVue[];
  fermer: (partageId: string) => ReactNode;
}) {
  if (liens.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucun lien ouvert pour cette facture.
      </p>
    );
  }
  return (
    <ul className="divide-y rounded-lg border">
      {liens.map((lien) => (
        <li
          key={lien.id}
          className="flex flex-wrap items-center justify-between gap-3 p-3"
        >
          <span className="text-sm">
            Créé le {formaterDate(lien.creeLe)}
            {" · "}
            {lien.expireLe
              ? `valable jusqu'au ${formaterDate(lien.expireLe)}`
              : "sans date de fin"}
          </span>
          {fermer(lien.id)}
        </li>
      ))}
    </ul>
  );
}
```

<!-- fichier: src/features/partages/components/containers/gestion-partage.container.tsx -->
```tsx
// src/features/partages/components/containers/gestion-partage.container.tsx
import { utilisateurConnecte } from "@src/features/compte/queries/utilisateur-connecte.query";
import { notFound } from "next/navigation";
import { partagesDeFacture } from "../../queries/partages-de-facture.query";
import { LiensOuverts } from "../sections/liens-ouverts";
import { CreationPartageContainer } from "./creation-partage.container";
import { RevoquerPartageContainer } from "./revoquer-partage.container";

export async function GestionPartageContainer({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, utilisateur] = await Promise.all([
    params,
    utilisateurConnecte(),
  ]);
  const donnees = await partagesDeFacture(utilisateur.id, id);
  if (!donnees) notFound();
  return (
    <div className="space-y-8">
      <p>
        Facture de <span className="font-medium">{donnees.client}</span>
      </p>
      <section aria-labelledby="titre-nouveau-lien" className="space-y-4">
        <h2 id="titre-nouveau-lien" className="text-lg font-medium">
          Nouveau lien
        </h2>
        <CreationPartageContainer factureId={id} />
      </section>
      <section aria-labelledby="titre-liens-ouverts" className="space-y-4">
        <h2 id="titre-liens-ouverts" className="text-lg font-medium">
          Liens ouverts
        </h2>
        <LiensOuverts
          liens={donnees.liens}
          fermer={(partageId) => (
            <RevoquerPartageContainer partageId={partageId} />
          )}
        />
      </section>
    </div>
  );
}
```

<!-- fichier: app/(connecte)/factures/[id]/partage/page.tsx -->
```tsx
// app/(connecte)/factures/[id]/partage/page.tsx
import { Skeleton } from "@src/components/ui/skeleton";
import { GestionPartageContainer } from "@src/features/partages/components/containers/gestion-partage.container";
import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: "Partager une facture" };

export default function PagePartageFacture(
  props: PageProps<"/factures/[id]/partage">,
) {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Partager une facture</h1>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <GestionPartageContainer params={props.params} />
      </Suspense>
    </main>
  );
}
```

Dans le tableau des factures, ajouter un lien « Partager » sous le nom du client : une colonne de plus déborderait de l'écran d'un téléphone.

<!-- remplacer-ligne: src/features/factures/components/sections/tableau-factures.tsx début: <TableCell className="font-medium">{facture.client}</TableCell> -->
```tsx
              <TableCell>
                <span className="block font-medium">{facture.client}</span>
                <Link
                  href={`/factures/${facture.id}/partage`}
                  className="text-sm underline underline-offset-4"
                >
                  Partager
                  <span className="sr-only"> la facture {facture.client}</span>
                </Link>
              </TableCell>
```

<!-- remplacer-ligne: src/features/factures/components/sections/tableau-factures.tsx début: import { LIBELLES_STATUT } from "../../constants/factures"; -->
```tsx
import Link from "next/link";
import { LIBELLES_STATUT } from "../../constants/factures";
```
