### 3. The admin action client

In `src/lib/safe-action.ts`, add the imports:

<!-- ajout: src/lib/safe-action.ts après: import { enTetesDeSession, getAuth } from "@src/adapters/auth/auth.adapter"; -->
```ts
import { env } from "@src/config/env";
import { estAdministrateur } from "@src/core/compte/administration.rules";
```

Then, at the end of the file:

<!-- ajout: src/lib/safe-action.ts -->
```ts

export const MESSAGE_RESERVE_ADMINISTRATION =
  "Action réservée à l'administration du site.";

/** Action réservée à l'administration : adresse vérifiée et listée dans ADMIN_EMAILS ; fournit ctx.utilisateur. */
export const actionAdmin = actionPublique.use(async ({ next }) => {
  const enTetes = await enTetesDeSession();
  const session = await getAuth().api.getSession({ headers: enTetes });
  if (!session) {
    returnServerError("Connexion requise");
  }
  if (!estAdministrateur(session.user, env.ADMIN_EMAILS)) {
    returnServerError(MESSAGE_RESERVE_ADMINISTRATION);
  }
  return next({
    ctx: {
      utilisateur: {
        id: session.user.id,
        nom: session.user.name,
        email: session.user.email,
      },
    },
  });
});
```

Like `actionConnectee`, `actionAdmin` rereads the session: an action sent from outside the screen (tool, script) goes through the same check.


Declare this action client in the project's security test (already done in a project created with pulse-next 0.74.0 or later):

<!-- remplacer-ligne: tests/helpers/motifs-securite.mjs début: /^(actionPublique -->
```js
  /^(actionPublique|actionConnectee|actionAdmin|actionFormulairePublic)\b/;
```
