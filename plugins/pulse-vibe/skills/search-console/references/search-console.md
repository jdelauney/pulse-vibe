# Search Console: link, read, track

Facts verified on 2026-10-07 in the official documentation; unconfirmed points are marked "⚠️ to verify".

## 1. Calendar

First data on day 2 to 3 (up to a week for a new property), first real report on day 28 (`lire`), then `suivre` every 28 days.

Before about 28 days and a few hundred impressions, CTRs and positions allow no conclusion (Pulse rule): say so, instead of commenting on the figures.

## 2. Access the data

### 2.1 CSV export (default, no secret)

1. Search Console → **Performances** → **Résultats de recherche** → choose the period (last 28 days, or 3 months).
2. **Exporter** → **Télécharger le fichier CSV**: a `.zip` archive arrives in Téléchargements.
3. `pulse-aidd search-console lire --fichier <chemin du .zip>` (the archive, its unzipped folder or a single `.csv`).

The archive contains one file per tab (queries, pages, countries, devices, appearance, dates, filters). Pulse recognizes each file by its first column, in French or English, and ignores countries, devices and appearance. File names and headers change with the granularity: preferably export in **daily** view. Pulse lists the files it does not recognize (⚠️ to verify: the headers of the current French export are not published).

The export contains neither sitemap nor inspection: the report says so.

### 2.2 Saved connection (read-only)

Setup, once: `pulse-aidd reference search-console/relier.md#1f`.

Where the access goes: the script stores it **outside the project**, in the user's Pulse configuration folder (`%APPDATA%\pulse\search-console.json` on Windows, `~/.config/pulse/search-console.json` elsewhere), readable by them alone. This personal access, valid for all their projects, never goes through the conversation, the project or the host.

Duration: the access ends if unused for 6 months, if the user removes it (Compte Google → Sécurité → third-party applications), or after 100 reconnections with the same client (the oldest are removed). To remove the access from this computer: `pulse-aidd search-console deconnecter` (also revokes it at Google).

### Exit codes of `pulse-aidd search-console`

| Code | Meaning | What to do |
|---|---|---|
| 0 | all is well | — |
| 2 | not connected | CSV export, or `connecter`: `pulse-aidd reference search-console/relier.md#1f` |
| 3 | connection expired or removed | `connecter` again, per `pulse-aidd reference search-console/relier.md#1f` (publish the application if it is in « Testing ») |
| 4 | property inaccessible with this account | check the Google account and the property (`proprietes`) |
| 5 | quota reached | retry later (inspection: 2,000 pages per day and per property, 600 per minute) |
| 6 | no data yet | normal for a new site: return on the date given |
| 1 | other problem | read the message |

## 3. Read the figures

| Figure | What it means | Image |
|---|---|---|
| Impressions | how many times a link to the site was shown in the results | « votre vitrine vue depuis la rue » |
| Clics | how many times someone clicked | « les passants qui entrent » |
| CTR | clicks ÷ impressions | « sur 100 passants qui voient la vitrine, combien entrent » |
| Position moyenne | average rank of the site's best link, weighted by impressions; smaller = better | « la place de la vitrine dans la rue » |

- **Pacific time**: Search Console days follow California time.
- **Final data**: the last 2 to 3 days are always missing; Pulse ends the period 3 days before today to avoid a false drop.
- **Hidden queries**: Google omits rare queries (privacy). The sum of the queries is therefore below the total; on a small site, the normal gap can exceed half.
- **AI in the figures**: appearances in AI Overviews and AI Mode count in the « Web » type; an AI Overview occupies **a single position**, shared by all its links.
- **CTR** depends mostly on the position and the result type: Pulse compares each query with the site's median at the same rank.

## 4. Indexing states

The inspection (`inspecter`, or the sample from `lire`) shows the state of the **already indexed** version, page by page; it is neither a live test nor the site's coverage. The full view is in the interface's « Indexation des pages » report (1,000 examples at most; « Valider la correction » takes about two weeks). Indexing is requested in the interface, one page at a time (Inspection de l'URL → Demander l'indexation): it is the only fast route for Google. "Instant indexing" tools break Google's rules (Indexing API reserved for job offers and live videos).

| State (French interface) | What to do |
|---|---|
| « Envoyée et indexée » | nothing |
| « Détectée, actuellement non indexée » | nothing right away: Google will come; check that other pages link to it |
| « Explorée, actuellement non indexée » | enrich the page's own content and its internal links; no use resubmitting it |
| « Autre page avec balise canonique correcte » | nothing: it is a copy pointing to the official version |
| « Doublon » (without canonical, or Google chose another canonical) | state the official version, align links and sitemap, differentiate the contents |
| « Exclue par la balise "noindex" », « Bloquée par robots.txt » | check that it is intended (private page) |
| « Introuvable (404) » | normal if the page no longer exists; address changed → permanent redirect (301) |
| « Soft 404 » | return a real 404, or provide real content |
| « Erreur serveur (5xx) » | check that the page responds (`pulse-aidd sonder`) |
| « Page avec redirection » | nothing if intended; put the destination page in the sitemap |

## 5. Queries with potential and actions (thresholds chosen by Pulse)

- **Close to the first page**: average position between 8 and 20, at least 20 impressions → enrich the page that answers, add links to it from the other pages.
- **Well placed, rarely clicked**: position 1 to 5, CTR below half the site's median at the same rank (at least 3 comparison queries) → rework the title and description (`/pulse:seo textes`).
- **Sitemap page without impressions**: check that the home page links to it and that it answers a real question; inspect it.
- **Brand queries** (they contain the brand name): read them separately, with the interface's brand filter if available for the site.

Each action becomes a Pulse request (`/pulse:spirc "…"`) or goes through `/pulse:seo`.

## 6. Generative AI in Search Console (2026)

- **« Performances dans l'IA générative » report**: **impressions only** in AI Overviews and AI Mode, by page, country, device and date; no clicks or queries. Absent from the API to date. These impressions also appear in the general report.
- **« Search generative AI » setting** (Paramètres → Search generative AI): « Inclure » (default), « Exclure » (the site disappears from AI Overviews, AI Mode and Discover's AI features: no links or traffic from them), or « Hériter de la propriété parente ». It is **the user's decision**, part of their AI robots policy (`/pulse:seo ia`): present the setting, let the user apply it in the interface, and record their choice.

## 7. Teaching method

Terms to explain according to the profile, with their image:

| Term | Image |
|---|---|
| Propriété | « la fiche de votre site chez Google » |
| Vérification | « prouver que la boîte aux lettres est à vous » |
| Sitemap | « le plan du magasin » |
| Indexation | « être rangé dans le catalogue de la bibliothèque » |
| Canonique | « la version officielle d'un document dont il existe des copies » |
| Requête | « les mots tapés dans Google » |
| Impression, clic, CTR, position | see § 3 |

Follow each figure with its concrete meaning, then an action or « rien à faire, c'est normal ».

## 8. Reports and personal data

- `docs/referencement/search-console-<AAAA-MM-JJ>.md`: the report (template `pulse-aidd modele search-console/rapport-search-console.md`).
- `docs/referencement/donnees/<AAAA-MM-JJ>.json`: the snapshot used by `suivre`.
- Queries typed by internet users may contain people's names: in a public repository, suggest adding `docs/referencement/donnees/` to `.gitignore`.
