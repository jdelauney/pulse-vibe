# Speed as visitors experience it: rules of /pulse:perf

For `mesurer` and `corriger`, any technology; stack-specific fixes come from the stack pack. Facts collected on 2026-10-07 from Lighthouse 13.5.0 and Google's official documentation (web.dev, developer.chrome.com, developers.google.com).

## 1. What is measured

Accurate sentence about Google, to repeat as is: « Google tient compte de l'expérience des vrais visiteurs, parmi beaucoup d'autres signaux ; la pertinence du contenu passe avant. Le score de la simulation Lighthouse n'est pas utilisé pour le classement. »

The **Core Web Vitals**:

| Measurement | Displayed name | Everyday image |
|---|---|---|
| LCP (Largest Contentful Paint) | « Affichage du contenu principal » | « le plat principal arrive sur la table » |
| CLS (Cumulative Layout Shift) | « Stabilité de la page » | « la page qui saute au moment où l'on veut cliquer » |
| INP (Interaction to Next Paint) | « Réaction aux clics » | « le serveur du restaurant qui vous entend tout de suite, ou pas » |

INP needs real interactions, so it does not exist in simulation: read **TBT** instead (« Blocages pendant le chargement »).

## 2. The thresholds

| Measurement | Good | Needs improvement | Poor | Status |
|---|---|---|---|---|
| LCP | ≤ 2.5 s | 2.5 to 4 s | > 4 s | Core Web Vital |
| INP | ≤ 200 ms | 200 to 500 ms | > 500 ms | Core Web Vital (field only) |
| CLS | ≤ 0.1 | 0.1 to 0.25 | > 0.25 | Core Web Vital |
| FCP (first display) | ≤ 1.8 s | 1.8 to 3 s | > 3 s | diagnostic |
| TTFB (server response) | ≤ 0.8 s | 0.8 to 1.8 s | > 1.8 s | diagnostic |
| TBT (simulation) | ≤ 200 ms | 200 to 600 ms | > 600 ms | lab equivalent of INP |
| Performance score (simulation) | ≥ 90 | 50 to 89 | < 50 | diagnostic indicator |

- Lights: 🟢 « bon », 🟠 « à améliorer », 🔴 « mauvais », computed by `pulse-aidd perf`.
- In the field, a page "passes" the Core Web Vitals when **all three** (LCP, INP, CLS) are good at the **75th percentile** of visits, separately on mobile and desktop.
- Performance score (Lighthouse 10 to 13): TBT 30%, LCP 25%, CLS 25%, FCP 10%, Speed Index 10%.

## 3. Two sources, always separate

| | Simulation (lab) | Real visitors (field) |
|---|---|---|
| Tool | Lighthouse: through PageSpeed Insights (Google's servers, key) or locally (`npx lighthouse`, no key) | CrUX API (key), or real measurement installed on the site (pack recipe) |
| What it is | a simulated load: average phone, slow 4G (150 ms latency, 1.6 Mbit/s), processor slowed 4 times | Chrome visits of the last 28 days, 75th percentile |
| Used to | find causes, compare before and after | know what visitors live; this is what Google looks at |
| Limits | varies between runs; does not see INP | Chrome only (no iPhone, Safari or Firefox); an unpublished traffic threshold; only the first load of each visit |

- Each displayed figure states its source: « Simulation : téléphone moyen en 4G lente » or « Vos vrais visiteurs (Chrome), sur 28 jours ». A table presents a single source.
- **No CrUX data** (`pulse-aidd perf terrain` answers « Pas encore de données »): normal for a recent or little-visited site. Offer the real measurement (`/pulse:perf suivre`), which gives figures from the first visits.
- **Internal navigation** without reloading (single-page application): CrUX and the simulation measure only the first load.
- Read field data with `pulse-aidd perf terrain`, not in the PageSpeed Insights JSON (`terrainPsi`): Google has announced its removal.

## 4. Measure correctly

**What is measured.** The site **built for production**: the live site (PageSpeed Insights or local), or the local build served in production mode. Preview addresses protected by the host are unreachable for PageSpeed Insights.

**Choose the source.**
- Google key present and site online: PageSpeed Insights (figures comparable between machines).
- Otherwise: local Lighthouse, on Chrome or Playwright's Chromium (Node.js 22.19 or later). Its figures compare only with another measurement from the same machine.

**Runs and median.**
- 3 runs per page for an overview; 5 for a before/after that must decide. Runs follow each other, one at a time.
- `pulse-aidd perf mesurer` warms each page (2 requests) to avoid measuring a cold start, then takes the **median** of each measurement; the diagnostics come from the **median run** (median score).
- **Unstable**: LCP varies by more than 1 s or more than 30% of its median, or the score by more than 10 points. Show the value without concluding, run this page again alone with `--passages 5`; still unstable: look for content that changes between loads (lazy-loaded image, carousel, animation, random content).
- **Before/after** (`pulse-aidd perf comparer`): « mieux » only if every "after" measurement beats every "before" one and the difference really counts (50 ms or 5% for a duration, 0.01 for CLS, 2 score points); otherwise « dans le bruit ».

## 5. Read the Lighthouse 13 diagnostics

`pulse-aidd perf mesurer` lists the failing diagnostics of the performance category (score < 0.9), from the largest estimated gain to the smallest, with the element or resource at fault.

| Identifier | What the visitor lives | Cause in simple words | Generic fix | Who decides |
|---|---|---|---|---|
| `image-delivery-insight` | the large image arrives late | image too heavy, too large for the screen, or in an old format | modern format (WebP, AVIF), size adapted to the screen (several sizes offered to the browser), compression | Pulse |
| `lcp-discovery-insight` | the main content appears late | the main image is discovered late, or lazy-loaded | main image present in the initial HTML, immediate loading (`loading="eager"`), high priority (`fetchpriority="high"`) | Pulse |
| `lcp-breakdown-insight` | (explanation) | LCP breakdown: server response, wait before loading, loading, display | fix the longest of the four parts | — |
| `render-blocking-insight` | blank page at first | style sheets or scripts block the display | essential styles inlined in the page, scripts deferred | Pulse |
| `cls-culprits-insight`, `unsized-images` | the page jumps | image, video, ad or block without dimensions; font that changes the layout; content inserted above | width and height (or ratio) on every image and block, space reserved for what arrives later | Pulse |
| `font-display-insight` | invisible text, or text that changes look | the web font arrives late | font hosted on the site, few weights, `font-display: swap`, adjusted fallback font | Pulse (font choice: the user) |
| `document-latency-insight` | everything starts late | slow server, redirects, uncompressed page | cache, compression, redirect removed, server close to visitors and to the database | Pulse, or hosting choice (the user) |
| `cache-insight` | later visits stay slow | files do not stay in the browser's cache | long cache headers on versioned files | Pulse |
| `third-parties-insight` | the page is sluggish | other companies' scripts (chat, statistics, video, map, ads) | remove them, load them after the page, or use a clickable facade | **the user** (each third-party tool is a choice) |
| `unused-javascript`, `unused-css-rules`, `duplicated-javascript-insight` | longer loading | code sent but unused on this page, or sent twice | split the code per page, load on demand, remove duplicate libraries | Pulse |
| `legacy-javascript-insight` | slightly longer loading | code adapted to very old browsers | target current browsers | Pulse |
| `unminified-javascript`, `unminified-css` | longer loading | files not compacted | production build (minification) | Pulse |
| `total-byte-weight` | page slow to load, data plan consumed | page too heavy | images first, then code, then fonts | Pulse |
| `dom-size-insight` | slow reactions | page with very many elements | pagination, shorter lists, collapsed content | Pulse (content: the user) |
| `forced-reflow-insight`, `long-tasks`, `bootup-time`, `mainthread-work-breakdown`, `inp-breakdown-insight` | clicks that react late | too much work at once in the browser | split the work, lighten the code run at load | Pulse |
| `non-composited-animations` | jerky animations, page that moves | animation of properties that shift the layout | animate only `transform` and `opacity` | Pulse |
| `bf-cache` | slow back navigation | the page cannot be kept in memory for the return | remove the reported blockers (`unload` handler, `no-store` header on a public page) | Pulse |
| `modern-http-insight` | slightly longer loading | old HTTP protocol | HTTP/2 or HTTP/3 (host setting) | hosting |
| `viewport-insight` | touch delay on phones | page not adapted to mobile screens | `viewport` tag | Pulse |
| `network-dependency-tree-insight` | (explanation) | chain of files waiting for each other | read with `render-blocking-insight`; often no action of its own | — |

- **A framework's baseline**: on a nearly empty page, a little "unused" or "legacy" JavaScript from the framework itself is normal. Focus on what the project adds (images, fonts, third-party scripts, libraries).
- **Server side**: a poor TTFB or a failing `document-latency-insight` comes from the server (database queries, cold start, region): write a « côté serveur » line in the report, and redirect to `/pulse:fix` or a user story.
- Identifiers are shown for the « Développeur » profile; for others, the cause in simple words and the named element (« la grande photo de l'accueil », « le bouton de discussion en bas à droite »).

## 6. The budget

`pulse-aidd reference perf/budget.md`, loaded by `suivre`.

## 7. Myths to correct

1. « Le score Lighthouse fait le classement Google. » Google looks at real visitors, among many other signals.
2. « 100/100 ou rien. » Above 90, the gain is no longer perceptible.
3. « Une mesure suffit. » The median of 5 runs is twice as stable as a single run (Lighthouse documentation on variability).
4. « Le mode développement donne une idée. » It measures another site: build in production mode first.
5. « Mesurer avant la mise en ligne montre la correction. » PageSpeed Insights measures what is online.
6. « Le LCP de la simulation est le vrai LCP. » It is a projection; the field can differ.
7. « Pas de données CrUX, donc site lent. » Only not enough Chrome visitors.
8. « Accessibilité à 100 = site accessible. » Only the automatable part is checked: `/pulse:ui audit` and manual tests complete it.
9. « Le CO2 par visite est une mesure. » It is an estimate from a method; page weight and number of requests are measured.
10. « Lighthouse CI est à jour. » As of 2026-10-07, `@lhci/cli` still ships Lighthouse 12: `pulse-aidd perf` calls Lighthouse 13 directly.

## 8. Boundaries

| Question | Command |
|---|---|
| Speed, stability, reactivity, weight of what the visitor downloads | `/pulse:perf` |
| Real accessibility, appearance, interface texts | `/pulse:ui audit` (Lighthouse's accessibility score is only a hint of it) |
| Security headers (CSP, HSTS…) | `/pulse:security entetes` |
| Slowness of a part of the code (database queries, computation, action, memory) | `/pulse:perf code <cible>` |
| Server quotas and cost | « côté serveur » line of the report, then a user story |
