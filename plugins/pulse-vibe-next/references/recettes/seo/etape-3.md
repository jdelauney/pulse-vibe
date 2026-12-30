### 3. Each public page

Public pages live in `app/(public)/`; each page's metadata goes through `metadonneesDePage()`. Authentication pages are the exception, sitemap included: stack sheet, rule 47.

<!-- fichier: app/(public)/tarifs/page.tsx -->
```tsx
// app/(public)/tarifs/page.tsx
import { metadonneesDePage } from "@src/lib/seo/seo";
import type { Metadata } from "next";

// Textes validés dans docs/seo.md
export const metadata: Metadata = metadonneesDePage({
  titre: "Tarifs",
  description: "Nos tarifs de réparation, sur devis gratuit sous 48 heures.",
  chemin: "/tarifs",
});

export default function Tarifs() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24">
      <h1 className="text-3xl font-semibold">Tarifs</h1>
    </main>
  );
}
```

Then add the page to `PAGES_PUBLIQUES` of `app/sitemap.ts` (`{ chemin: "/tarifs" }`). A page with its own sharing image passes it in `image` (`{ url, width: 1200, height: 630, alt }`).

