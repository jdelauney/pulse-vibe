### 5. The actions

`connecter` (`email` recipe version) sends the code when better-auth asks for it, then leads to the code page. The `two_factor` cookie has just been set in the response: `enTetesDeSession()` reads it through `cookies()`. If the `limite` recipe is applied, keep its line `await exigerLimite("connexion");` at the top and add those of the new actions (step 7 of `limite`).

<!-- fichier: src/features/compte/actions/connecter.action.ts -->
```ts
// src/features/compte/actions/connecter.action.ts
"use server";

import { enTetesDeSession, getAuth } from "@src/adapters/auth/auth.adapter";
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
    let codeDemande = false;
    try {
      const resultat = await getAuth().api.signInEmail({
        body: {
          email: parsedInput.email,
          password: parsedInput.motDePasse,
          callbackURL: "/adresse-verifiee",
        },
        headers: await headers(),
      });
      // Double authentification active : pas encore de session, un code part par e-mail.
      if ("twoFactorRedirect" in resultat && resultat.twoFactorRedirect) {
        codeDemande = true;
        await getAuth().api.sendTwoFactorOTP({
          headers: await enTetesDeSession(),
        });
      }
    } catch (erreur) {
      if (erreur instanceof APIError && erreur.status === "UNAUTHORIZED") {
        // Sans l'adresse ni le mot de passe : le motif et l'identifiant de la requête.
        logger.warn(
          { motif: "identifiants-incorrects", requete: ctx.requete },
          "Connexion refusée",
        );
        returnServerError("Adresse e-mail ou mot de passe incorrect.");
      }
      if (
        erreur instanceof APIError &&
        erreur.body?.code === "EMAIL_NOT_VERIFIED"
      ) {
        logger.warn(
          { motif: "adresse-non-confirmee", requete: ctx.requete },
          "Connexion refusée",
        );
        returnServerError(
          "Adresse pas encore confirmée : un nouvel e-mail vient de partir.",
        );
      }
      throw erreur;
    }
    redirect(codeDemande ? "/connexion/code" : "/compte");
  });
```

The entered code: the session opens if it is right. A wrong code is logged like a refused sign-in.

<!-- fichier: src/features/compte/actions/verifier-code.action.ts -->
```ts
// src/features/compte/actions/verifier-code.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { logger } from "@src/lib/logger";
import { actionPublique } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { returnServerError } from "next-safe-action";
import { schemaCodeConnexion } from "../schemas/compte.schema";

// Erreurs attendues de better-auth → message affiché sous le formulaire.
const MESSAGES: Record<string, string> = {
  INVALID_CODE: "Code incorrect. Vérifiez les 6 chiffres reçus par e-mail.",
  OTP_HAS_EXPIRED: "Ce code a expiré. Demandez un nouveau code.",
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
    "Trop d'essais. Demandez un nouveau code.",
  INVALID_TWO_FACTOR_COOKIE:
    "Le temps de connexion est dépassé. Reprenez depuis la page de connexion.",
};

export const verifierCode = actionPublique
  .metadata({ nom: "verifierCode" })
  .inputSchema(schemaCodeConnexion)
  .action(async ({ parsedInput, ctx }) => {
    try {
      await getAuth().api.verifyTwoFactorOTP({
        body: { code: parsedInput.code },
        headers: await headers(),
      });
    } catch (erreur) {
      const raison = erreur instanceof APIError ? erreur.body?.code : undefined;
      const message = raison ? MESSAGES[raison] : undefined;
      if (message) {
        logger.warn(
          { motif: "code-refuse", raison, requete: ctx.requete },
          "Connexion refusée",
        );
        returnServerError(message);
      }
      throw erreur;
    }
    redirect("/compte");
  });
```

<!-- fichier: src/features/compte/actions/renvoyer-code.action.ts -->
```ts
// src/features/compte/actions/renvoyer-code.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { actionPublique } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { returnServerError } from "next-safe-action";

export const renvoyerCode = actionPublique
  .metadata({ nom: "renvoyerCode" })
  .action(async () => {
    try {
      await getAuth().api.sendTwoFactorOTP({ headers: await headers() });
    } catch (erreur) {
      if (
        erreur instanceof APIError &&
        erreur.body?.code === "INVALID_TWO_FACTOR_COOKIE"
      ) {
        returnServerError(
          "Le temps de connexion est dépassé. Reprenez depuis la page de connexion.",
        );
      }
      throw erreur;
    }
    return { message: "Un nouveau code vient de partir." };
  });
```

Activate and deactivate, from « Mon compte »: both ask for the password.

<!-- fichier: src/features/compte/actions/activer-double-authentification.action.ts -->
```ts
// src/features/compte/actions/activer-double-authentification.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { actionConnectee } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { returnServerError } from "next-safe-action";
import { schemaReglageDoubleAuthentification } from "../schemas/compte.schema";

export const activerDoubleAuthentification = actionConnectee
  .metadata({ nom: "activerDoubleAuthentification" })
  .inputSchema(schemaReglageDoubleAuthentification)
  .action(async ({ parsedInput }) => {
    try {
      // method « otp » : le code arrive par e-mail, sans application à installer.
      await getAuth().api.enableTwoFactor({
        body: { password: parsedInput.motDePasse, method: "otp" },
        headers: await headers(),
      });
    } catch (erreur) {
      if (
        erreur instanceof APIError &&
        erreur.body?.code === "INVALID_PASSWORD"
      ) {
        returnServerError("Mot de passe incorrect.");
      }
      throw erreur;
    }
    return {
      message:
        "Double authentification activée : un code vous sera demandé à chaque connexion.",
    };
  });
```

<!-- fichier: src/features/compte/actions/desactiver-double-authentification.action.ts -->
```ts
// src/features/compte/actions/desactiver-double-authentification.action.ts
"use server";

import { getAuth } from "@src/adapters/auth/auth.adapter";
import { actionConnectee } from "@src/lib/safe-action";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { returnServerError } from "next-safe-action";
import { schemaReglageDoubleAuthentification } from "../schemas/compte.schema";

export const desactiverDoubleAuthentification = actionConnectee
  .metadata({ nom: "desactiverDoubleAuthentification" })
  .inputSchema(schemaReglageDoubleAuthentification)
  .action(async ({ parsedInput }) => {
    try {
      await getAuth().api.disableTwoFactor({
        body: { password: parsedInput.motDePasse },
        headers: await headers(),
      });
    } catch (erreur) {
      if (
        erreur instanceof APIError &&
        erreur.body?.code === "INVALID_PASSWORD"
      ) {
        returnServerError("Mot de passe incorrect.");
      }
      throw erreur;
    }
    return { message: "Double authentification désactivée." };
  });
```

Activating or deactivating replaces the current session (better-auth): « Mon compte » re-renders with the new state, read by `enTetesDeSession()`.
