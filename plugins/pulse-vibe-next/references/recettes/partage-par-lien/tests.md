### Unitaires (Vitest)

<!-- fichier: src/core/partages/__tests__/jeton-de-partage.test.ts -->
```ts
// src/core/partages/__tests__/jeton-de-partage.test.ts
import { describe, expect, it } from "vitest";
import {
  empreinteDuJeton,
  formeDeJeton,
  nouveauJeton,
} from "../jeton-de-partage";

describe("Jeton de partage", () => {
  it("US-XXX-1 – un nouveau jeton a la forme attendue et ne se répète pas", () => {
    const jetons = new Set(Array.from({ length: 200 }, () => nouveauJeton()));
    expect(jetons.size).toBe(200);
    for (const jeton of jetons) expect(formeDeJeton(jeton)).toBe(true);
  });

  it.each([
    "",
    "abc",
    "../../etc/passwd",
    "a".repeat(23),
    "a".repeat(21),
    "aaaaaaaaaaaaaaaaaaaa+/",
  ])("US-XXX-3 – « %s » n'a pas la forme d'un jeton", (texte) => {
    expect(formeDeJeton(texte)).toBe(false);
  });

  it("US-XXX-1 – l'empreinte est fixe pour un jeton, différente du jeton et d'un autre jeton", async () => {
    const jeton = nouveauJeton();
    const empreinte = await empreinteDuJeton(jeton);
    expect(empreinte).toMatch(/^[0-9a-f]{64}$/);
    expect(await empreinteDuJeton(jeton)).toBe(empreinte);
    expect(empreinte).not.toContain(jeton);
    expect(await empreinteDuJeton(nouveauJeton())).not.toBe(empreinte);
  });
});
```

<!-- fichier: src/core/partages/__tests__/creer-partage.use-case.test.ts -->
```ts
// src/core/partages/__tests__/creer-partage.use-case.test.ts
import { describe, expect, it } from "vitest";
import { empreinteDuJeton, formeDeJeton } from "../jeton-de-partage";
import type { PartageRepository } from "../partage-repository.port";
import { CreerPartage } from "../use-cases/creer-partage.use-case";

type Demande = Parameters<PartageRepository["creer"]>[0];

/** Doublure en mémoire : la facture « f-camille » appartient à Camille. */
class PartagesEnMemoire implements PartageRepository {
  recues: Demande[] = [];
  async creer(donnees: Demande) {
    this.recues.push(donnees);
    if (
      donnees.factureId !== "f-camille" ||
      donnees.utilisateurId !== "camille"
    ) {
      return null;
    }
    return {
      id: "p1",
      factureId: donnees.factureId,
      creeLe: donnees.creeLe,
      expireLe: donnees.expireLe,
    };
  }
}

const MAINTENANT = new Date("2026-12-01T10:00:00Z");

describe("Créer un partage", () => {
  it("US-XXX-1 – le stockage reçoit l'empreinte du jeton, jamais le jeton", async () => {
    const partages = new PartagesEnMemoire();
    const resultat = await new CreerPartage(partages).executer({
      utilisateurId: "camille",
      factureId: "f-camille",
      duree: "7-jours",
      maintenant: MAINTENANT,
    });
    if (!resultat.ok) throw new Error(resultat.raison);
    const { jeton } = resultat.valeur;
    expect(formeDeJeton(jeton)).toBe(true);
    expect(partages.recues[0]?.empreinte).toBe(await empreinteDuJeton(jeton));
    expect(JSON.stringify(partages.recues)).not.toContain(jeton);
  });

  it.each([
    ["7-jours", new Date("2026-12-08T10:00:00Z")],
    ["30-jours", new Date("2026-12-31T10:00:00Z")],
    ["sans-limite", null],
  ] as const)("US-XXX-4 – un lien de durée « %s » expire le %s", async (duree, attendu) => {
    const partages = new PartagesEnMemoire();
    await new CreerPartage(partages).executer({
      utilisateurId: "camille",
      factureId: "f-camille",
      duree,
      maintenant: MAINTENANT,
    });
    expect(partages.recues[0]?.expireLe).toEqual(attendu);
  });

  it("US-XXX-2 – Léo ne partage pas la facture de Camille", async () => {
    const resultat = await new CreerPartage(new PartagesEnMemoire()).executer({
      utilisateurId: "leo",
      factureId: "f-camille",
      duree: "7-jours",
    });
    expect(resultat).toEqual({ ok: false, raison: "facture-introuvable" });
  });
});
```

### Intégration (PGlite, ou MariaDB)

<!-- fichier: src/db/partages/__tests__/partage.repository.test.ts -->
```ts
// src/db/partages/__tests__/partage.repository.test.ts
import { user } from "@src/db/compte/auth.table";
import type { Db } from "@src/db/db-client";
import { factures } from "@src/db/factures/facture.table";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { creerBaseDeTest } from "../../../../tests/helpers/base-de-test";
import { DrizzlePartageRepository } from "../partage.repository";

const MAINTENANT = new Date("2026-12-01T10:00:00Z");
const PLUS_TARD = new Date("2026-12-20T10:00:00Z");

let db: Db;
let fermer: () => Promise<void>;
let depot: DrizzlePartageRepository;
const factureDeCamille = crypto.randomUUID();

beforeEach(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  await db.insert(user).values([
    { id: "camille", name: "Camille", email: "camille@exemple.fr" },
    { id: "leo", name: "Léo", email: "leo@exemple.fr" },
  ]);
  await db.insert(factures).values({
    id: factureDeCamille,
    utilisateurId: "camille",
    client: "Atelier Dupont",
    montantCentimes: 12050,
  });
  depot = new DrizzlePartageRepository(db);
});

afterEach(async () => {
  await fermer();
});

function creer(
  empreinte: string,
  expireLe: Date | null = null,
  utilisateurId = "camille",
) {
  return depot.creer({
    utilisateurId,
    factureId: factureDeCamille,
    empreinte,
    creeLe: MAINTENANT,
    expireLe,
  });
}

describe("DrizzlePartageRepository", () => {
  it("US-XXX-1 – un lien ouvert montre la facture, sans identifiant ni propriétaire", async () => {
    await creer("a".repeat(64));
    const facture = await depot.lireFacturePartagee("a".repeat(64), MAINTENANT);
    expect(facture).toMatchObject({
      client: "Atelier Dupont",
      montantCentimes: 12050,
      statut: "brouillon",
    });
    expect(Object.keys(facture ?? {}).sort()).toEqual([
      "client",
      "creeLe",
      "montantCentimes",
      "statut",
    ]);
  });

  it("US-XXX-3 – une empreinte inconnue ne montre rien", async () => {
    await creer("a".repeat(64));
    expect(
      await depot.lireFacturePartagee("b".repeat(64), MAINTENANT),
    ).toBeNull();
  });

  it("US-XXX-3 – un lien fermé ne montre plus rien, tout de suite", async () => {
    const partage = await creer("a".repeat(64));
    await depot.revoquer("camille", partage?.id ?? "", MAINTENANT);
    expect(
      await depot.lireFacturePartagee("a".repeat(64), MAINTENANT),
    ).toBeNull();
  });

  it("US-XXX-4 – un lien expiré ne montre plus rien", async () => {
    await creer("a".repeat(64), new Date("2026-12-08T10:00:00Z"));
    expect(
      await depot.lireFacturePartagee("a".repeat(64), MAINTENANT),
    ).not.toBeNull();
    expect(
      await depot.lireFacturePartagee("a".repeat(64), PLUS_TARD),
    ).toBeNull();
  });

  it("US-XXX-2 – Léo ne partage pas la facture de Camille", async () => {
    expect(await creer("a".repeat(64), null, "leo")).toBeNull();
    expect(await depot.factureDe("leo", factureDeCamille)).toBeNull();
  });

  it("US-XXX-2 – Léo ne ferme pas le lien de Camille", async () => {
    const partage = await creer("a".repeat(64));
    await depot.revoquer("leo", partage?.id ?? "", MAINTENANT);
    expect(
      await depot.lireFacturePartagee("a".repeat(64), MAINTENANT),
    ).not.toBeNull();
  });

  it("US-XXX-3 – seuls les liens ouverts sont listés", async () => {
    const ferme = await creer("a".repeat(64));
    await creer("b".repeat(64));
    await creer("c".repeat(64), new Date("2026-11-30T10:00:00Z"));
    await depot.revoquer("camille", ferme?.id ?? "", MAINTENANT);
    const liens = await depot.listerOuverts(
      "camille",
      factureDeCamille,
      MAINTENANT,
    );
    expect(liens).toHaveLength(1);
    expect(await depot.listerOuverts("leo", factureDeCamille, MAINTENANT)).toEqual([]);
  });
});
```

### Bout en bout (Playwright)

<!-- fichier: e2e/partage.spec.ts -->
```ts
// e2e/partage.spec.ts
import { expect, test } from "@playwright/test";
import { champ, connecterNouvelUtilisateur } from "./aides/connexion";

test.describe("Partage par lien", () => {
  test("US-XXX-1 – un lien ouvert montre la facture sans compte, puis plus rien une fois fermé", async ({
    page,
    browser,
  }) => {
    await connecterNouvelUtilisateur(page);
    await page.goto("/factures");
    await champ(page, "Client").fill("Atelier Dupont");
    await champ(page, "Montant (€)").fill("120,50");
    await page.getByRole("button", { name: "Créer la facture" }).click();
    await page
      .getByRole("link", { name: "Partager la facture Atelier Dupont" })
      .click();
    await page.getByRole("button", { name: "Créer un lien" }).click();
    const lien = await champ(page, "Lien à envoyer").inputValue();
    const adresse = new URL(new URL(lien).pathname, page.url()).toString();

    const visiteur = await browser.newContext();
    const autre = await visiteur.newPage();
    const reponse = await autre.goto(adresse);
    expect(reponse?.headers()["x-robots-tag"]).toBe("noindex");
    expect(reponse?.headers()["cache-control"]).toContain("no-store");
    await expect(autre.getByText("Atelier Dupont")).toBeVisible();
    await expect(autre.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );

    await page.getByRole("button", { name: "Fermer ce lien" }).click();
    await expect(
      page.getByText("Aucun lien ouvert pour cette facture."),
    ).toBeVisible();
    await autre.reload();
    await expect(autre.getByText("Ce lien n'est plus valable.")).toBeVisible();
    await visiteur.close();
  });

  test("US-XXX-3 – un lien inventé affiche le même message qu'un lien fermé", async ({
    page,
  }) => {
    await page.goto("/partage/aaaaaaaaaaaaaaaaaaaaaa");
    await expect(page.getByText("Ce lien n'est plus valable.")).toBeVisible();
  });
});
```

Commandes : `npm test` (unitaires et intégration), `npm run test:e2e` (bout en bout).
