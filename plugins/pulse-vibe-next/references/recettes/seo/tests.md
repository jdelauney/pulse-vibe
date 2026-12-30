
### Unit

The skeleton tests cover `metadonneesDePage()`, `adresseDuSite()`, `reglesRobots()` and the structured data functions (`src/lib/seo/__tests__/*.test.ts`, `src/config/__tests__/`). For a page:

<!-- fichier: app/(public)/tarifs/__tests__/metadonnees.test.ts -->
```ts
// app/(public)/tarifs/__tests__/metadonnees.test.ts
import { describe, expect, it } from "vitest";
import { metadata } from "../page";

describe("Référencement des pages publiques", () => {
  it("US-XXX-1 – La page Tarifs a son titre, sa description et son adresse officielle", () => {
    expect(metadata.title).toBe("Tarifs");
    expect(metadata.alternates?.canonical).toBe("/tarifs");
    expect(metadata.openGraph).toMatchObject({ url: "/tarifs" });
  });
});
```

`vitest.config.ts` already includes `app/**/*.test.ts` and `src/**/*.test.ts`.

### Integration (the test database)

On an in-memory database (`creerBaseDeTest()`): a published item is found with its date, a draft and an unknown `slug` do not exist for the public, the list contains only published items, most recent first.

<!-- fichier: src/db/realisations/__tests__/realisation.repository.test.ts -->
```ts
// src/db/realisations/__tests__/realisation.repository.test.ts
import type { Db } from "@src/db/db-client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { creerBaseDeTest } from "../../../../tests/helpers/base-de-test";
import { DrizzleRealisationRepository } from "../realisation.repository";
import { realisations } from "../realisation.table";

let db: Db;
let fermer: () => Promise<void>;

beforeEach(async () => {
  ({ db, fermer } = await creerBaseDeTest());
  await db.insert(realisations).values([
    {
      slug: "table-en-chene",
      titre: "Table en chêne",
      resume: "Une table sur mesure.",
      publiee: true,
      misAJourLe: new Date("2026-03-01T10:00:00Z"),
    },
    {
      slug: "buffet-brouillon",
      titre: "Buffet",
      resume: "Pas encore publié.",
      publiee: false,
    },
    {
      slug: "etagere-noyer",
      titre: "Étagère en noyer",
      resume: "Une étagère murale.",
      publiee: true,
      misAJourLe: new Date("2026-05-01T10:00:00Z"),
    },
  ]);
});

afterEach(async () => {
  await fermer();
});

describe("DrizzleRealisationRepository", () => {
  it("US-XXX-4 – Une réalisation publiée est trouvée avec sa date de mise à jour", async () => {
    const realisation = await new DrizzleRealisationRepository(
      db,
    ).trouverPubliee("table-en-chene");
    expect(realisation).toMatchObject({
      slug: "table-en-chene",
      titre: "Table en chêne",
      misAJourLe: new Date("2026-03-01T10:00:00Z"),
    });
  });

  it("US-XXX-4 – Un brouillon et un slug inconnu n'existent pas pour le public", async () => {
    const repository = new DrizzleRealisationRepository(db);
    expect(await repository.trouverPubliee("buffet-brouillon")).toBeNull();
    expect(await repository.existePubliee("buffet-brouillon")).toBe(false);
    expect(await repository.existePubliee("inconnu")).toBe(false);
    expect(await repository.existePubliee("table-en-chene")).toBe(true);
  });

  it("US-XXX-4 – La liste ne contient que les publiées, les plus récentes d'abord", async () => {
    const liste = await new DrizzleRealisationRepository(db).listerPubliees();
    expect(liste.map((r) => r.slug)).toEqual([
      "etagere-noyer",
      "table-en-chene",
    ]);
  });
});
```

### End to end (Playwright)

`e2e/referencement.spec.ts` from the skeleton: robots.txt (200, complete `Sitemap:` line), sitemap.xml, unknown address in 404, title, official address and sharing image in the `<head>` of the home page.

`e2e/realisations.spec.ts` (steps 5 and 6) proves the real 404 of an unknown `slug`, also with the Googlebot `User-Agent`, and the sitemap's `lastmod` date. Prerequisites: a database with the migrations and **one published item** (`publiee = true`) with slug `table-en-chene` (SQL insert or the project's administration screen; for another slug, change `SLUG_PUBLIE`), with `DATABASE_URL` filled. Use a test database or a Neon branch, never production. The test targets the built version, the one robots receive: `CI=1 npx playwright test e2e/realisations.spec.ts` builds the site, starts it, then runs the tests.

<!-- fichier: e2e/realisations.spec.ts -->
```ts
// e2e/realisations.spec.ts
import { expect, test } from "@playwright/test";

// Prérequis : la base de l'application (DATABASE_URL) contient une réalisation publiée
// (publiee = true) dont le slug est « table-en-chene », avec les migrations appliquées.
// À lancer sur la version construite : CI=1 npx playwright test e2e/realisations.spec.ts
const SLUG_PUBLIE = "table-en-chene";
const GOOGLEBOT = "Googlebot/2.1 (+http://www.google.com/bot.html)";

test.describe("Réalisations publiques", () => {
  test("US-XXX-5 – Une réalisation inconnue répond 404", async ({
    request,
  }) => {
    const reponse = await request.get("/realisations/slug-inconnu");

    expect(reponse.status()).toBe(404);
  });

  test("US-XXX-5 – Une réalisation inconnue répond 404 à Googlebot", async ({
    request,
  }) => {
    const reponse = await request.get("/realisations/slug-inconnu", {
      headers: { "user-agent": GOOGLEBOT },
    });

    expect(reponse.status()).toBe(404);
  });

  test("US-XXX-5 – Une réalisation publiée répond 200", async ({ request }) => {
    const reponse = await request.get(`/realisations/${SLUG_PUBLIE}`);

    expect(reponse.status()).toBe(200);
  });

  test("US-XXX-6 – Le sitemap donne la date de modification d'une réalisation publiée", async ({
    request,
  }) => {
    const reponse = await request.get("/sitemap.xml");

    expect(reponse.status()).toBe(200);
    // Dans le bloc <url> de la réalisation : avec les langues, des <xhtml:link> précèdent <lastmod>.
    expect(await reponse.text()).toMatch(
      new RegExp(
        String.raw`<url>(?:(?!</url>)[\s\S])*?/realisations/${SLUG_PUBLIE}</loc>(?:(?!</url>)[\s\S])*?<lastmod>\d{4}-\d{2}-\d{2}T`,
      ),
    );
  });
});
```

