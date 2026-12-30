### 16. The CSP allows Turnstile

The widget loads a script and displays in a frame from `https://challenges.cloudflare.com`. In the `sources` object of `next.config.ts`, replace:

<!-- remplacer: next.config.ts -->
```ts
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    // Recette formulaire-public, option Turnstile : script du widget.
    "https://challenges.cloudflare.com",
    ...(enDeveloppement ? ["'unsafe-eval'"] : []),
  ],
```

Then add, after `"connect-src"`:

<!-- ajout: next.config.ts après: "connect-src": ["'self'"], -->
```ts
  // Recette formulaire-public, option Turnstile : cadre du widget.
  "frame-src": ["https://challenges.cloudflare.com"],
```

Without these two lines, the widget stays empty and the browser console shows « Refused to load the script ».

