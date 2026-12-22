### 3. Le client d'action « admin »

Dans `src/lib/safe-action.ts`, ajouter les imports :

<!-- ajout: src/lib/safe-action.ts après: import { enTetesDeSession, getAuth } from "@src/adapters/auth/auth.adapter"; -->
```ts
import { env } from "@src/config/env";
import { estAdministrateur } from "@src/core/compte/administration.rules";
```

Puis, à la fin du fichier :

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

La session est relue ici, comme dans `actionConnectee` : une action envoyée hors de l'écran (outil, script) passe par la même vérification.


Le test de sécurité du projet reconnaît ce client d'action (déjà fait dans un projet créé avec pulse-next 0.74.0 ou plus récent) :

<!-- remplacer-ligne: tests/helpers/motifs-securite.mjs début: /^(actionPublique -->
```js
  /^(actionPublique|actionConnectee|actionAdmin|actionFormulairePublic)\b/;
```
