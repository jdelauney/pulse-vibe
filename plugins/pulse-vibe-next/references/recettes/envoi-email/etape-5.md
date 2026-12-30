### 5. Send from a feature

A feature receives an `EnvoyeurEmail` and knows neither Nodemailer nor `env`. An action that assembles its objects passes `getEnvoyeurEmail()` to its use-case; a tested use-case receives a double. The content (subject, text, HTML) is composed in `src/core/<domaine>/` (like `EmailsCompte` of the recipe `email`), and each value entered by someone and inserted in the HTML is escaped there. A form open to everyone that sends an e-mail goes through `actionFormulairePublic` of the recipe `formulaire-public` (honeypot field, token, limit per IP address), never through `actionPublique` alone: without this protection, a robot sends thousands of e-mails from the site's domain. If the on-screen answer must not wait for the mail server, send the e-mail after the response, with `after()` of Next.js:

<!-- sans-verification: exemple d'usage ; la fonctionnalité, son schéma et son contenu appartiennent au projet -->
```ts
// src/features/contact/actions/envoyer-message.action.ts
"use server";

import { getEnvoyeurEmail } from "@src/adapters/email/email.adapter";
import { MessagesContact } from "@src/core/contact/messages-contact.rules";
import { actionFormulairePublic } from "@src/lib/formulaire-public";
import { after } from "next/server";
import { FORMULAIRE_CONTACT, schemaMessage } from "../schemas/contact.schema";

// Recette formulaire-public : champ piège, jeton et limite, vérifiés avant le schéma.
export const envoyerMessageAction = actionFormulairePublic(FORMULAIRE_CONTACT)
  .metadata({ nom: "envoyerMessage" })
  .inputSchema(schemaMessage)
  .action(async ({ parsedInput }) => {
    const contenu = new MessagesContact().notification(parsedInput);
    // L'e-mail part après la réponse ; un échec est journalisé par Next.js.
    after(() =>
      getEnvoyeurEmail().envoyer({
        a: "contact@exemple.fr",
        repondreA: parsedInput.email,
        ...contenu,
      }),
    );
    return { ok: true };
  });
```

If the sending must succeed before the response (the user waits for the confirmation), write `await getEnvoyeurEmail().envoyer(…)` in the action: a server failure becomes an `ErreurService`, logged by `safe-action`, and the screen shows the generic message.

