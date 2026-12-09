### Unitaires (Vitest)

<!-- fichier: src/lib/securite/__tests__/signature-webhook.test.ts -->
```ts
// src/lib/securite/__tests__/signature-webhook.test.ts
import { describe, expect, it } from "vitest";
import { signatureAttendue, signatureValide } from "../signature-webhook";

const SECRET = "s".repeat(32);
const MAINTENANT = Date.UTC(2026, 11, 1, 10, 0, 0);
const HORODATAGE = String(MAINTENANT / 1000);
const CORPS = '{"id":"evt_1","type":"commande.payee"}';

function verifier(changements: Partial<Parameters<typeof signatureValide>[0]>) {
  return signatureValide({
    corps: CORPS,
    horodatage: HORODATAGE,
    signature: signatureAttendue(SECRET, HORODATAGE, CORPS),
    secret: SECRET,
    maintenant: MAINTENANT,
    ...changements,
  });
}

describe("Signature d'un webhook", () => {
  it("US-XXX-1 – la signature du service est acceptée", () => {
    expect(verifier({})).toBe(true);
  });

  it("US-XXX-2 – un corps modifié d'un seul caractère est refusé", () => {
    expect(verifier({ corps: `${CORPS} ` })).toBe(false);
  });

  it("US-XXX-2 – une signature faite avec un autre secret est refusée", () => {
    expect(
      verifier({
        signature: signatureAttendue("a".repeat(32), HORODATAGE, CORPS),
      }),
    ).toBe(false);
  });

  it("US-XXX-3 – un événement rejoué 6 minutes plus tard est refusé", () => {
    expect(verifier({ maintenant: MAINTENANT + 6 * 60 * 1000 })).toBe(false);
    expect(verifier({ maintenant: MAINTENANT + 4 * 60 * 1000 })).toBe(true);
  });

  it.each([
    ["secret absent", { secret: undefined }],
    ["secret vide", { secret: "" }],
    ["horodatage absent", { horodatage: null }],
    ["horodatage qui n'est pas un nombre", { horodatage: "demain" }],
    ["signature absente", { signature: null }],
  ])("US-XXX-2 – %s : refusé", (_cas, changement) => {
    expect(verifier(changement)).toBe(false);
  });
});
```

<!-- fichier: src/core/evenements/__tests__/evenements.use-case.test.ts -->
```ts
// src/core/evenements/__tests__/evenements.use-case.test.ts
import { describe, expect, it } from "vitest";
import type { EvenementRecu } from "../evenement.entity";
import type { EvenementRepository } from "../evenement-repository.port";
import { PurgerEvenements } from "../use-cases/purger-evenements.use-case";
import { RecevoirEvenement } from "../use-cases/recevoir-evenement.use-case";

class EvenementsEnMemoire implements EvenementRepository {
  recus = new Map<string, Date>();
  purgeAvant: Date | null = null;
  async dejaRecu(id: string) {
    return this.recus.has(id);
  }
  async enregistrer(evenement: EvenementRecu, recuLe: Date) {
    this.recus.set(evenement.id, recuLe);
  }
  async purgerAvant(date: Date) {
    this.purgeAvant = date;
  }
}

const EVENEMENT = { id: "evt_1", type: "commande.payee" };

describe("Recevoir un événement", () => {
  it("US-XXX-4 – un événement renvoyé n'est traité qu'une fois", async () => {
    const traites: string[] = [];
    const recevoir = new RecevoirEvenement(
      new EvenementsEnMemoire(),
      async (e) => {
        traites.push(e.id);
      },
    );
    expect(await recevoir.executer(EVENEMENT)).toBe("traite");
    expect(await recevoir.executer(EVENEMENT)).toBe("deja-recu");
    expect(traites).toEqual(["evt_1"]);
  });

  it("US-XXX-4 – un traitement en échec n'enregistre rien : le renvoi le refera", async () => {
    const evenements = new EvenementsEnMemoire();
    const recevoir = new RecevoirEvenement(evenements, async () => {
      throw new Error("base indisponible");
    });
    await expect(recevoir.executer(EVENEMENT)).rejects.toThrow();
    expect(evenements.recus.size).toBe(0);
  });
});

describe("Purger les événements", () => {
  it("US-XXX-5 – efface ceux reçus il y a plus de 30 jours", async () => {
    const evenements = new EvenementsEnMemoire();
    await new PurgerEvenements(evenements).executer(
      new Date("2026-12-31T03:00:00Z"),
    );
    expect(evenements.purgeAvant).toEqual(new Date("2026-12-01T03:00:00Z"));
  });
});
```

### Routes (Vitest, base et secrets remplacés)

Les routes reçoivent de vraies requêtes ; la base est remplacée par une doublure en mémoire et les secrets par des valeurs de test.

<!-- fichier: app/api/webhooks/entrant/__tests__/route.test.ts -->
```ts
// app/api/webhooks/entrant/__tests__/route.test.ts
import { signatureAttendue } from "@src/lib/securite/signature-webhook";
import { beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = vi.hoisted(() => "w".repeat(32));
const recus = vi.hoisted(() => new Set<string>());

vi.mock("@src/config/env", () => ({ env: { WEBHOOK_SECRET: SECRET } }));
vi.mock("@src/db/db-client", () => ({ getDb: () => ({}) }));
vi.mock("@src/db/evenements/evenement.repository", () => ({
  DrizzleEvenementRepository: class {
    async dejaRecu(id: string) {
      return recus.has(id);
    }
    async enregistrer(evenement: { id: string }) {
      recus.add(evenement.id);
    }
    async purgerAvant() {}
  },
}));

const { POST } = await import("../route");

function envoi(corps: string, signature?: string) {
  const horodatage = String(Math.floor(Date.now() / 1000));
  return new Request("http://localhost/api/webhooks/entrant", {
    method: "POST",
    body: corps,
    headers: {
      "x-webhook-horodatage": horodatage,
      "x-webhook-signature":
        signature ?? signatureAttendue(SECRET, horodatage, corps),
    },
  });
}

beforeEach(() => {
  recus.clear();
});

describe("POST /api/webhooks/entrant", () => {
  it("US-XXX-4 – un événement signé est traité, puis « déjà reçu » au renvoi", async () => {
    const corps = '{"id":"evt_1","type":"essai"}';
    const premier = await POST(envoi(corps));
    expect(premier.status).toBe(200);
    expect(await premier.json()).toEqual({ resultat: "traite" });
    expect(await (await POST(envoi(corps))).json()).toEqual({
      resultat: "deja-recu",
    });
  });

  it("US-XXX-2 – une signature fausse est refusée, rien n'est enregistré", async () => {
    const reponse = await POST(
      envoi('{"id":"evt_1","type":"essai"}', "sha256=00"),
    );
    expect(reponse.status).toBe(401);
    expect(recus.size).toBe(0);
  });

  it("US-XXX-2 – un corps de plus de 64 Ko est refusé avant la signature", async () => {
    const reponse = await POST(envoi("x".repeat(64 * 1024 + 1), "sha256=00"));
    expect(reponse.status).toBe(413);
  });

  it("US-XXX-2 – un événement signé mais incomplet est refusé", async () => {
    expect((await POST(envoi('{"type":"essai"}'))).status).toBe(400);
    expect((await POST(envoi("pas du JSON"))).status).toBe(400);
  });
});
```

<!-- fichier: app/api/taches/purge/__tests__/route.test.ts -->
```ts
// app/api/taches/purge/__tests__/route.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = vi.hoisted(() => "c".repeat(32));
const appels = vi.hoisted(() => ({ purges: 0 }));

vi.mock("@src/config/env", () => ({ env: { CRON_SECRET: SECRET } }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@src/db/db-client", () => ({ getDb: () => ({}) }));
vi.mock("@src/db/evenements/evenement.repository", () => ({
  DrizzleEvenementRepository: class {
    async purgerAvant() {
      appels.purges += 1;
    }
  },
}));

const { GET } = await import("../route");

const appel = (autorisation?: string) =>
  new Request("http://localhost/api/taches/purge", {
    headers: autorisation ? { authorization: autorisation } : {},
  });

beforeEach(() => {
  appels.purges = 0;
});

describe("GET /api/taches/purge", () => {
  it("US-XXX-5 – l'appel qui porte CRON_SECRET lance la purge", async () => {
    const reponse = await GET(appel(`Bearer ${SECRET}`));
    expect(reponse.status).toBe(200);
    expect(appels.purges).toBe(1);
  });

  it.each([
    ["sans en-tête", undefined],
    ["avec un autre secret", `Bearer ${"x".repeat(32)}`],
    ["avec « Bearer undefined »", "Bearer undefined"],
  ])("US-XXX-6 – un appel %s est refusé et ne purge rien", async (_cas, autorisation) => {
    const reponse = await GET(appel(autorisation));
    expect(reponse.status).toBe(401);
    expect(appels.purges).toBe(0);
  });
});
```

### Intégration (PGlite, ou MariaDB)

<!-- fichier: src/db/evenements/__tests__/evenement.repository.test.ts -->
```ts
// src/db/evenements/__tests__/evenement.repository.test.ts
import type { Db } from "@src/db/db-client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { creerBaseDeTest } from "../../../../tests/helpers/base-de-test";
import { DrizzleEvenementRepository } from "../evenement.repository";

let db: Db;
let fermer: () => Promise<void>;

beforeEach(async () => {
  ({ db, fermer } = await creerBaseDeTest());
});

afterEach(async () => {
  await fermer();
});

describe("DrizzleEvenementRepository", () => {
  it("US-XXX-4 – un événement enregistré est reconnu au renvoi", async () => {
    const depot = new DrizzleEvenementRepository(db);
    expect(await depot.dejaRecu("evt_1")).toBe(false);
    await depot.enregistrer(
      { id: "evt_1", type: "essai" },
      new Date("2026-12-01T10:00:00Z"),
    );
    expect(await depot.dejaRecu("evt_1")).toBe(true);
    await expect(
      depot.enregistrer({ id: "evt_1", type: "essai" }, new Date()),
    ).rejects.toThrow();
  });

  it("US-XXX-5 – la purge efface seulement les événements plus anciens que la date", async () => {
    const depot = new DrizzleEvenementRepository(db);
    await depot.enregistrer(
      { id: "ancien", type: "essai" },
      new Date("2026-10-01T10:00:00Z"),
    );
    await depot.enregistrer(
      { id: "recent", type: "essai" },
      new Date("2026-12-01T10:00:00Z"),
    );
    await depot.purgerAvant(new Date("2026-11-01T00:00:00Z"));
    expect(await depot.dejaRecu("ancien")).toBe(false);
    expect(await depot.dejaRecu("recent")).toBe(true);
  });
});
```

Commande : `npm test`.
