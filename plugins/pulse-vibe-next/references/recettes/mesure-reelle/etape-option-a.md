### Option A – Vercel Speed Insights

Only on Vercel. If the hosting is docker or serveur: take option B.

1. In Vercel: the project → tab **Speed Insights** → **Enable** (check the labels on screen).
2. `npm install @vercel/speed-insights`.

<!-- commande: npm install @vercel/speed-insights hebergement: vercel -->

3. In `app/layout.tsx`, import the component and place it in `<body>`, after `<Toaster />`:

<!-- ajout: app/layout.tsx après: import { partageCommun } from "@src/lib/seo/seo"; hebergement: vercel -->
```tsx
import { SpeedInsights } from "@vercel/speed-insights/next";
```

<!-- remplacer-ligne: app/layout.tsx début: <Toaster /> hebergement: vercel -->
```tsx
        <Toaster />
        <SpeedInsights />
```

4. In `next.config.ts`, object `sources`: in development, the component loads its diagnostic version from `https://va.vercel-scripts.com`. Replace the `"script-src"` block with:

<!-- remplacer: next.config.ts hebergement: vercel -->
```ts
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    // Développement : messages d'erreur de React, et script de diagnostic de Speed Insights.
    ...(enDeveloppement
      ? ["'unsafe-eval'", "https://va.vercel-scripts.com"]
      : []),
  ],
```

5. Run `npm run build` (the home page stays static: the component handles its own `<Suspense>`), `/pulse:commit`, then `/pulse:deploy`. Online, the script loads from the site itself (`/_vercel/speed-insights/script.js`): the production CSP stays unchanged. Nothing is measured in development.
6. The first data appears in the Speed Insights tab after a few real visits.

