# Pulse Next.js pack – for security

## Security headers (`/pulse:security entetes`, point S12)

- **Where**: `next.config.ts`, function `headers()`, applied to all addresses (`/:path*`). The skeleton already sends eight headers (CSP, HSTS, COOP, CORP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`), never `X-Powered-By`. Per-address lists: `sourcesCrossOrigin` (file loaded by another site), `cheminsPrives` (`private, no-store`: every signed-in page), `cheminsNonIndexes` (`noindex`). No COEP (accepted choice of the grid). `next.config.ts` without a `sources` object (older project): apply its note in `pulse-aidd pile reference migrations.md`.
- **Add a service to the CSP**: complete the `sources` object of `next.config.ts`, in the directive concerned (`connect-src` for a call from the browser, `img-src` for an image, `script-src` for a script, `frame-src` for embedded content: add the `frame-src` key if missing). Write the exact address given by the service's documentation. Keep a single `headers()`: when two rules set the same header on the same address, the last one replaces the first.
- **Why `'unsafe-inline'` in `script-src`**: Next.js inserts scripts in every page. The other method, a nonce, recomputes each page at each visit: no more prerendering (`cacheComponents`) or cache. Hashes (`experimental.sri`) leave the inserted scripts blocked (tried with Next.js 16.4.0). The CSP keeps these protections: scripts limited to the site and the listed sources, no plugin, no form sent elsewhere, no frame. Injection-free display relies on React and `<JsonLd>` (S6).
- **HSTS**: `max-age=63072000`; `includeSubDomains` is decided at go-live. Vercel also sends this header; the project's value holds at any host. The `preload` option registers the domain in browsers, for all its subdomains, and is hard to remove: explain this consequence to the user, then add it only if they decide so.
- **`proxy.ts`** (added by the `connexion` recipe) only does a quick redirect to sign-in. Authorization is decided server-side: `actionConnectee` for actions, `utilisateurConnecte()` for pages.
- **Sources added by recipes**: `fichiers` (`s3` storage) adds the S3 service's and the bucket's hosts to `connect-src`; `mesure-reelle` (option A) adds `https://va.vercel-scripts.com` to `script-src`, in development only; `formulaire-public` (Turnstile option) adds `https://challenges.cloudflare.com` to `script-src` and `frame-src`. The other recipes go through the server and leave the CSP as is.
- **Vercel previews**: the CSP blocks Vercel's toolbar (`https://vercel.live`); accept these violations, or turn the toolbar off in the Vercel settings.

Audit: `pulse-aidd pile reference grille-securite.md` (17 points, proofs, accepted choices).

## Skeleton tools (`src/lib/securite/`)

Request body: `lireCorpsBorne(requete, max)` (413 beyond it); return address: `cheminDeRetour`; secret or token: `secretEgal`, `porteurValide`, never `===`; IP: `ipDuClient`; entered address: `adresseWeb`; file type: `typeReel`. Register a route that writes without checking the origin (signed webhook, token), with its reason, in `ROUTES_SANS_ORIGINE` of `tests/securite.test.ts`, and a paid call in `APPELS_COUTEUX`. `npm test` checks these rules; the end-of-turn check covers those of level 🔴.

## Verify

1. `npm run build`, then `npm run start`.
2. `pulse-aidd sonder http://localhost:3000 --entetes`: the eight headers appear, without `x-powered-by`.
3. `npm run test:e2e`: `e2e/securite.spec.ts` checks the headers served and the absence of CSP violations.
4. After the go-live: `pulse-aidd sonder <adresse du site> --entetes` shows a single `strict-transport-security` line, then https://securityheaders.com.

To locate a file (actions, reads, adapters, proxy): `pulse-aidd pile reference architecture.md`. Stack rules: `pulse-aidd pile reference fiche.md` (§ 3 and 4).
