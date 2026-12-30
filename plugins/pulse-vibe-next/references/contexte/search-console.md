# Pulse Next.js pack – for Search Console

**Next.js 16** on **Vercel**: where the steps of `/pulse:search-console` are done in this stack.

## Verification tag (URL prefix, or fallback when DNS is blocked)

In the `metadata` object of the root layout `app/layout.tsx`, add the `verification` field (Next.js 16.4 docs, `generateMetadata` → `verification`):

```tsx
export const metadata: Metadata = {
  // … champs existants (title, description, metadataBase…)
  verification: {
    google: "<contenu copié depuis Search Console>",
    other: { "msvalidate.01": "<contenu copié depuis Bing, seulement si Bing est vérifié par balise>" },
  },
};
```

- Next.js produces `<meta name="google-site-verification" content="…">` (and `<meta name="msvalidate.01" content="…">`) in the `<head>` of every page.
- Commit this code and keep it in place, with a one-line comment above (« vérification Search Console : à garder »).

## Own domain: DNS record

- **DNS at Vercel** (the domain uses Vercel's name servers): the user adds the TXT record in the Vercel dashboard (Domains → the domain → DNS Records → Add, type TXT, value copied from Search Console; the domain root's name as the screen suggests it). With their agreement, the `vercel dns add` command does the same (vercel.com/docs/cli/dns); for the domain root, prefer the dashboard, which is safer.
- **DNS at the registrar**: add the TXT record there, per its documentation.

## A single indexed address

- Vercel **previews** (branches, pull requests) and old production deployments receive the `X-Robots-Tag: noindex` header: nothing to do. A preview branch linked to a custom domain does not receive it: keep it on a private subdomain, or add `noindex` to its pages.
- With an own domain, the `<projet>.vercel.app` address keeps serving the site: redirect it to the domain. Vercel dashboard: Settings → Domains → the `vercel.app` address → Edit → « Redirect to » the domain (permanent redirect). If the option is missing, use a permanent redirect by host in `next.config.ts` (`redirects`, with `has: [{ type: "host", value: "<projet>.vercel.app" }]`).
- The sitemap (`app/sitemap.ts`) and `robots.ts` take the site address from the same source as `metadataBase`: always the final domain (neither a preview address nor the documentation's example). Check: `pulse-aidd sonder <domaine>/sitemap.xml --texte "<domaine>"`.

## IndexNow (optional, for Bing and partner engines)

- Public key (8 to 128 characters `a-z A-Z 0-9 -`) served by `public/<clé>.txt` (the file contains only the key); commit it.
- **After** the go-live is proven (`pulse-aidd sonder`), at the end of `/pulse:deploy`, send the list of changed addresses: `POST https://api.indexnow.org/indexnow` (JSON: `host`, `key`, `urlList`). The Vercel build runs before the go-live: a send during the build (`postbuild`) would announce pages not yet served.
- Responses: 200 or 202 → received; 422 → wrong host or key, to fix; 429 → too many sends, wait.
- Google does not use IndexNow: the sitemap is enough for it.

## Fixes from a report

Titles, descriptions, internal links and redirects follow the stack sheet and the pack's `seo` recipe; a page whose address changes gets a permanent redirect in `next.config.ts` (`redirects`, `permanent: true`).
