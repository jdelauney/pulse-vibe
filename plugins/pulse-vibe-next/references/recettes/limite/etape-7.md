### 7. Protéger les actions du compte

Placer la limite **dans l'action** : la limite intégrée de better-auth ne s'applique pas aux appels `auth.api` des actions. Dans chaque action concernée de `src/features/compte/actions/`, ajouter l'import, puis les lignes `await exigerLimite…(…)` en tête de l'action, avant toute lecture. Pour l'inscription (`inscrire.action.ts`) :

<!-- ajout: src/features/compte/actions/inscrire.action.ts après: import { MOT_DE_PASSE_COMPROMIS } from "@src/adapters/auth/mot-de-passe-compromis"; -->
```ts
import { exigerLimite, exigerLimiteParAdresse } from "@src/lib/limite";
```

<!-- ajout: src/features/compte/actions/inscrire.action.ts après: .action(async ({ parsedInput }) => { -->
```ts
    await exigerLimite("inscription");
    await exigerLimiteParAdresse("emailParAdresse", parsedInput.email);
```

Pour la connexion (`connecter.action.ts`), deux lignes : par adresse IP, puis par compte essayé. La seconde freine les essais d'un même compte depuis plusieurs machines.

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

Pour le changement de mot de passe (`changer-mot-de-passe.action.ts`), la limite compte par personne : la session donne l'identifiant.

<!-- ajout: src/features/compte/actions/changer-mot-de-passe.action.ts après: import { MOT_DE_PASSE_COMPROMIS } from "@src/adapters/auth/mot-de-passe-compromis"; -->
```ts
import { exigerLimite } from "@src/lib/limite";
```

<!-- remplacer-ligne: src/features/compte/actions/changer-mot-de-passe.action.ts début: .action(async ({ parsedInput }) => { -->
```ts
  .action(async ({ parsedInput, ctx }) => {
    await exigerLimite("changementMotDePasse", ctx.utilisateur.id);
```

Avec la recette `email`, en tête de chaque action (importer de `@src/lib/limite` les fonctions appelées, `exigerLimite` ou `exigerLimiteParAdresse`) :

| Action | Lignes |
|---|---|
| `demanderNouveauMotDePasse` | `await exigerLimite("motDePasseOublie");` puis `await exigerLimiteParAdresse("emailParAdresse", parsedInput.email);` |
| `choisirNouveauMotDePasse` | `await exigerLimite("nouveauMotDePasse");` |
| `changerAdresseEmail` | `await exigerLimite("changementAdresse", ctx.utilisateur.id);` |
| `demanderSuppressionCompte` | `await exigerLimite("suppressionCompte", ctx.utilisateur.id);` |

Avec la recette `double-authentification`, de même :

| Action | Lignes |
|---|---|
| `verifierCode` | `await exigerLimite("codeDeConnexion");` puis `await exigerLimite("codeParCompte", await compteEnAttenteDeCode());` (importer `compteEnAttenteDeCode` de `@src/adapters/auth/auth.adapter` ; sans connexion en attente, la limite compte par adresse IP) |
| `renvoyerCode` | `await exigerLimite("renvoiDuCode");` |
| `activerDoubleAuthentification`, `desactiverDoubleAuthentification` | `await exigerLimite("reglageDoubleAuthentification", ctx.utilisateur.id);` |

Avec la recette `paiement` : `await exigerLimite("paiement", ctx.utilisateur.id);` en tête de `payerAction`.

Une action dont la limite lit `ctx` le déclare dans ses paramètres : `.action(async ({ parsedInput, ctx }) => {`.

Le message de refus arrive dans `result.serverError` : les containers le transmettent déjà aux formulaires, qui l'affichent.
