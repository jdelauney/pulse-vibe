### 7. Rename a public address

Decide the change with the user. In `next.config.ts`, add `async redirects() { return [{ source: "/ancienne", destination: "/nouvelle", permanent: true }]; }` (308 redirect), then update the sitemap and `docs/seo.md`.

