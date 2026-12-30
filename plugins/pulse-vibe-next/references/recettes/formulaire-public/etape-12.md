### 12. The server-side verification

The server checks the widget's answer with Cloudflare (`siteverify`). An answer works once and is valid 5 minutes. If Cloudflare does not respond within 3 seconds, the submission is refused: this strict choice suits a form targeted by robots.

The interface `VerificationRobot` receives a widget answer and an IP address, and answers yes or no. The class `TurnstileAdapter` (Adapter pattern) implements it with Cloudflare; it receives the secret key, the site's domain name (and, for the tests, the sending function) through its constructor. An answer obtained on another site (Cloudflare's `hostname`) is refused; Cloudflare's test keys always answer `example.com`, accepted for them only.

<!-- fichier: src/core/shared/verification-robot.port.ts -->
```ts
// src/core/shared/verification-robot.port.ts

/** Ce que le formulaire attend d'un service anti-robot (Turnstile aujourd'hui). */
export interface VerificationRobot {
  /** Vrai si la réponse du widget est valable ; toute panne du service compte comme un refus. */
  verifier(reponse: unknown, ip: string): Promise<boolean>;
}
```

<!-- fichier: src/adapters/turnstile/turnstile.adapter.ts -->
```ts
// src/adapters/turnstile/turnstile.adapter.ts
import "server-only";
import type { VerificationRobot } from "@src/core/shared/verification-robot.port";
import { ErreurService } from "@src/lib/errors/erreur-service";
import { logger } from "@src/lib/logger";

const ADRESSE = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TAILLE_MAXIMALE = 2048;
// Clés secrètes de test de Cloudflare : elles répondent toujours pour le domaine example.com.
const CLE_DE_TEST = /^[123]x0+AA$/;

/** Demande à Cloudflare si la réponse du widget est valable. Toute panne compte comme un refus. */
export class TurnstileAdapter implements VerificationRobot {
  constructor(
    private readonly secret: string,
    private readonly domaine: string,
    private readonly envoyer: typeof fetch = fetch,
  ) {}

  async verifier(reponse: unknown, ip: string): Promise<boolean> {
    if (
      typeof reponse !== "string" ||
      reponse === "" ||
      reponse.length > TAILLE_MAXIMALE
    ) {
      return false;
    }
    const corps = new URLSearchParams({
      secret: this.secret,
      response: reponse,
    });
    if (ip !== "inconnue") corps.set("remoteip", ip);
    try {
      const resultat = await this.envoyer(ADRESSE, {
        method: "POST",
        body: corps,
        signal: AbortSignal.timeout(3000),
      });
      const donnees = (await resultat.json()) as {
        success?: boolean;
        hostname?: string;
      };
      // Une réponse obtenue sur un autre site ne vaut rien ici.
      const domaineAttendu =
        donnees.hostname === this.domaine ||
        (CLE_DE_TEST.test(this.secret) && donnees.hostname === "example.com");
      return donnees.success === true && domaineAttendu;
    } catch (erreur) {
      logger.error(
        {
          err: new ErreurService("turnstile", "Turnstile injoignable", {
            cause: { nom: (erreur as Error | undefined)?.name },
          }),
        },
        "Turnstile injoignable : envoi refusé",
      );
      return false;
    }
  }
}
```
