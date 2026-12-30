### 2. The home page

The title is shown as is (the template does not apply to the segment that defines it); `WebSite` gives the site name to Google.

<!-- sans-verification: modèle d'accueil, le contenu de la page reste celui du projet (le squelette a déjà ces métadonnées) -->
```tsx
// app/page.tsx
import { JsonLd } from "@src/components/shared/elements/json-ld";
import { projet } from "@src/config/projet";
import { adresseDuSite } from "@src/config/site";
import { siteWeb } from "@src/lib/seo/donnees-structurees";
import { metadonneesDePage } from "@src/lib/seo/seo";
import type { Metadata } from "next";

export const metadata: Metadata = metadonneesDePage({
  titre: projet.nom,
  description: projet.description,
  chemin: "/",
  accueil: true,
});

export default function Accueil() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-6 py-24">
      <JsonLd
        donnees={siteWeb({ nom: projet.nom, adresse: adresseDuSite() })}
      />
      {/* … contenu de l'accueil … */}
    </main>
  );
}
```

For a business with a physical address, add to the home or « À propos » page `<JsonLd donnees={commerceLocal({ … })} />`, with the information **displayed** on the page. Without a physical address, use `organisation({ nom, adresse, logo })` (square logo of at least 112 pixels).

