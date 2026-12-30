### 2. Sending, from the recipe `envoi-email`

Nothing to write: check that `src/core/email/email.port.ts` and `src/adapters/email/email.adapter.ts` exist and that `npm test` passes. better-auth gets an `EnvoyeurEmail` (the port): in the app, `getEnvoyeurEmail()` (the adapter), passed by `getAuth()`; in the tests, a double that keeps the messages.
