### 7. Renommer une adresse publique

Décider du changement avec la personne. Dans `next.config.ts`, ajouter `async redirects() { return [{ source: "/ancienne", destination: "/nouvelle", permanent: true }]; }` (redirection 308), puis mettre à jour le sitemap et `docs/seo.md`.

