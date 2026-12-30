### 3. better-auth on the server

**Compromised passwords.** A password already found in a data leak is refused at sign-up, on change and when choosing a new password. The adapter sends Have I Been Pwned only the first 5 characters of the password's SHA-1 hash (k-anonymity), then compares the rest itself. A test passes a test double of the port, without network call.

<!-- fichier: src/core/compte/mot-de-passe-compromis.port.ts -->
```ts
// src/core/compte/mot-de-passe-compromis.port.ts
/** Dit si un mot de passe a déjà paru dans une fuite de données. L'adapter `hibp` l'implémente ; un test passe une doublure. */
export interface DetecteurMotsDePasseCompromis {
  /** Lève une erreur si le service ne répond pas. */
  estCompromis(motDePasse: string): Promise<boolean>;
}
```

<!-- fichier: src/adapters/hibp/hibp.adapter.ts -->
```ts
// src/adapters/hibp/hibp.adapter.ts
import "server-only";
import { createHash } from "node:crypto";
import type { DetecteurMotsDePasseCompromis } from "@src/core/compte/mot-de-passe-compromis.port";
import { ErreurService } from "@src/lib/errors/erreur-service";

const ADRESSE = "https://api.pwnedpasswords.com/range/";

/**
 * Have I Been Pwned (k-anonymat) : seuls les 5 premiers caractères de l'empreinte SHA-1 partent,
 * la suite se compare ici. Lève ErreurService("hibp", …) si le service ne répond pas à temps.
 */
export class HibpMotDePasseAdapter implements DetecteurMotsDePasseCompromis {
  constructor(
    private readonly recuperer: typeof fetch = fetch,
    private readonly delaiMs = 3_000,
  ) {}

  async estCompromis(motDePasse: string): Promise<boolean> {
    const empreinte = createHash("sha1")
      .update(motDePasse)
      .digest("hex")
      .toUpperCase();
    const suite = empreinte.slice(5);
    let texte: string;
    try {
      const reponse = await this.recuperer(
        `${ADRESSE}${empreinte.slice(0, 5)}`,
        {
          // Add-Padding : la réponse a toujours à peu près la même taille, quel que soit le préfixe.
          headers: { "Add-Padding": "true" },
          signal: AbortSignal.timeout(this.delaiMs),
        },
      );
      if (!reponse.ok) {
        throw new Error(`statut ${reponse.status}`);
      }
      texte = await reponse.text();
    } catch (erreur) {
      throw new ErreurService("hibp", "Have I Been Pwned ne répond pas", {
        cause: { nom: erreur instanceof Error ? erreur.name : undefined },
      });
    }
    // Une ligne par empreinte : « SUITE:nombre ». Les lignes de remplissage ont le nombre 0.
    return texte.split("\n").some((ligne) => {
      const [debut, nombre] = ligne.trim().split(":");
      return debut === suite && Number(nombre) > 0;
    });
  }
}
```

The rule plugs into better-auth's `hooks.before`, which also applies to the actions' `auth.api` calls. If the service does not answer within 3 seconds, the password is accepted and the incident logged, without the password.

<!-- fichier: src/adapters/auth/mot-de-passe-compromis.ts -->
```ts
// src/adapters/auth/mot-de-passe-compromis.ts
import "server-only";
import type { DetecteurMotsDePasseCompromis } from "@src/core/compte/mot-de-passe-compromis.port";
import { logger } from "@src/lib/logger";
import { APIError } from "better-auth/api";

/** Code de l'erreur levée pour un mot de passe compromis, traduit en message par les actions. */
export const MOT_DE_PASSE_COMPROMIS = "PASSWORD_COMPROMISED";

// Chemin de better-auth → champ qui porte le nouveau mot de passe.
const CHAMP_DU_NOUVEAU_MOT_DE_PASSE: Record<string, string> = {
  "/sign-up/email": "password",
  "/change-password": "newPassword",
  "/reset-password": "newPassword",
};

/** Refuse un nouveau mot de passe déjà paru dans une fuite ; service muet : accepté, et journalisé. */
export async function refuserMotDePasseCompromis(
  requete: { path?: string; body?: unknown },
  detecteur: DetecteurMotsDePasseCompromis,
): Promise<void> {
  const champ = CHAMP_DU_NOUVEAU_MOT_DE_PASSE[requete.path ?? ""];
  const corps = (requete.body ?? {}) as Record<string, unknown>;
  const motDePasse = champ ? corps[champ] : undefined;
  if (typeof motDePasse !== "string") {
    return;
  }
  let compromis: boolean;
  try {
    compromis = await detecteur.estCompromis(motDePasse);
  } catch (erreur) {
    logger.warn(
      { err: erreur, chemin: requete.path },
      "Mots de passe compromis non vérifiés : service injoignable, mot de passe accepté",
    );
    return;
  }
  if (compromis) {
    throw new APIError("BAD_REQUEST", {
      code: MOT_DE_PASSE_COMPROMIS,
      message: "Mot de passe compromis",
    });
  }
}
```

**better-auth.** better-auth stores its accounts and sessions in the project database: its adapter is the only one to import `src/db/` (exception declared in `biome.json`, override `src/adapters/auth/**`, architecture.md §3). It builds the Drizzle adapter's `schema` object from the four tables.

<!-- fichier: src/adapters/auth/auth.adapter.ts -->
```ts
// src/adapters/auth/auth.adapter.ts
import "server-only";
import { HibpMotDePasseAdapter } from "@src/adapters/hibp/hibp.adapter";
import { env } from "@src/config/env";
import type { DetecteurMotsDePasseCompromis } from "@src/core/compte/mot-de-passe-compromis.port";
import {
  account,
  session,
  user,
  verification,
} from "@src/db/compte/auth.table";
import { type Db, getDb } from "@src/db/db-client";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { cookies, headers } from "next/headers";
import { refuserMotDePasseCompromis } from "./mot-de-passe-compromis";

type OptionsAuth = {
  secret: string;
  baseURL: string;
  /** Application : `HibpMotDePasseAdapter`. Tests : une doublure, sans appel réseau. */
  motsDePasse: DetecteurMotsDePasseCompromis;
};

/**
 * Chemins HTTP de better-auth fermés (réponse 404) : toutes ses écritures. Le site écrit seulement par
 * les actions validées de src/features/compte/actions/, qui appellent getAuth().api.
 * Restent ouverts : /get-session (lecture de la session par auth-client.ts), /ok et /error.
 */
const CHEMINS_FERMES = [
  "/account-info",
  "/change-email",
  "/change-password",
  "/delete-user",
  "/delete-user/callback",
  "/get-access-token",
  "/link-social",
  "/list-accounts",
  "/list-sessions",
  "/refresh-token",
  "/request-password-reset",
  "/reset-password",
  "/revoke-other-sessions",
  "/revoke-session",
  "/revoke-sessions",
  "/send-verification-email",
  "/sign-in/email",
  "/sign-in/social",
  "/sign-out",
  "/sign-up/email",
  "/unlink-account",
  "/update-session",
  "/update-user",
  "/verify-email",
  "/verify-password",
];

/** Crée better-auth sur une base donnée : celle de l'application, ou celle des tests. */
export function creerAuth(db: Db, options: OptionsAuth) {
  return betterAuth({
    secret: options.secret,
    baseURL: options.baseURL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      // Sans e-mail : pas de vérification d'adresse, pas de « mot de passe oublié »
      // (pas de sendVerificationEmail ni de sendResetPassword). La recette `email` les ajoute.
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    hooks: {
      // Inscription, changement, nouveau mot de passe : un mot de passe déjà paru dans une fuite est refusé.
      before: createAuthMiddleware(async (ctx) => {
        await refuserMotDePasseCompromis(ctx, options.motsDePasse);
      }),
    },
    disabledPaths: CHEMINS_FERMES,
    // En dernier : écrit les cookies de session quand une Server Action appelle getAuth().api.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof creerAuth>;
export type Session = Auth["$Infer"]["Session"];

let instance: Auth | undefined;

/** L'instance de l'application, créée une seule fois, à la première demande. */
export function getAuth(): Auth {
  if (!instance) {
    instance = creerAuth(getDb(), {
      secret: env.BETTER_AUTH_SECRET,
      baseURL: env.BETTER_AUTH_URL,
      motsDePasse: new HibpMotDePasseAdapter(),
    });
  }
  return instance;
}

/**
 * En-têtes de la requête, avec les cookies à jour.
 * Après une action qui change la session, Next.js réaffiche la page dans la même réponse :
 * headers() garde l'ancien cookie, cookies() donne le nouveau.
 * La requête est lue avant getAuth() : la page est rendue à la demande, jamais pré-rendue avec une session.
 */
export async function enTetesDeSession(): Promise<Headers> {
  const enTetes = new Headers(await headers());
  enTetes.set("cookie", (await cookies()).toString());
  return enTetes;
}
```

MariaDB database: the adapter speaks MySQL.

<!-- remplacer-ligne: src/adapters/auth/auth.adapter.ts début: provider: "pg", base: mariadb -->
```ts
      provider: "mysql",
```

`disabledPaths` compares the exact path: every better-auth write is named in it (list read in `auth.api` of better-auth 1.7.25). Paths with a parameter (`/callback/:id`, no provider configured) cannot be closed there. If a new better-auth version adds a path, the test « seuls les chemins de lecture restent ouverts » fails: add this path to the test's open paths if a recipe uses it, otherwise close it in `disabledPaths`.

To read the session elsewhere (a Route Handler, for example): `await getAuth().api.getSession({ headers: request.headers })`.
