### 7. Protect the account actions

Place the limit **in the action** (or the Route Handler), never in a container or a section: better-auth's built-in limit does not apply to the actions' `auth.api` calls. In each action concerned of `src/features/compte/actions/`, add the import, then the `await exigerLimite…(…)` lines at the top of the action, before any read and outside any `try … catch` (they stop the action with `returnServerError`). For sign-up (`inscrire.action.ts`):

<!-- ajout: src/features/compte/actions/inscrire.action.ts après: import { MOT_DE_PASSE_COMPROMIS } from "@src/adapters/auth/mot-de-passe-compromis"; -->
```ts
import { exigerLimite, exigerLimiteParAdresse } from "@src/lib/limite";
```

<!-- ajout: src/features/compte/actions/inscrire.action.ts après: .action(async ({ parsedInput }) => { -->
```ts
    await exigerLimite("inscription");
    await exigerLimiteParAdresse("emailParAdresse", parsedInput.email);
```

For sign-in (`connecter.action.ts`), two lines: by IP address, then by account tried. The second slows attempts on one account from several machines.

<!-- remplacer-ligne: src/features/compte/actions/connecter.action.ts début: import { logger } from "@src/lib/logger"; -->
```ts
import { exigerLimite, exigerLimiteParAdresse } from "@src/lib/limite";
import { logger } from "@src/lib/logger";
```

<!-- ajout: src/features/compte/actions/connecter.action.ts après: .action(async ({ parsedInput, ctx }) => { -->
```ts
    await exigerLimite("connexion");
    await exigerLimiteParAdresse("connexionCompte", parsedInput.email);
```

For the password change (`changer-mot-de-passe.action.ts`), the limit counts per person: the session gives the identifier.

<!-- ajout: src/features/compte/actions/changer-mot-de-passe.action.ts après: import { MOT_DE_PASSE_COMPROMIS } from "@src/adapters/auth/mot-de-passe-compromis"; -->
```ts
import { exigerLimite } from "@src/lib/limite";
```

<!-- remplacer-ligne: src/features/compte/actions/changer-mot-de-passe.action.ts début: .action(async ({ parsedInput }) => { -->
```ts
  .action(async ({ parsedInput, ctx }) => {
    await exigerLimite("changementMotDePasse", ctx.utilisateur.id);
```

With the `email` recipe, at the top of each action (import from `@src/lib/limite` the functions called, `exigerLimite` or `exigerLimiteParAdresse`):

| Action | Lines |
|---|---|
| `demanderNouveauMotDePasse` | `await exigerLimite("motDePasseOublie");` then `await exigerLimiteParAdresse("emailParAdresse", parsedInput.email);` |
| `choisirNouveauMotDePasse` | `await exigerLimite("nouveauMotDePasse");` |
| `changerAdresseEmail` | `await exigerLimite("changementAdresse", ctx.utilisateur.id);` |
| `demanderSuppressionCompte` | `await exigerLimite("suppressionCompte", ctx.utilisateur.id);` |

With the `double-authentification` recipe, likewise:

| Action | Lines |
|---|---|
| `verifierCode` | `await exigerLimite("codeDeConnexion");` then `await exigerLimite("codeParCompte", await compteEnAttenteDeCode());` (import `compteEnAttenteDeCode` from `@src/adapters/auth/auth.adapter`; without a pending sign-in, the limit counts by IP address) |
| `renvoyerCode` | `await exigerLimite("renvoiDuCode");` |
| `activerDoubleAuthentification`, `desactiverDoubleAuthentification` | `await exigerLimite("reglageDoubleAuthentification", ctx.utilisateur.id);` |

With the `paiement` recipe: `await exigerLimite("paiement", ctx.utilisateur.id);` at the top of `payerAction`.

An action whose limit reads `ctx` declares it in its parameters: `.action(async ({ parsedInput, ctx }) => {`.

The refusal message arrives in `result.serverError`: the containers already pass it to the forms, which display it.
