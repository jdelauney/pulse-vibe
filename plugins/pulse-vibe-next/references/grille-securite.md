# Pulse Next.js pack – security grid

Audit grid of an application of the pack (Next.js, Drizzle, better-auth, next-safe-action). Each point gives the rule, its proof and the skeleton's tool (`src/lib/securite/`). `npm test` already checks the rules of `tests/securite.test.ts` in all the code: a point covered by this test is proven by its success.

| # | Point | Rule | Proof | Tool |
|---|---|---|---|---|
| 1 | Server actions | Each action goes through `actionPublique`, `actionConnectee`, `actionAdmin` (recipe `admin`) or `actionFormulairePublic`: schema, session and log. An action is a public entry point, callable without the page. | `npm test` (action-sans-client) | `src/lib/safe-action.ts` |
| 2 | Authorization | Each read and each write checks on the server that the data belongs to the signed-in user (`utilisateurConnecte()`, owner's id in the query). `proxy.ts` only does a quick redirect. | `git grep -n "where(" src/db`: each query of personal data filters by owner; integration test « un autre compte ne lit pas » | `actionConnectee`, `utilisateurConnecte()` |
| 3 | What goes to the browser | A client component receives a reduced object (no password hash, token or internal field). No secret in `NEXT_PUBLIC_`. No published source maps. | `npm test` (secret-public, configuration-ouverte); review the props of `"use client"` components | `src/config/env.ts` |
| 4 | Cache and personal data | A page or data tied to the session enters no shared cache: `"use cache"` only for data common to everyone; `private, no-store` on signed-in addresses. | `pulse-aidd sonder <adresse>/compte --entetes`: `no-store`; `git grep -n '"use cache"'` outside personal data | `cheminsPrives` of `next.config.ts` |
| 5 | Server requests to the outside | `remotePatterns` names each domain; a server-side `fetch` to an externally supplied address checks the address before the call. | `npm test` (configuration-ouverte); `pulse-aidd defauts` (adresse-variable) | `adresseWeb` |
| 6 | Routes (Route Handlers) | A route that writes checks the origin, or is listed with its reason in `ROUTES_SANS_ORIGINE` (signature, token). A GET modifies nothing. The body is read with a bound. | `npm test` (route-sans-origine, get-qui-ecrit, corps-sans-borne) | `lireCorpsBorne`, `lireOctetsBornes` |
| 7 | Redirects | A return address read from the page's address stays a path of the site. | `npm test` (redirection-ouverte) | `cheminDeRetour` |
| 8 | Injection into the page | React displays text as is; `dangerouslySetInnerHTML` only in `<JsonLd>`, or after DOMPurify. | `pulse-aidd defauts` (html-brut) | `<JsonLd>` |
| 9 | SQL | Values go through Drizzle or the `` sql`…` `` template; `sql.raw()` receives only fixed text. | `npm test` (sql-brut); `git grep -n "sql.raw\|execute(" src` | Drizzle |
| 10 | Uploaded files | Announced size and type checked, real type read from the first bytes, random storage name, download as an attachment. | tests of the recipe `fichiers` | `typeReel` |
| 11 | Session | Cookies `HttpOnly`, `Secure` online, `SameSite=Lax` (better-auth); prefix `__Secure-` set by better-auth. | `pulse-aidd sonder <adresse>/connexion --entetes` after a sign-in; e2e of the recipe `connexion` | better-auth |
| 12 | Limits | Sign-in, sign-up, e-mails and payment limited by IP address and by account; public form by honeypot field, delay token and limit. | tests of the recipe `limite` | `exigerLimite`, `ipDuClient` |
| 13 | Errors and logs | The browser receives a message for the user and a reference, never the technical message; the log masks passwords, tokens and codes. | `pulse-aidd defauts` (erreur-exposee); logger test (`CLES_MASQUEES`) | `reponseErreur()`, `logger` |
| 14 | Service routes | Cron, webhook, health: secret compared in constant time, minimal public response. | `npm test` (secret-compare) | `secretEgal`, `porteurValide` |
| 15 | Headers | The eight headers on all responses, `_next/static` and 404 included, without `X-Powered-By`; a single HSTS line online. | `pulse-aidd sonder <adresse> --entetes` on `/`, a file of `_next/static`, `/favicon.ico`, `/robots.txt`, an unknown address; `e2e/securite.spec.ts` | `next.config.ts` |
| 16 | Indexing | `robots.txt` and `sitemap.xml` without private pages; content shared by link (recipe `partage-par-lien`) in `noindex` (`X-Robots-Tag`), out of the sitemap, `private, no-store`. | `pulse-aidd sonder <adresse>/robots.txt`; `cheminsNonIndexes` | `app/robots.ts`, `app/sitemap.ts` |
| 17 | Dependencies | Lock file committed, installation with `npm ci`, `allowScripts` aligned with the lock file, `npm audit --omit=dev` without a high vulnerability; Next and React up to date, a critical vulnerability fixed within the day. | `npm ci --dry-run`; `npm audit --omit=dev --audit-level=high`; `npm install-scripts ls` empty | `.github/dependabot.yml` |

## Accepted choices (to explain, not to fix)

- **`'unsafe-inline'` in `script-src` and `style-src`**: reason in "Security headers" (`pulse-aidd pile contexte security`). A sensitive application that accepts the cost of a nonce uses the recipe `csp-stricte`.
- **No COEP**: it would block the anti-robot check, embedded content and images from other sites, for a protection useful only to pages that share their memory between windows.
- **`immutable` cache of `_next/static`**: each file carries a hash in its name; a new version changes the name. A scanner reports it as "information" only.
- **HSTS without `includeSubDomains` or `preload`**: decided at go-live, after checking each subdomain.
- **Scanner false positives**: directory traversal on `/_next/static` (the server answers 404 to `..`); SQL injection on a honeypot field or a form token (value ignored by design, no handmade query: point 9).
