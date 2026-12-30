# Pulse Next.js pack – to go live

**Vercel** (host), **GitHub** (repository) and **Neon** (database):

- Vercel runs the tests, then the migrations (`scripts/migrer.mjs`), then the build, in Production and in preview alike. A failure stops the rest (a failing test: before any migration): the live version stays the previous one, even for a push to `main` made outside `/pulse:deploy`, and the preview is not created.
- **Migrations**: the previous version's code still serves during the build: remove or rename a column or table, or change its type, in two go-lives (first the code that no longer uses it or accepts both forms, then the migration).
- IndexNow, only if `public/<clé>.txt` exists: send after the go-live proofs (`pulse-aidd sonder`, `pulse-aidd seo`), per "IndexNow" of the pack's Search Console instructions (`pulse-aidd pile reference contexte/search-console.md`).
