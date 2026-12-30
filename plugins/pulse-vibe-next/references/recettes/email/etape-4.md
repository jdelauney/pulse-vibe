### 4. better-auth

Replace `src/adapters/auth/auth.adapter.ts` with the version below. `creerAuth` receives the e-mail sender in its options (`envoyeur`, an `EnvoyeurEmail`), without knowing Nodemailer; `getAuth()` passes it `getEnvoyeurEmail()` (recipe `envoi-email`). The better-auth configuration keeps the library's form: only the e-mail sender is a class.

<!-- fichier: src/adapters/auth/auth.adapter.ts -->
```ts
// src/adapters/auth/auth.adapter.ts
import "server-only";
import { getEnvoyeurEmail } from "@src/adapters/email/email.adapter";
import { HibpMotDePasseAdapter } from "@src/adapters/hibp/hibp.adapter";
import { env } from "@src/config/env";
import { EmailsCompte } from "@src/core/compte/emails-compte.rules";
import type { DetecteurMotsDePasseCompromis } from "@src/core/compte/mot-de-passe-compromis.port";
import type { EnvoyeurEmail } from "@src/core/email/email.port";
import {
  account,
  session,
  user,
  verification,
} from "@src/db/compte/auth.table";
import { type Db, getDb } from "@src/db/db-client";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { refuserMotDePasseCompromis } from "./mot-de-passe-compromis";

type OptionsAuth = {
  secret: string;
  baseURL: string;
  /** Application : `HibpMotDePasseAdapter`. Tests : une doublure, sans appel réseau. */
  motsDePasse: DetecteurMotsDePasseCompromis;
  /** Application : `getEnvoyeurEmail()`. Tests : une doublure qui garde les messages. */
  envoyeur: EnvoyeurEmail;
  /** Application : l'e-mail part après la réponse. Tests : absent, l'envoi est attendu. */
  tacheDeFond?: (promesse: Promise<unknown>) => void;
};

/**
 * Chemins HTTP de better-auth fermés (réponse 404) : toutes ses écritures. Le site écrit seulement par
 * les actions validées de src/features/compte/actions/, qui appellent getAuth().api.
 * Restent ouverts : /get-session (lecture de la session par auth-client.ts), /ok, /error, et les deux
 * liens reçus par e-mail : /verify-email et /reset-password/<jeton>.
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
  "/verify-password",
];

/** Crée better-auth sur une base donnée : celle de l'application, ou celle des tests. */
export function creerAuth(db: Db, options: OptionsAuth) {
  const emails = new EmailsCompte();
  return betterAuth({
    secret: options.secret,
    baseURL: options.baseURL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      // Pas de session tant que l'adresse n'est pas confirmée (erreur EMAIL_NOT_VERIFIED).
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await options.envoyeur.envoyer({
          a: user.email,
          ...emails.motDePasseOublie({ nom: user.name, url }),
        });
      },
      // Inscription avec une adresse déjà prise : même réponse à l'écran, e-mail à sa propriétaire.
      onExistingUserSignUp: async ({ user }) => {
        await options.envoyeur.envoyer({
          a: user.email,
          ...emails.compteExistant({ nom: user.name }),
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      // Le lien confirme l'adresse sans ouvrir de session : la personne se connecte ensuite.
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60,
      // Sert aussi au changement d'adresse : le lien part vers la nouvelle adresse.
      sendVerificationEmail: async ({ user, url }) => {
        await options.envoyeur.envoyer({
          a: user.email,
          ...emails.verificationAdresse({ url }),
        });
      },
    },
    user: {
      // Nouvelle adresse confirmée par le lien qu'elle reçoit ; adresse déjà prise : même réponse, aucun e-mail.
      changeEmail: { enabled: true },
      deleteUser: {
        enabled: true,
        deleteTokenExpiresIn: 60 * 60,
        // Le lien mène à la page de confirmation du site, qui appelle l'action confirmerSuppressionCompte.
        sendDeleteAccountVerification: async ({ user, token }) => {
          const url = `${options.baseURL}/compte/supprimer?token=${encodeURIComponent(token)}`;
          await options.envoyeur.envoyer({
            a: user.email,
            ...emails.confirmationSuppression({ nom: user.name, url }),
          });
        },
      },
    },
    hooks: {
      // Inscription, changement, nouveau mot de passe : un mot de passe déjà paru dans une fuite est refusé.
      before: createAuthMiddleware(async (ctx) => {
        await refuserMotDePasseCompromis(ctx, options.motsDePasse);
      }),
      // Changement d'adresse demandé : l'ancienne adresse est prévenue, que la nouvelle soit libre ou déjà prise.
      after: createAuthMiddleware(async (ctx) => {
        const personne = ctx.context.session?.user;
        if (
          ctx.path !== "/change-email" ||
          !personne ||
          isAPIError(ctx.context.returned)
        ) {
          return;
        }
        await ctx.context.runInBackgroundOrAwait(
          options.envoyeur.envoyer({
            a: personne.email,
            ...emails.alerteChangementAdresse({ nom: personne.name }),
          }),
        );
      }),
    },
    disabledPaths: CHEMINS_FERMES,
    advanced: options.tacheDeFond
      ? { backgroundTasks: { handler: options.tacheDeFond } }
      : undefined,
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
      envoyeur: getEnvoyeurEmail(),
      // L'e-mail part après la réponse : la durée de réponse ne révèle pas si un compte existe.
      tacheDeFond: (promesse) => after(promesse),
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

MariaDB database: the adapter speaks MySQL, as in the recipe `connexion`.

<!-- remplacer-ligne: src/adapters/auth/auth.adapter.ts début: provider: "pg", base: mariadb -->
```ts
      provider: "mysql",
```

What these options change (names checked in the code of better-auth 1.7.25):

- `requireEmailVerification: true`: no session until the address is confirmed; the login raises the error `EMAIL_NOT_VERIFIED`. A sign-up with an address already taken gets the same answer as a new one (no "existing account" error), and `onExistingUserSignUp` warns the owner by e-mail.
- `sendOnSignUp`: confirmation e-mail at sign-up. `sendOnSignIn`: new e-mail if the user logs in without having confirmed. `autoSignInAfterVerification: false`: the link confirms the address without opening a session, so a stolen link gives no access to the account; better-auth redirects to `/adresse-verifiee`, where the user logs in.
- `expiresIn` and `resetPasswordTokenExpiresIn` (1 hour each): lifetime of the links, in seconds.
- `revokeSessionsOnPasswordReset`: a new password closes the sessions open elsewhere.
- `user.changeEmail`: the new address receives the confirmation link (`sendVerificationEmail`); the address changes only on the click. If the new address is already taken, better-auth gives the same answer and sends it nothing. The hook `hooks.after` warns the old address in both cases.
- `user.deleteUser`: the request sends a link (1 hour) to `/compte/supprimer?token=…`; the page asks for a last confirmation, then the action deletes the account. better-auth erases the `user` row; with it, the database erases sessions, accounts and each business table that references `user.id` with `onDelete: "cascade"`.
- `disabledPaths`: every write goes through the validated actions; only the two links received by e-mail stay open (`/verify-email`, `/reset-password/<jeton>`).
- `tacheDeFond`: in the application, better-auth hands the sending to `after()` of Next.js; the response leaves without waiting for the SMTP server, and its duration does not reveal whether an account exists. In the tests, the option is absent: the sending is awaited.
