### 7. Verify

1. Run `npm run check && npm run typecheck && npm test`: everything passes.
2. Sign in, open « Mes factures », click « Partager » on an invoice, create a link and copy it.
3. In a private browsing window, open the link: the invoice shows, without an account.
4. In the browser tools (Network tab), check that the page response carries `X-Robots-Tag: noindex` and `Cache-Control: private, no-store`.
5. Close the link, then reload the private window: « Ce lien n'est plus valable. » shows.
6. Run `npm run test:e2e`: the `e2e/partage.spec.ts` path repeats these checks.
