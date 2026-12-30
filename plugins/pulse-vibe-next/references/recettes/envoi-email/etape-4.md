### 4. The service and the assembly

`ServiceEmail` is what the business code receives: it adds the sender and the development header, hands the e-mail to the transport received by its constructor, then logs the sending without address. `getEnvoyeurEmail()` reads `env` and creates the sender once, on the first request.

<!-- fichier: src/adapters/email/email.adapter.ts -->
```ts
// src/adapters/email/email.adapter.ts
import "server-only";
import { env } from "@src/config/env";
import type {
  EmailSortant,
  EnvoyeurEmail,
  MessageEmail,
  TransportEmail,
} from "@src/core/email/email.port";
import { logger } from "@src/lib/logger";
import { NodemailerTransport } from "./nodemailer.adapter";

/** Les réglages de l'envoi, lus dans `env` par getEnvoyeurEmail(). */
export type ReglagesEnvoi = {
  /** Expéditeur de chaque e-mail, ex. « Mon projet <ne-pas-repondre@exemple.fr> ». */
  expediteur: string;
  /** En développement, chaque e-mail porte l'en-tête X-Environment. */
  enDeveloppement: boolean;
};

// La marque passe par un en-tête : un sujet balisé est pénalisé par certains filtres des indésirables.
const EN_TETES_DEVELOPPEMENT = { "X-Environment": "development" };

/** Les e-mails de l'application (patron Façade) : expéditeur, en-têtes et journal ; le transport envoie. */
export class ServiceEmail implements EnvoyeurEmail {
  constructor(
    private readonly transport: TransportEmail,
    private readonly reglages: ReglagesEnvoi,
  ) {}

  async envoyer(message: MessageEmail): Promise<void> {
    const accuse = await this.transport.transmettre(this.preparer(message));
    // Journal sans donnée personnelle : l'identifiant et le nombre de destinataires. Ni l'adresse,
    // ni le sujet, qui peut citer un nom ou un texte saisi ; l'identifiant retrouve l'e-mail chez le fournisseur.
    const destinataires = typeof message.a === "string" ? 1 : message.a.length;
    logger.info(
      { messageId: accuse.identifiant, destinataires },
      "E-mail envoyé",
    );
    if (accuse.refuses > 0) {
      logger.warn(
        { messageId: accuse.identifiant, refuses: accuse.refuses },
        "E-mail refusé pour une partie des destinataires",
      );
    }
  }

  private preparer(message: MessageEmail): EmailSortant {
    return {
      ...message,
      de: this.reglages.expediteur,
      enTetes: this.reglages.enDeveloppement
        ? EN_TETES_DEVELOPPEMENT
        : undefined,
    };
  }
}

let instance: EnvoyeurEmail | undefined;

/** L'envoyeur de l'application, créé une seule fois, à la première demande (racine de composition). */
export function getEnvoyeurEmail(): EnvoyeurEmail {
  instance ??= new ServiceEmail(
    new NodemailerTransport({
      hote: env.SMTP_HOST,
      port: env.SMTP_PORT,
      utilisateur: env.SMTP_USER,
      motDePasse: env.SMTP_PASSWORD,
    }),
    {
      expediteur: env.MAIL_FROM,
      enDeveloppement: process.env.NODE_ENV === "development",
    },
  );
  return instance;
}
```

One sender only, `MAIL_FROM`: the SMTP server refuses, or files as spam, an e-mail sent in the name of another address. For a reply to go to someone else (the person who filled in the contact form), the message carries `repondreA`.

