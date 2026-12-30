# Choose the tech stack (`/pulse:tech`)

Start from the needs, not the tools. Explain facts, trade-offs and a justified recommendation in plain French; the user accepts or rejects each proposal.

## Principles

- **The simplest solution that meets the need**: add a part only when the need requires it.
- **Need first, technology second**, whatever its popularity and even if Claude knows another better.
- **Few dependencies**: add a library only if it saves a lot of code, with a pinned version.

## Questions to ask

Ask only the questions step 1 left unanswered, in rounds (common rule 5): needs now, tools in step 3. Quantify vague answers: « beaucoup d'utilisateurs » → « une dizaine ? une centaine ? ».

1. **Users and volume**: how many people will use the tool (one, a team, the public)? How much data, how often?
2. **Data sharing**: does the data stay on a single device, or must it be shared between people or devices?
3. **Accounts and roles**: is sign-in needed? Are there different roles (customer, manager, administrator)?
4. **Personal or sensitive data**: which? Where must it be hosted to comply with the data protection law that applies to the project?
5. **External services**: email, payment, map, artificial intelligence, calendar, files… Which are essential to the MVP? 1 to 2 at most; the others wait for a later version.
6. **Platforms**: computer, phone, both? Browser or installed application?
7. **SEO**: must search engines find the tool?
8. **Offline**: must it work without an internet connection?
9. **Budget**: read it in the brief or PRD if given; otherwise, each option shows its monthly cost (today and in 6 months), and the user decides by choosing.
10. **Experience**: does the user or their team already know a technology? Are they supported by a developer?
11. **Constraints and exclusions**: a technology imposed by the client, the employer or an existing tool? A technology the user refuses?

After the last round, flag contradictions and ask the user to decide: « paiement en ligne » with « aucun compte », or « données de santé » with « hébergement sans garantie de localisation ».

## Build 2 to 3 options

- **Genuinely different** (for example: no server or account, a managed data service, a server of one's own), not variants of the same approach. At least one is **the simplest possible** that covers the MVP.
- For each: in one sentence, what it is; language, optional framework, storage, sign-in, server code, hosting and services; estimated monthly **cost** at 6 months (state uncertainty); data region when relevant; the **strengths** for this project; **1 to 3 honest risks** (free tier limit, complexity, lock-in, data location).
- **Hosting**: compare web application platforms (go-live from Git, often a free tier) and general-purpose fixed-price hosts, many of them European, according to what the stack requires: shared hosting, Node.js or private server. Look for offers at the time of the choice.
- **Evaluate** each option:

| Criterion | Question |
|---|---|
| Simplicity | How many parts must one understand to know what runs? Is there a build step? |
| Learning curve | Can the user read and change the code after a few hours? |
| Real cost at 6 months | With the expected volume, what do hosting, database and services cost? What happens beyond the free tier? |
| Built-in security | Is data access control verified server-side or in the database? Is authentication provided and proven, or to be written? |
| Maturity and documentation | Is the technology maintained, widely used, clearly documented (in French if possible)? |
| Data location | Can the hosting region be chosen? Is the data processing agreement available? |
| Vendor lock-in | Can the data be exported and the provider changed without rewriting everything? |
| Go-live and local testing | Is it easy to test on one's own computer? Is go-live automatic from the repository? |

## Verify the options

Before recommending anything, run one `general-purpose` agent per option **in parallel**, with `model: "sonnet"` (several Agent calls in one message); without agents, check each option yourself. Each checks the current official documentation and pricing page (context7 if available, otherwise WebFetch or web search): existence and exact name, maintained version, compatibility between parts, required features, free tier and limits, published price, hosting region, official setup, recent pitfalls. It returns a ✅ / ⚠️ / ❌ verdict and three sourced bullets, saying what could not be verified.

Add verdicts to the cards. If all options fail (❌), explain the common blocker and return to step 2 or 3.

## Present an option

In everyday words; technology names and the table on request.

```
Option A : <ce que c'est, en quelques mots>
Ce que vous obtenez : …
Coût à 6 mois       : …
Convient si         : …
Moins adapté si     : …
Risque principal    : …
Changer plus tard   : facile | coûteux, parce que …
```

| Option | Pile | Hébergement | Coût / mois | Points forts | Risques | Changer plus tard | Verdict |
|---|---|---|---|---|---|---|---|
| **A** | | | | | | facile / coûteux | ✅ / ⚠️ / ❌ |

**Candor over agreement**: if the technology the user asks for is oversized, costly or risky for their data, say so tactfully with verified facts, show the cost (parts to understand, time, lock-in), ask whether they have a reason you do not know, then respect their decision. Point out what is unknown, and what will cost more later (migration, scaling up).

## Cross-cutting rules, whatever the technology

- **A public key** (meant by the service to be visible client-side) may be in client code; the data is then protected by access control server-side or in the database.
- **Access control**: always verified server-side or by database-level rules; hiding a button is display only. Sentence to remember: **« Si ce n'est pas interdit côté serveur, c'est autorisé. »**
- **Payments in test mode** first: test cards, fictitious transactions only; switching to live mode is the user's decision, at go-live.
- **Paid services** (email, AI, SMS): set a spending limit if the service allows it, prevent looped triggering.
- **Search engine visibility matters**: the server delivers public pages as complete HTML (server rendering or static pages); a page built only in the browser stays empty for most robots (AI assistants, sharing robots). A selection criterion, to verify in each option's documentation.
- **Personal data**: collect as little as possible; note where it is hosted, for the privacy notice (`pulse-aidd modele confidentialite.md`). Prefer a cookie-free, privacy-friendly visit statistics tool.

## Choose the test tool

Technical choice (common rule "The user decides"): the test tool recommended by the retained stack's official documentation, pinned version, verified at step 4 with the rest; otherwise the language's built-in test runner if it has one (`unittest` for Python; `node --test` for JavaScript with Node.js, and for TypeScript with Node.js 22.19 or later when the code sticks to erasable syntax, imports its files with the `.ts` extension and uses no path aliases, otherwise the test tool recommended for the stack); failing that, if there is code to test, the most widespread test tool for that language, pinned version. An end-to-end tool only if `docs/prd.md` shows a critical journey that justifies it, otherwise « aucun ».
