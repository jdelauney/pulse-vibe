### 8. The actions

One action per file. better-auth holds the account rules (passwords, sessions): nothing to place in `src/core/`, so no `Result` and no `erreur-messages.ts`. Each action translates better-auth's expected error into a message itself, with `returnServerError("…")`. The compromised password message serves three actions (sign-up, change, and new password with the `email` recipe): it lives in the feature's constants.

<!-- fichier: src/features/compte/constants/messages.ts -->
```ts
// src/features/compte/constants/messages.ts
export const MESSAGE_MOT_DE_PASSE_COMPROMIS =
  "Ce mot de passe circule sur Internet après une fuite de données. Choisissez-en un autre.";
```

<!-- fichier: src/features/compte/actions/inscrire.action.ts -->
```ts
// src/features/compte/actions/inscrire.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { MOT_DE_PASSE_COMPROMIS } from "@src/adapters/auth/mot-de-passe-compromis";
import { actionPublique } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { returnServerError } from "next-safe-action";
import { MESSAGE_MOT_DE_PASSE_COMPROMIS } from "../constants/messages";
import { schemaInscription } from "../schemas/compte.schema";

export const inscrire = actionPublique
  .metadata({ nom: "inscrire" })
  .inputSchema(schemaInscription)
  .action(async ({ parsedInput }) => {
    try {
      await getAuth().api.signUpEmail({
        body: {
          name: parsedInput.nom,
          email: parsedInput.email,
          password: parsedInput.motDePasse,
        },
        headers: await headers(),
      });
    } catch (erreur) {
      if (
        erreur instanceof APIError &&
        erreur.body?.code === MOT_DE_PASSE_COMPROMIS
      ) {
        returnServerError(MESSAGE_MOT_DE_PASSE_COMPROMIS);
      }
      if (
        erreur instanceof APIError &&
        erreur.body?.code?.startsWith("USER_ALREADY_EXISTS")
      ) {
        returnServerError(
          "Un compte existe déjà avec cette adresse. Connectez-vous.",
        );
      }
      throw erreur;
    }
    redirect("/compte");
  });
```

A refused sign-in is logged with its reason and the request id (the same as in the host's logs): neither the address nor the password.

<!-- fichier: src/features/compte/actions/connecter.action.ts -->
```ts
// src/features/compte/actions/connecter.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { logger } from "@src/lib/logger";
import { actionPublique } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { returnServerError } from "next-safe-action";
import { schemaConnexion } from "../schemas/compte.schema";

export const connecter = actionPublique
  .metadata({ nom: "connecter" })
  .inputSchema(schemaConnexion)
  .action(async ({ parsedInput, ctx }) => {
    try {
      await getAuth().api.signInEmail({
        body: { email: parsedInput.email, password: parsedInput.motDePasse },
        headers: await headers(),
      });
    } catch (erreur) {
      if (erreur instanceof APIError && erreur.status === "UNAUTHORIZED") {
        // Sans l'adresse ni le mot de passe : le motif et l'identifiant de la requête.
        logger.warn(
          { motif: "identifiants-incorrects", requete: ctx.requete },
          "Connexion refusée",
        );
        returnServerError("Adresse e-mail ou mot de passe incorrect.");
      }
      throw erreur;
    }
    redirect("/compte");
  });
```

<!-- fichier: src/features/compte/actions/changer-mot-de-passe.action.ts -->
```ts
// src/features/compte/actions/changer-mot-de-passe.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { MOT_DE_PASSE_COMPROMIS } from "@src/adapters/auth/mot-de-passe-compromis";
import { actionConnectee } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { returnServerError } from "next-safe-action";
import { MESSAGE_MOT_DE_PASSE_COMPROMIS } from "../constants/messages";
import { schemaChangementMotDePasse } from "../schemas/compte.schema";

export const changerMotDePasse = actionConnectee
  .metadata({ nom: "changerMotDePasse" })
  .inputSchema(schemaChangementMotDePasse)
  .action(async ({ parsedInput }) => {
    try {
      await getAuth().api.changePassword({
        body: {
          currentPassword: parsedInput.motDePasseActuel,
          newPassword: parsedInput.nouveauMotDePasse,
          revokeOtherSessions: true,
        },
        headers: await headers(),
      });
    } catch (erreur) {
      if (
        erreur instanceof APIError &&
        erreur.body?.code === "INVALID_PASSWORD"
      ) {
        returnServerError("Mot de passe actuel incorrect.");
      }
      if (
        erreur instanceof APIError &&
        erreur.body?.code === MOT_DE_PASSE_COMPROMIS
      ) {
        returnServerError(MESSAGE_MOT_DE_PASSE_COMPROMIS);
      }
      throw erreur;
    }
    return { message: "Mot de passe modifié." };
  });
```

<!-- fichier: src/features/compte/actions/deconnecter.action.ts -->
```ts
// src/features/compte/actions/deconnecter.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { actionConnectee } from "@src/lib/safe-action";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const deconnecter = actionConnectee
  .metadata({ nom: "deconnecter" })
  .action(async () => {
    await getAuth().api.signOut({ headers: await headers() });
    redirect("/connexion");
  });
```

Codes checked with better-auth 1.7.25: address already taken → `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL` (422); wrong password at sign-in → `UNAUTHORIZED` / `INVALID_EMAIL_OR_PASSWORD`; wrong current password → `INVALID_PASSWORD` (400); compromised password → `PASSWORD_COMPROMISED` (400, thrown by `refuserMotDePasseCompromis`). `revokeOtherSessions: true` signs out the other devices and replaces the current session with a new one.
