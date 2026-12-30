### 1. The validated variables

In `src/config/env.ts`, add inside `server: { … }`:

<!-- ajout: src/config/env.ts après: server: { -->
```ts
    BETTER_AUTH_SECRET: z.string().min(32),
    // Rotation douce (better-auth 1.5 et plus), lue directement par better-auth : « 2:nouvelle,1:ancienne ».
    // La première version doit faire 32 caractères au moins. BETTER_AUTH_SECRET reste pour relire l'existant.
    BETTER_AUTH_SECRETS: z
      .string()
      .regex(/^\d+:[^,]{32,}(,\d+:[^,]+)*$/)
      .optional(),
    BETTER_AUTH_URL: z.url(),
```

For the tests that check validation, add test values to `VARIABLES_VALIDES` in `tests/helpers/env-de-test.ts` (skeleton helper):

<!-- ajout: tests/helpers/env-de-test.ts après: export const VARIABLES_VALIDES: Record<string, string> = { -->
```ts
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
```

