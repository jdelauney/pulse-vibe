### 13. Playwright in French

The test browser announces English by default, and the proxy would send it to `/en`. In `playwright.config.ts`, block `use`:

<!-- ajout: playwright.config.ts après: trace: "on-first-retry", -->
```ts
    // Recette langues : navigateur de test en français (sinon next-intl redirige vers /en).
    locale: "fr-FR",
```

