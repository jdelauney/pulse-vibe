### 11. Translate the screens

**Recipe `email` applied**: keep its `compte.container.tsx`, with the sections « Changer mon adresse e-mail » and « Supprimer mon compte », and replace only the texts with `t("…")`, as in the example below; add their keys in `Compte` of each language.

- Server component that is not `async`, or client component: `const t = useTranslations("Compte");` then `t("titre")`.
- `async` server component: `const t = await getTranslations("Compte");` (from `next-intl/server`) then `t("connecteEnTantQue", { nom: utilisateur.nom })`.
- Internal links and redirects: `Link` and `redirect` of `@src/lib/i18n/navigation` instead of `next/link` and `next/navigation`, which lose `/en` (for example in `app/[locale]/not-found.tsx` and the forms of `connexion`).
- Session and data reads stay under `<Suspense>`.
- Containers and pages hold the texts; a section, composite or element that needs a text receives it as props (like `ChoixLangue`, which receives its labels from `ChoixLangueContainer`).

Example with the screen « Mon compte » (version of the recipe `connexion`): the server container reads the translation, the page reads its title and loading text, and `generateMetadata` translates the tab title (the language comes from `params`).

<!-- fichier: src/features/compte/components/containers/compte.container.tsx -->
```tsx
// src/features/compte/components/containers/compte.container.tsx
import { getTranslations } from "next-intl/server";
import { utilisateurConnecte } from "../../queries/utilisateur-connecte.query";
import { BoutonDeconnexionContainer } from "./bouton-deconnexion.container";
import { MotDePasseContainer } from "./mot-de-passe.container";

export async function CompteContainer() {
  const t = await getTranslations("Compte");
  const utilisateur = await utilisateurConnecte();
  return (
    <>
      <section className="flex items-center justify-between gap-4">
        <p>{t("connecteEnTantQue", { nom: utilisateur.nom })}</p>
        <BoutonDeconnexionContainer />
      </section>
      <section>
        <h2 className="mb-4 text-lg font-medium">{t("changerMotDePasse")}</h2>
        <MotDePasseContainer />
      </section>
    </>
  );
}
```

<!-- fichier: app/[locale]/(connecte)/compte/page.tsx -->
```tsx
// app/[locale]/(connecte)/compte/page.tsx
import { CompteContainer } from "@src/features/compte/components/containers/compte.container";
import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/compte">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Compte" });
  return { title: t("titre") };
}

export default function PageCompte() {
  const t = useTranslations("Compte");
  return (
    <main className="mx-auto max-w-sm space-y-8 p-6">
      <h1 className="text-2xl font-semibold">{t("titre")}</h1>
      <Suspense
        fallback={<p className="text-muted-foreground">{t("chargement")}</p>}
      >
        <CompteContainer />
      </Suspense>
    </main>
  );
}
```

