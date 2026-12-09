import type { NextConfig } from "next";

const enDeveloppement = process.env.NODE_ENV === "development";
const autonome = process.env.PULSE_SORTIE === "standalone";

// Sources autorisées par la Content-Security-Policy (CSP) : tout le reste est bloqué.
// Une recette qui charge un service externe ajoute ici son adresse exacte.
const sources: Record<string, string[]> = {
  "default-src": ["'self'"],
  // Next.js insère des scripts dans la page. Sans nonce (qui rendrait chaque page dynamique),
  // 'unsafe-inline' est la méthode de sa documentation. 'unsafe-eval' sert aux messages
  // d'erreur de React, en développement seulement.
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    ...(enDeveloppement ? ["'unsafe-eval'"] : []),
  ],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "blob:", "data:"],
  "font-src": ["'self'"],
  "connect-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
};

const csp = [
  ...Object.entries(sources).map(
    ([directive, valeurs]) => `${directive} ${valeurs.join(" ")}`,
  ),
  "upgrade-insecure-requests",
].join("; ");

// Adresses chargées par un autre site (logo d'un e-mail ouvert dans une messagerie web, image d'aperçu
// partagée) : Cross-Origin-Resource-Policy « cross-origin » au lieu de « same-origin ». Une recette qui en
// sert une ajoute ici son adresse (ex. "/logo-email.png", "/partage/:path*").
const sourcesCrossOrigin: string[] = [
  // Les recettes ajoutent leurs adresses sous cette ligne.
];

// Réponses qui dépendent de la session : aucun cache ne les garde (navigateur, hébergeur, proxy).
// Une recette qui ajoute des pages connectées ou une route liée à la session ajoute ici son préfixe.
const cheminsPrives: string[] = [
  // Les recettes ajoutent leurs adresses sous cette ligne.
];

// Adresses à tenir hors des moteurs de recherche, fichiers et images compris (X-Robots-Tag) : liens
// de partage, fichiers servis par une route. Une page privée se protège d'abord par la connexion.
const cheminsNonIndexes: string[] = [
  // Les recettes ajoutent leurs adresses sous cette ligne.
];

// Fonctions du navigateur coupées pour tout le site. Une fonction utilisée par l'application
// (ex. "camera" pour une prise de photo dans la page) se retire de cette liste.
const fonctionsCoupees = [
  "accelerometer",
  "bluetooth",
  "browsing-topics",
  "camera",
  "display-capture",
  "geolocation",
  "gyroscope",
  "hid",
  "magnetometer",
  "microphone",
  "payment",
  "serial",
  "usb",
];

// En-têtes de sécurité envoyés avec chaque réponse (checklist Pulse, S12).
const entetesDeSecurite = [
  // Seules les sources listées ci-dessus peuvent charger du code, des styles, des images…
  { key: "Content-Security-Policy", value: csp },
  // Toujours en HTTPS, pendant 2 ans. Les sous-domaines (includeSubDomains) s'ajoutent à la mise en
  // ligne, une fois vérifié que chacun répond en HTTPS : les navigateurs retiennent l'en-tête 2 ans.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  // Une page d'un autre site, ouverte depuis celui-ci, ne peut pas piloter sa fenêtre.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Les fichiers du site ne se chargent pas dans un autre site (sauf sourcesCrossOrigin).
  // Pas de Cross-Origin-Embedder-Policy : il bloquerait les cadres et images d'autres services
  // (anti-robot, vidéos) sans rien protéger de plus dans ce site.
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  // Le navigateur respecte le type annoncé des fichiers.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Les autres sites reçoivent seulement l'adresse du site, sans le chemin de la page.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Le site ne s'affiche dans aucun cadre (anciens navigateurs ; la CSP le dit avec frame-ancestors).
  { key: "X-Frame-Options", value: "DENY" },
  // Caméra, micro, position, paiement par le navigateur, suivi publicitaire… coupés.
  {
    key: "Permissions-Policy",
    value: fonctionsCoupees.map((fonction) => `${fonction}=()`).join(", "),
  },
];

/** Une règle de headers() : un même en-tête pour une liste d'adresses. */
const regles = (adresses: string[], key: string, value: string) =>
  adresses.map((source) => ({ source, headers: [{ key, value }] }));

const nextConfig: NextConfig = {
  // Pas d'en-tête « X-Powered-By: Next.js » : il annonce l'outil aux robots qui cherchent ses failles.
  poweredByHeader: false,
  // Hébergement docker ou serveur : la construction produit .next/standalone, un serveur Node autonome
  // (node server.js), demandé par PULSE_SORTIE=standalone (Dockerfile, scripts/deployer.sh). Sans elle
  // (Vercel, npm run start en local) : la sortie habituelle de Next.js. La racine est le dossier du projet,
  // même si un autre package-lock.json traîne plus haut (sinon server.js serait rangé dans un sous-dossier).
  ...(autonome
    ? { output: "standalone" as const, outputFileTracingRoot: process.cwd() }
    : {}),
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    ...(autonome ? { root: process.cwd() } : {}),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // La règle générale d'abord : pour un même en-tête, la dernière règle qui vise l'adresse l'emporte.
    return [
      { source: "/:path*", headers: entetesDeSecurite },
      ...regles(
        sourcesCrossOrigin,
        "Cross-Origin-Resource-Policy",
        "cross-origin",
      ),
      ...regles(cheminsPrives, "Cache-Control", "private, no-store"),
      ...regles(cheminsNonIndexes, "X-Robots-Tag", "noindex"),
    ];
  },
};

export default nextConfig;
