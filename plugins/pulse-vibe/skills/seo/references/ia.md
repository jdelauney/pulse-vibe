# SEO: AI assistants (`/pulse:seo ia`)

Facts checked on 2026-10-07 on the publishers' pages. State the level of proof of each piece of advice: « Google l'écrit », « une étude l'a mesuré », « c'est du bon sens, non prouvé ».

## 1. What is certain

- **For Google, being visible in AI answers is classic SEO.** "There are no additional requirements to appear in AI Overviews or AI Mode"; no special file or markup is needed (appearance/ai-features, 2025-12-10; guide "Optimizing for generative AI search", 2026-07-10). A page must be indexed and eligible for a snippet.
- **Google-Extended does not control AI Overviews.** It is a robots.txt token that controls Gemini training and grounding in the Gemini app and Vertex AI, with no effect on Google Search (google-common-crawlers, 2026-07-14). AI Overviews and AI Mode go through Googlebot; opting out goes through Search Console (generative AI features setting) or `nosnippet`, which also removes the classic snippet.
- **ChatGPT search** depends on `OAI-SearchBot`; `GPTBot` is for training; `ChatGPT-User` comes at a person's request and robots.txt may not apply (developers.openai.com/api/docs/bots).
- **Most AI robots read HTML without running JavaScript** (widespread observation, not declared by the publishers): a page built in the browser stays empty for them. Check IA5 verifies it.
- **Nobody can guarantee a citation by an AI.** What is certain: be findable by Google and Bing, readable without JavaScript, with the essential information written clearly.

## 2. Three robot families

Always name a robot with its family:
- **those that learn** (training): GPTBot, ClaudeBot, Meta-ExternalAgent, CCBot; Google-Extended and Applebot-Extended tokens;
- **those that search** (answer index): OAI-SearchBot, Claude-SearchBot, PerplexityBot, Meta-WebIndexer, Amzn-SearchBot; and the classic engines Googlebot, Bingbot, Applebot;
- **those that come for someone** (on request): ChatGPT-User, Claude-User, Perplexity-User, Meta-ExternalFetcher, Amzn-User. Image: « un coursier envoyé par un client ».

The full list, with publisher, role, what the publisher declares about robots.txt and the source: `pulse-aidd reference seo/robots-ia.json` (single source, also read by the script).

robots.txt rule to know: a robot follows **only** the most specific group that names it (RFC 9309). A `User-agent: GPTBot` group with `Allow: /` makes it forget the `Disallow` lines of group `*` (check IA2). Blocked robots therefore get a `Disallow: /` group.

## 3. The decision: the robot policy

Present the four choices **without recommending one** (AskUserQuestion, one question, four answers), with their consequences. Add to B the mention « (le plus courant pour un site vitrine) ». The user decides.

| Choice | Effect | What the user gains | What they must know |
|---|---|---|---|
| **A. « Visible partout, entraînement accepté »** | open robots.txt | simplicity; no door closed | the pages may be used to train models |
| **B. « Visible dans les réponses IA, sans entraînement »** (« le plus courant pour un site vitrine ») | blocks those that learn; allows those that search and the engines; Amazonbot stays open (it also serves Alexa), unless the user asks otherwise | presence in ChatGPT search, Claude, Perplexity, Copilot, AI Overviews | blocking Google-Extended also removes grounding in the Gemini app; applies to the future, not to what was already collected; only honest robots obey |
| **C. « Hors des réponses IA »** | B, plus AI search robots and those that come on request; for Google: Search Console setting « Exclure », done by the user | content not reused in answers | loss of visits coming from AIs; an on-request robot may still read a page pasted by a user; an AI may still talk about them from other sites |
| **D. « Site privé ou outil interne »** | `noindex` everywhere, closed robots.txt, pages behind sign-in | nothing is indexed | the real protection is sign-in (`/pulse:security`), not robots.txt |

Options, to offer only if the user is interested:
- **Content-Signal** (`Content-Signal: search=yes, ai-input=yes, ai-train=no`): a preference declared in robots.txt (proposed by Cloudflare, 2025-09-24), not a protection.
- **Amazonbot blocked** in B: `amazonbot: bloqué` line of the `pulse-seo` block.
- **`nosnippet`**: removes the page from Google's snippets **and** AI answers. Record this decision (`nosnippet: oui`), otherwise check IA7 reports it.
- **llms.txt**: useful only for a documentation site read by coding assistants; Google does not use it, and a study (Ahrefs, June 2026) found it rarely read. Never present it as a visibility lever.

## 4. Apply

1. Write the decision in `docs/seo.md`: section « Assistants IA » (choice, date, reason given by the user) and line `politique-ia: <A|B|C|D>` of the `pulse-seo` block (read by the script).
2. Write robots.txt:
   - with a pack: its instructions ("Stack pack");
   - without a pack: `pulse-aidd seo robots <A|B|C|D> --sitemap <adresse complète du sitemap> [--fermes /api/] [--signal "search=yes, ai-input=yes, ai-train=no"] [--bloquer-amazonbot]` prints the robots.txt text for this policy; place it where the stack serves robots.txt (official documentation).
   Show it before writing it.
3. Choice C: guide the Search Console setting per `pulse-aidd reference search-console/search-console.md`, § 6. Choice D: put `noindex` on all pages, in addition to sign-in.
4. **Proof**: build, serve, then `pulse-aidd seo <adresse> --ia`: IA1 green (robots.txt compliant), IA4 green (the server responds to allowed robots; a firewall may treat a real robot differently: say so).

## 5. Measure

- Bing Webmaster Tools → AI Performance (citations in Copilot, since February 2026); Search Console → impressions in generative AI features.
- Site statistics: `utm_source=chatgpt.com` (ChatGPT); referrers `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, `claude.ai`.
- Manual test at 1 and 3 months (launch reference `seo/lancer.md`, § 5). The user asks their questions themselves, never a script. Paid tracking tools ask questions in bulk: their figures vary a lot.

## 6. The law (general information, not advice)

- **European Union**: text and data mining is allowed unless reserved "by machine-readable means" (directive 2019/790, art. 4(3)). The Hamburg Higher Regional Court (10 December 2025, 5 U 104/24) ruled that a sentence in terms of use is not enough; robots.txt is machine-readable. The code of practice for general-purpose AI models (11 July 2025) commits its signatories to respect robots.txt.
- **Switzerland**: no equivalent to date; a bill is in preparation. A reservation in robots.txt holds for providers subject to European law.
- To remember: the refusal of training is written in robots.txt, not in the legal notice, and applies to the future.

## 7. Beliefs to correct

| Belief | What to do |
|---|---|
| « Il faut un llms.txt pour être cité » | Take care of the SEO basics; reserve llms.txt for documentation sites |
| « llms.txt dit aux IA ce qu'elles ont le droit de faire » | Express permissions in robots.txt |
| « Bloquer Google-Extended retire d'AI Overviews » | For AI Overviews and AI Mode: Search Console setting or `nosnippet` |
| « Bloquer GPTBot fait disparaître de ChatGPT » | GPTBot = training; presence in ChatGPT search depends on OAI-SearchBot |
| « Autoriser ChatGPT-User fait apparaître dans ChatGPT » | Leave OAI-SearchBot open; ChatGPT-User comes on request |
| « FAQPage ou JSON-LD font citer par les IA » | Add structured data for rich results still active, matching the visible content (Ahrefs, May 2026: no measured rise in citations) |
| « Écrire 30 % de titres en questions » | Write clear headings; a question when it is the customer's |
| « Des chiffres et des citations = +40 % » | Give accurate, sourced facts because they help the reader (effect measured on a simulated bench in 2024, contradicted in 2025) |
| « Un outil GEO mesure ma visibilité IA » | Read Bing AI Performance and Search Console |
| « Une phrase dans les mentions légales refuse l'entraînement » | Write it in robots.txt (machine-readable) |
| « robots.txt protège mes contenus » | Protect private content with sign-in; robots.txt is a public request |
| « IndexNow fait apparaître dans ChatGPT » | IndexNow speeds up Bing and its partners; no documented link with ChatGPT |

## 8. Delays

robots.txt is reread within about 24 hours (OpenAI, Meta) and up to 30 days (Amazon); Google's setting is processed in a few days. An agent announcing itself as GPTBot does not necessarily come from OpenAI: check it against the IP address list the publisher provides.
