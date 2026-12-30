### 2. better-auth

In `src/adapters/auth/auth.adapter.ts` (`email` recipe version), six edits. The plugin import, after the `nextCookies` one:

<!-- ajout: src/adapters/auth/auth.adapter.ts après: import { nextCookies } from "better-auth/next-js"; -->
```ts
// Renommé : `twoFactor` désigne déjà la table importée de auth.table.ts.
import { twoFactor as doubleAuthentification } from "better-auth/plugins/two-factor";
```

The plugin's table, in the table import (alphabetical order) then in the `schema` object:

<!-- ajout: src/adapters/auth/auth.adapter.ts après: session, -->
```ts
  twoFactor,
```

<!-- remplacer-ligne: src/adapters/auth/auth.adapter.ts début: schema: { user, session, account, verification }, -->
```ts
      schema: { user, session, account, verification, twoFactor },
```

The plugin's HTTP paths, closed like the others: the code goes through the validated actions.

<!-- ajout: src/adapters/auth/auth.adapter.ts après: "/verify-password", -->
```ts
  // Recette double-authentification : les chemins du plugin twoFactor.
  "/two-factor/disable",
  "/two-factor/enable",
  "/two-factor/generate-backup-codes",
  "/two-factor/get-totp-uri",
  "/two-factor/send-otp",
  "/two-factor/verify-backup-code",
  "/two-factor/verify-otp",
  "/two-factor/verify-totp",
```

The plugin, before `nextCookies()` (which stays last): the comment then the `plugins` line.

<!-- remplacer-ligne: src/adapters/auth/auth.adapter.ts début: // En dernier : écrit les cookies de session quand une Server Action appelle getAuth().api. -->
```ts
    // doubleAuthentification (plugin twoFactor) : un code à 6 chiffres envoyé par e-mail à chaque connexion.
    // nextCookies() en dernier : il écrit les cookies de session quand une Server Action appelle getAuth().api.
```

<!-- remplacer-ligne: src/adapters/auth/auth.adapter.ts début: plugins: [nextCookies()], -->
```ts
    plugins: [
      doubleAuthentification({
        // Pas d'application d'authentification : le code arrive par e-mail.
        totpOptions: { disable: true },
        otpOptions: {
          digits: 6,
          // Durée de vie du code, en minutes.
          period: 5,
          // Essais par code ; au-delà, il faut en demander un nouveau.
          allowedAttempts: 5,
          // Le code est gardé haché dans la base, jamais en clair.
          storeOTP: "hashed",
          sendOTP: async ({ user, otp }) => {
            await options.envoyeur.envoyer({
              a: user.email,
              ...emails.codeDeConnexion({ nom: user.name, code: otp }),
            });
          },
        },
        // Temps laissé pour saisir le code après le mot de passe, en secondes.
        twoFactorCookieMaxAge: 10 * 60,
      }),
      nextCookies(),
    ],
```

What these options do (better-auth 1.7.25 code, `dist/plugins/two-factor/`):

- Sign-in of a user with two-factor authentication active: better-auth checks the password, opens no session, sets a `two_factor` cookie (10 minutes) and answers `twoFactorRedirect: true`. The session opens only with the right code (`verifyTwoFactorOTP`).
- `sendOTP` goes through `advanced.backgroundTasks` (after the response, like the other emails); better-auth logs a sending failure.
- `allowedAttempts`: after 5 wrong attempts, the code is refused, even if right (`TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE`); « Renvoyer le code » gives a new one.
- Activation (`method: "otp"`) and deactivation ask for the password; they replace the current session.
- better-auth's account lockout after 10 wrong codes (`accountLockout`) applies only to an authenticator app, not to an emailed code (better-auth 1.7.29 code, `otp/index.mjs`: it reads a `two_factor` row that `method: "otp"` does not create). Each « Renvoyer le code » gives 5 more attempts: without a per-account limit, an attacker who changes IP address tries codes endlessly.

To count attempts per account (`limite` recipe, `codeParCompte` rule), the account awaiting its code is read from the `two_factor` cookie, at the end of the same file:

<!-- ajout: src/adapters/auth/auth.adapter.ts -->
```ts

/**
 * Le compte qui attend son code de connexion (mot de passe donné, cookie two_factor posé), lu dans
 * l'en-tête cookie. Le cookie vaut « identifiant.signature » ; un identifiant inventé ne trouve aucune
 * connexion en attente : undefined, et la limite compte alors par adresse IP.
 */
export async function compteEnAttenteDuCookie(
  auth: Auth,
  cookie: string | null,
): Promise<string | undefined> {
  const contexte = await auth.$context;
  const nom = contexte.createAuthCookie("two_factor").name;
  const brut = (cookie ?? "")
    .split(";")
    .map((morceau) => morceau.trim())
    .find((morceau) => morceau.startsWith(`${nom}=`))
    ?.slice(nom.length + 1);
  if (!brut) return undefined;
  const signe = decodeURIComponent(brut);
  const identifiant = signe.slice(0, Math.max(0, signe.lastIndexOf(".")));
  if (!identifiant) return undefined;
  const attente =
    await contexte.internalAdapter.findVerificationValue(identifiant);
  return attente && new Date(attente.expiresAt).getTime() > Date.now()
    ? attente.value
    : undefined;
}

/** Le compte qui attend son code, pour la requête en cours. */
export async function compteEnAttenteDeCode(): Promise<string | undefined> {
  return compteEnAttenteDuCookie(getAuth(), (await headers()).get("cookie"));
}
```
