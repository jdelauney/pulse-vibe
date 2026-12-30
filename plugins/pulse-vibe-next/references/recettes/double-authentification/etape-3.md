### 3. The code email

In the `EmailsCompte` class (`src/core/compte/emails-compte.rules.ts`, `email` recipe), add this content. The code appears in the body only: an email subject shows on a phone's locked screen and in previews.

<!-- ajout: src/core/compte/emails-compte.rules.ts après: export class EmailsCompte { -->
```ts
  codeDeConnexion({ nom, code }: { nom: string; code: string }): ContenuEmail {
    return this.composer("Votre code de connexion", [
      `Bonjour ${nom},`,
      `Votre code de connexion : ${code}`,
      "Il reste valable 5 minutes. Saisissez-le sur la page de connexion.",
      "Si vous n'essayez pas de vous connecter, quelqu'un connaît votre mot de passe : changez-le tout de suite.",
    ]);
  }

```
