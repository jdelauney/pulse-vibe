# SEO: the launch (`/pulse:seo lancer`)

After the go-live on the **final domain**. The user acts on each site themselves (their accounts, their access).

## 1. A single address for the site

- Choose the official address (with or without `www`) with the user; write it in `docs/seo.md` (`adresse:` of the `pulse-seo` block) and in the stack's site address variable (pack or host instructions).
- Redirect the other variants (http, with or without `www`, address provided by the host) to it with a permanent redirect, in the host's domain settings.
- Proof: `pulse-aidd seo <adresse officielle>` (checks L2 and L11).

## 2. Google Search Console and Bing

Follow `pulse-aidd reference search-console/relier.md`, steps 1a to 1e then 1g. Data access (1f) is offered later with `/pulse:search-console lire`.

Then, in Search Console, **« Inspection de l'URL »** of the home page → « Demander une indexation ». Explain that a green test is a good sign, not a proof: the inspection tool sometimes receives a more complete version than Googlebot. Record in « Suivi »: date, property type, verification method, sitemap state, Bing.

## 3. The share card and structured data

- **LinkedIn Post Inspector** (linkedin.com/post-inspector): paste the home page address; the tool also clears LinkedIn's cache.
- **Rich Results Test** (search.google.com/test/rich-results): eligibility for Google's rich results.
- **Schema Markup Validator** (validator.schema.org): schema.org validity.

## 4. AI assistants

- Reports to open once with the user: Bing Webmaster Tools → **AI Performance** (citations in Copilot); Search Console → report of impressions in generative AI features.
- Site statistics: visits from ChatGPT carry `utm_source=chatgpt.com`.

## 5. The appointments

- **In 1 month**: Search Console → Pages (indexed, excluded and why), Performance (first real queries: these are the customers' true words, to carry into `docs/seo.md`). Then `/pulse:seo audit`.
- **In 3 months**: same reading, and a **manual test**: 5 customer questions asked to 3 assistants; record in « Suivi » the question, the assistant, cited yes or no, the date. An isolated test proves nothing.
- Recall the delays: a few days for indexing, weeks to months for ranking.
- Write the date of the first appointment in `docs/seo.md`, line « **Prochain rendez-vous** »: today's date plus one month, in AAAA-MM-JJ format. `/pulse:status` reads there that the launch is finished.

## 6. Going further

Detailed tracking (queries, pages, month-to-month change): `/pulse:search-console`, by CSV export without any secret, or by read-only Google connection.
