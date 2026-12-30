# Security headers (`/pulse:security entetes`)

Security headers tell the browser what a page may do (framing, script addresses…); they limit the damage of a display flaw (XSS) or a booby-trapped site.

Applies only if the application is served over the web. First read « Pile retenue » and « Hébergement et mise en ligne » of `docs/technical.md`.

## 1. Find the external sources (for the CSP)

The **Content-Security-Policy** (CSP) blocks every address it does not list: first find what the app loads.

```bash
git grep -n -E "https?://|wss?://" -- . ":!docs" ":!aidd_docs" ":!*.md"
```

Then read each client code result and classify it, adding the services listed in « Pile retenue » and in `.env.example`:

| What the app loads | CSP directive |
|---|---|
| External scripts | `script-src` |
| External stylesheets | `style-src` |
| Fonts | `font-src` |
| Images, map tiles, stored files | `img-src` |
| API calls, real-time connections (`https://`, `wss://`) | `connect-src` |
| Content embedded in a frame (payment, video) | `frame-src` |

Take the exact addresses to allow from each service's official documentation, and keep to those.

Present the list to the user: « Voici les services que votre appli utilise. Ils seront autorisés, tout le reste sera bloqué. »

## 2. Where to configure the headers

Server, host or framework configuration, per the stack: file or setting and exact syntax from its official documentation. Declare each header only once, all in the same place. If a configuration file already exists, complete it and leave the rest intact.

Write a comment in French above each header to explain its role.

## 3. The expected headers

| Header | Starting value | Role |
|---|---|---|
| `Content-Security-Policy` | see below | Only the listed sources can load code, styles, images… |
| `Strict-Transport-Security` | `max-age=63072000` | Always HTTPS (2 years); `includeSubDomains` only when the user confirms that every subdomain responds over HTTPS; `preload` only on their decision (see below) |
| `X-Frame-Options` | `DENY` | Forbids displaying the site in a frame (anti-clickjacking) |
| `X-Content-Type-Options` | `nosniff` | The browser respects the declared file type |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Sends only the site's origin to other sites |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), browsing-topics=()` | Turns off unused sensitive features and the browser's ad tracking |
| `Cross-Origin-Opener-Policy` | `same-origin` | A page of another site, opened from the app, cannot control its window |

Starting CSP, directive by directive, to complete with the sources found in step 1:

- `default-src 'self'`
- `script-src 'self'` + external scripts found
- `style-src 'self'` + external stylesheets found
- `img-src 'self' data:` + external images found
- `font-src 'self'` + external fonts found
- `connect-src 'self'` + APIs and real-time connections found
- `frame-src` only if embedded content is needed
- `frame-ancestors 'none'`
- `base-uri 'self'`
- `form-action 'self'`
- `object-src 'none'`
- `upgrade-insecure-requests`

Directives are separated by `; ` in the header value.

- Aim for a `script-src` without `'unsafe-inline'`: put the code in separate files, outside event attributes and inline scripts. If the chosen technology injects inline scripts, look in its documentation for the recommended method (nonce or hash); failing that, accept `'unsafe-inline'` and explain it to the user.
- Nonce and prerendered pages: a nonce changes at each visit, so every page carrying it is recomputed at each visit (slower, costlier, no cache). If the technology prerenders pages, prefer hashes when it offers them; otherwise keep `'unsafe-inline'` and explain it to the user.
- `preload` in `Strict-Transport-Security` registers the domain in browsers, for all its subdomains, and is hard to remove: add it only if the user decides so, informed of this consequence.
- `'unsafe-eval'` only if the documentation requires it, and only in development.
- If the app uses geolocation, the camera or the microphone, remove the matching value from `Permissions-Policy`.
- In development, the « lancer en local » command may need an extra local connection (automatic reload): allow it only in development.
- `X-XSS-Protection` is **obsolete** (ignored by recent browsers): keep to the CSP, which replaces it.

## 4. Verify

1. Start the app with the « lancer en local » command of « Commandes du projet ». If the headers are configured at the host and the local tool ignores them, verify after the go-live.
2. `pulse-aidd sonder <adresse> --entetes`: the headers appear in the response.
3. Open the app and go through the main screens with the browser console open (F12): the console must stay free of "Content Security Policy" errors. Otherwise, add the exact address of the legitimate blocked source, never `*`.
4. After the go-live: https://securityheaders.com and https://csp-evaluator.withgoogle.com.
5. If « Commandes du projet » includes end-to-end tests: write a test that requests the home page, an unknown address and a file such as `robots.txt`, then checks the presence of each header of the table and of the CSP directives `frame-ancestors`, `object-src`, `base-uri` and `form-action`.

## 5. Report

```
🛡️ En-têtes de sécurité – <projet>
Fichier ou réglage modifié : <emplacement, selon la pile retenue>
Services autorisés dans la CSP : <liste>
En-têtes : ✅ CSP · ✅ HSTS · ✅ X-Frame-Options · ✅ X-Content-Type-Options · ✅ Referrer-Policy · ✅ Permissions-Policy · ✅ Cross-Origin-Opener-Policy
À tester : <étapes de la section 4>
```

Next step: test (section 4), then `/pulse:commit`.
