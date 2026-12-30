# Pulse Next.js pack – for /pulse:perf

Next.js 16.4 on Vercel. Exact documentation of the installed version: `node_modules/next/dist/docs/` (paths below relative to this folder).

## Measure the skeleton locally

- Pages: `app/**/page.tsx` (a folder in brackets, `[id]`, is a detail template; the `(connecte)` group stays out of the measurement).
- Build then serve in production mode: `npm run build`, then `npx next start -p 3456` in the background (a free port); measure `http://localhost:3456/…` with `--source local`. Stopping the server on Windows: `netstat -ano` gives the process listening on the port; `taskkill /PID <n> /T /F`.
- On the bare skeleton, Lighthouse 13 reports `unused-javascript` (≈ 50 KiB) and `legacy-javascript-insight` (≈ 13 KiB): this is the normal baseline of Next.js and React, outside the priorities.

## Next.js 16.4 fixes, by Lighthouse 13 diagnostic

| Diagnostic | Fix in this project | Source (shipped docs) |
|---|---|---|
| `lcp-discovery-insight` (main image) | `<Image … loading="eager" fetchPriority="high" />` on the page's main image, and only on it: both, or the diagnostic keeps failing (stack sheet, rule 32, `preload` and `priority` included) | `01-app/03-api-reference/02-components/image.md` (`preload`, `loading`, `priority`) |
| `image-delivery-insight` | `next/image` for every image; static import (`import photo from "./photo.jpg"`) for the site's images (automatic dimensions and `immutable` cache); accurate `sizes` (e.g. `"(max-width: 768px) 100vw, 720px"`); enable AVIF in `next.config.ts` (`images.formats: ["image/avif", "image/webp"]`: lighter, slower encoding); `images.qualities` is mandatory since Next 16 (`[75]` by default): a `quality` outside the list falls back to the closest | `image.md` (`sizes`, `formats`, `qualities`, `minimumCacheTTL`) |
| `cls-culprits-insight`, `unsized-images` | `next/image` requires `width` and `height`, or `fill` in a sized parent (`relative` + height or `aspect-*`); reserve space for content loaded later (`Skeleton` of the same size in the `fallback` of the `<Suspense>`) | `image.md` (`fill`) |
| `font-display-insight` | fonts served by the site (`app/polices.css`, installed with `pulse-aidd pile police`: `font-display: swap`, latin and extended latin sets loaded on demand); one or two families, only the weights used (`--graisses`) | `01-app/03-api-reference/02-components/font.md` |
| `render-blocking-insight` | a single small style sheet (Tailwind): leave it. If this diagnostic is a real priority (first visits on a slow network), propose `experimental: { inlineCss: true }` in `next.config.ts`, with the user's agreement: **experimental** option, styles inlined in every page, without a separate cache | `01-app/03-api-reference/05-config/01-next-config-js/inlineCss.md` |
| `third-parties-insight`, `long-tasks`, `bootup-time` | `next/script` with `strategy="lazyOnload"` for a non-essential third-party tool, placed in the page that uses it (not in the layout); the `worker` strategy does not work with the App Router; `@next/third-parties` (YouTube, Google Maps, GTM) is experimental: propose it with that status | `01-app/02-guides/scripts.md`, `01-app/02-guides/third-party-libraries.md` |
| `unused-javascript`, `duplicated-javascript-insight`, `forced-reflow-insight`, `inp-breakdown-insight` | server components by default, `"use client"` on the smallest interactive component; large client component loaded on demand with `next/dynamic`; find large modules with `npx next analyze --output` (before/after comparison: `--snapshot`); React Compiler active: simple components | `01-app/02-guides/lazy-loading.md`, `01-app/02-guides/package-bundling.md` |
| `document-latency-insight`, TTFB | static shell served by the CDN: the page keeps its title and fixed texts, data reading goes in a small component under `<Suspense>`; common data with `"use cache"` + `cacheLife(...)`; segment options (`export const dynamic`, `revalidate`) replaced by these tools; functions in `fra1` (`vercel.json`), close to Neon Frankfurt. Neon database asleep after 5 minutes without a query: the first visit is slower (the warm-up of `pulse-aidd perf` keeps it out of the measurement) | `01-app/02-guides/optimizing-the-static-shell.md`, stack sheet § 2 |
| `cache-insight` | `/_next/static/` files already in long cache at Vercel; site images by static import; `images.minimumCacheTTL` (4 h by default) for remote images | `image.md` (`minimumCacheTTL`) |
| `bf-cache` | no `unload` handler; public pages without a hand-added `Cache-Control: no-store` | — |
| Slow internal navigation (outside Core Web Vitals) | `partialPrefetching: true` (already in `next.config.ts`), `<Link>`; `instant()` test of `@next/playwright` to protect the home page's static shell | `01-app/02-guides/instant-navigation.md`, `01-app/02-guides/optimizing-prefetching.md` |

Next.js also offers official agent skills (`next-bundle-optimizer`, `next-cache-components-optimizer`): `01-app/02-guides/ai-agents.md`. Propose them as a dependency, with the user's agreement.

## Vercel

- Measure the **production** address: previews are protected by default (Vercel Authentication), and PageSpeed Insights gets a sign-in page there.
- Hobby plan: 5,000 image transformations per month; beyond that, new images answer 402 and `next/image` shows only the alternative text. The Hobby plan is reserved for personal non-commercial use.
- Real measurement (Vercel Speed Insights, or `useReportWebVitals` to a route of the site): read the overview with `pulse-aidd pile recette mesure-reelle`, then load each useful step with `pulse-aidd pile recette mesure-reelle etape <id>` (and `tests` on demand).
- CI: serve the local build with `npm run build` then `npx next start -p 3000`; GitHub Actions' `ubuntu-latest` image includes Google Chrome.
