### Option A – Speed Insights de Vercel

Seulement sur Vercel. Si l'hébergement est docker ou serveur : prendre l'option B.

1. Dans Vercel : le projet → onglet **Speed Insights** → **Enable** (libellés à vérifier à l'écran).
2. `npm install @vercel/speed-insights`.

<!-- commande: npm install @vercel/speed-insights hebergement: vercel -->

3. Dans `app/layout.tsx`, importer le composant et le placer dans `<body>`, après `<Toaster />` :

<!-- ajout: app/layout.tsx après: import { partageCommun } from "@src/lib/seo/seo"; hebergement: vercel -->
```tsx
import { SpeedInsights } from "@vercel/speed-insights/next";
```

<!-- remplacer-ligne: app/layout.tsx début: <Toaster /> hebergement: vercel -->
```tsx
        <Toaster />
        <SpeedInsights />
```

4. Dans `next.config.ts`, objet `sources` : en développement, le composant charge sa version de diagnostic depuis `https://va.vercel-scripts.com`. Remplacer le bloc `"script-src"` par :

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

5. Lancer `npm run build` (la page d'accueil reste statique : le composant gère seul son `<Suspense>`), `/pulse:commit`, puis `/pulse:deploy`. En ligne, le script se charge depuis le site lui-même (`/_vercel/speed-insights/script.js`) : la CSP de production reste inchangée. Rien n'est mesuré en développement.
6. Les premières données apparaissent dans l'onglet Speed Insights après quelques visites réelles.

