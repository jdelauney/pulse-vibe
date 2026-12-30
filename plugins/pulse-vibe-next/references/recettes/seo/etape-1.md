### 1. The root layout

`metadataBase` completes relative addresses (official address, sharing image); the title template adds the site name to child pages. Both are already in the skeleton.

```tsx
// app/layout.tsx (extrait : imports et metadata)
import { projet } from "@src/config/projet";
import { adresseDuSite } from "@src/config/site";
import { partageCommun } from "@src/lib/seo/seo";

export const metadata: Metadata = {
  metadataBase: new URL(adresseDuSite()),
  title: { default: projet.nom, template: `%s | ${projet.nom}` },
  description: projet.description,
  openGraph: {
    ...partageCommun,
    title: projet.nom,
    description: projet.description,
  },
  twitter: { card: "summary_large_image" },
};
```

