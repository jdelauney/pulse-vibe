### 4. The next-intl plugin

In `next.config.ts`, add the import at the top, then replace the last line. Give `createNextIntlPlugin` the path of `request.ts`: without it, next-intl looks in `src/i18n/`, absent from this pack.

<!-- ajout: next.config.ts après: import type { NextConfig } from "next"; -->
```ts
import createNextIntlPlugin from "next-intl/plugin";
```

<!-- remplacer-ligne: next.config.ts début: export default nextConfig; -->
```ts
// Recette langues : next-intl lit ses réglages de requête dans src/lib/i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./src/lib/i18n/request.ts");

export default withNextIntl(nextConfig);
```

