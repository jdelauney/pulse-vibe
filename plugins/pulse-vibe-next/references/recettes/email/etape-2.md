### 2. L'envoi, de la recette `envoi-email`

Rien à écrire : vérifier que `src/core/email/email.port.ts` et `src/adapters/email/email.adapter.ts` existent et que `npm test` passe. better-auth recevra un `EnvoyeurEmail` (le port) : `getEnvoyeurEmail()` (l'adapter) dans l'application, passé par `getAuth()` ; une doublure qui garde les messages dans les tests.
