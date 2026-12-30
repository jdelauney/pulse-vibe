# Pulse Next.js pack – for /pulse:seo

**Where things live** (pack skeleton):

| What | File |
|---|---|
| Site address (`SITE_URL`, otherwise Vercel production domain, otherwise `http://localhost:3000`) | `src/config/site.ts`: `adresseDuSite()` |
| Metadata of a public page (title, description, official address, full share card) | `src/lib/seo/seo.ts`: `metadonneesDePage()` |
| Title template, `metadataBase`, common share card | `app/layout.tsx` |
| AI robot policy (A, B, C, D) | `src/lib/seo/politique-robots.ts`; `app/robots.ts` reads it |
| Sitemap (public pages, real dates) | `app/sitemap.ts` |
| Share image, icons | `app/opengraph-image.tsx`, `icon.tsx`, `apple-icon.tsx` |
| Structured data | `src/lib/seo/donnees-structurees.ts` (functions typed with `schema-dts`) and `src/components/shared/elements/json-ld.tsx` (`<JsonLd>`) |
| Signed-in pages kept out of Google | `app/(connecte)/layout.tsx` (`robots: { index: false, follow: false }`) |
| Authentication pages (sign-in, sign-up, password) | `robots: { index: false, follow: false }` in their `metadata`, out of the sitemap, open to robots.txt (`pulse-aidd pile reference fiche.md`, rule 47) |

- **audit**: build with `npm run build`, serve with `npm run start` (address `http://localhost:3000`), then `pulse-aidd seo http://localhost:3000 --ia --chemins "$(pulse-aidd pile seo-code --pages)"`. Then `pulse-aidd pile seo-code` (checks C1 to C13, NC1 to NC3). Fix in this order: C1 and C6 (site address, robots, sitemap); L4, L5, L11; C3 and C4 (page metadata); the rest.
- **bases**: read the overview with `pulse-aidd pile recette seo`, then load each useful step with `pulse-aidd pile recette seo etape <id>` (and `tests` on demand).
- **textes**: every public page exports `metadata = metadonneesDePage({ titre, description, chemin })` with the texts of `docs/seo.md`, and is listed in `PAGES_PUBLIQUES` of `app/sitemap.ts`, except the authentication pages. The home page passes `accueil: true` (title displayed as is).
- **ia**: change `politiqueRobotsIa` (and, if chosen, `signalDeContenu`, `cheminsFermes`) in `src/lib/seo/politique-robots.ts`; show the robots.txt produced (`npm run build`, `npm run start`, then open `/robots.txt`). Public page metadata stays prerenderable (reads in `"use cache"`, without `cookies()` or `headers()`): Googlebot and AI robots then receive it in `<head>`, without touching `htmlLimitedBots`.
- **lancer**: variable `SITE_URL` = the official address (e.g. `https://www.mon-site.fr`) in Vercel, for Production only, then redeploy; domain and redirection of variants in Vercel (Project → Settings → Domains); Search Console verification: "Verification tag" or "Own domain" of the pack's Search Console instructions (`pulse-aidd pile reference contexte/search-console.md`).
