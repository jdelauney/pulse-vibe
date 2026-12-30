### 12. Translate an action's messages

`next/root-params` does not work in a Server Action or a Route Handler. The form sends the language (`useLocale()` of `next-intl`), and the action passes it to `getTranslations`. Example, with the keys `Contact.merci` and `Contact.liensRefuses` added to the two message files, after `Compte`:

<!-- remplacer: src/lib/i18n/messages/fr.json -->
```json
  "Compte": {
    "titre": "Mon compte",
    "connecteEnTantQue": "Connecté en tant que {nom}",
    "chargement": "Chargement…",
    "changerMotDePasse": "Changer mon mot de passe"
  },
  "Contact": {
    "merci": "Merci, votre message est envoyé.",
    "liensRefuses": "Les liens ne sont pas acceptés dans le message."
  }
```

<!-- remplacer: src/lib/i18n/messages/en.json -->
```json
  "Compte": {
    "titre": "My account",
    "connecteEnTantQue": "Signed in as {nom}",
    "chargement": "Loading…",
    "changerMotDePasse": "Change my password"
  },
  "Contact": {
    "merci": "Thank you, your message is sent.",
    "liensRefuses": "Links are not accepted in the message."
  }
```

The schema accepts only the declared languages. Exception to the rule that puts expected error messages in `constants/erreur-messages.ts`: these messages come from the dictionaries, because they depend on the language.

<!-- fichier: src/features/contact/schemas/contact.schema.ts -->
```ts
// src/features/contact/schemas/contact.schema.ts
import { routing } from "@src/config/i18n";
import { z } from "zod";

export const schemaMessage = z.object({
  langue: z.enum(routing.locales),
  message: z.string().trim().min(1).max(2000),
});
```

<!-- fichier: src/features/contact/actions/envoyer-message.action.ts -->
```ts
// src/features/contact/actions/envoyer-message.action.ts
"use server";

import { actionPublique } from "@src/lib/safe-action";
import { getTranslations } from "next-intl/server";
import { returnServerError } from "next-safe-action";
import { schemaMessage } from "../schemas/contact.schema";

export const envoyerMessage = actionPublique
  .metadata({ nom: "envoyerMessage" })
  .inputSchema(schemaMessage)
  .action(async ({ parsedInput }) => {
    // next/root-params est indisponible dans une action : la langue arrive avec les valeurs.
    const t = await getTranslations({
      locale: parsedInput.langue,
      namespace: "Contact",
    });
    if (parsedInput.message.includes("http")) {
      returnServerError(t("liensRefuses"));
    }
    return { message: t("merci") };
  });
```

