### Unitaires (Vitest)

<!-- fichier: src/lib/securite/__tests__/csp-stricte.test.ts -->
```ts
// src/lib/securite/__tests__/csp-stricte.test.ts
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  nouveauNonce,
  politiqueAvecNonce,
  suiteAvecNonce,
} from "../csp-stricte";

const CSP_DU_SITE = "default-src 'self'; script-src 'self' 'unsafe-inline'";
const visite = () => new NextRequest("http://localhost/");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("CSP stricte", () => {
  it("US-XXX-1 – chaque visite reçoit un nonce différent, de 128 bits", () => {
    const nonces = new Set(Array.from({ length: 50 }, nouveauNonce));
    expect(nonces.size).toBe(50);
    for (const nonce of nonces) expect(atob(nonce)).toHaveLength(16);
  });

  it("US-XXX-1 – la politique du nonce n'autorise aucun script ni <style> écrit sans lui", () => {
    const politique = politiqueAvecNonce("abc");
    expect(politique).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(politique).toContain("style-src 'self' 'nonce-abc'");
    expect(politique).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(politique).not.toMatch(/style-src [^;]*'unsafe-inline'/);
    expect(politique).not.toContain("'unsafe-eval'");
  });

  it("US-XXX-1 – la réponse sert les deux politiques, celle du nonce en premier", () => {
    vi.stubEnv("NODE_ENV", "production");
    const reponse = suiteAvecNonce(visite(), CSP_DU_SITE, "abc");
    expect(reponse.headers.get("Content-Security-Policy")).toBe(
      `${politiqueAvecNonce("abc")}, ${CSP_DU_SITE}`,
    );
  });

  it("US-XXX-1 – en développement, rien n'est ajouté (scripts du rechargement à chaud)", () => {
    vi.stubEnv("NODE_ENV", "development");
    const reponse = suiteAvecNonce(visite(), CSP_DU_SITE, "abc");
    expect(reponse.headers.get("Content-Security-Policy")).toBeNull();
  });
});
```

<!-- fichier: src/lib/securite/__tests__/style-nonce.test.ts -->
```ts
// src/lib/securite/__tests__/style-nonce.test.ts
import { describe, expect, it } from "vitest";
import { nonceDeLaPage, noncerLesStylesCrees } from "../style-nonce";

/** Un faux document : createElement rend un élément qui garde ses attributs. */
function fauxDocument() {
  return {
    createElement(nom: string) {
      const attributs = new Map<string, string>();
      return {
        nom,
        attributs,
        setAttribute: (cle: string, valeur: string) => attributs.set(cle, valeur),
      } as unknown as HTMLElement;
    },
  } as unknown as Document;
}
const attributs = (element: HTMLElement) =>
  (element as unknown as { attributs: Map<string, string> }).attributs;

describe("Nonce des <style> créés par le code", () => {
  it("US-XXX-2 – un <style> créé reçoit le nonce de la page", () => {
    const doc = fauxDocument();
    noncerLesStylesCrees("abc", doc);
    expect(attributs(doc.createElement("style")).get("nonce")).toBe("abc");
    expect(attributs(doc.createElement("STYLE")).get("nonce")).toBe("abc");
  });

  it("US-XXX-2 – les autres éléments ne le reçoivent pas", () => {
    const doc = fauxDocument();
    noncerLesStylesCrees("abc", doc);
    expect(attributs(doc.createElement("script")).has("nonce")).toBe(false);
    expect(attributs(doc.createElement("div")).has("nonce")).toBe(false);
  });

  it("US-XXX-2 – le nonce se lit sur un script de la page, vide sans lui", () => {
    const avec = { querySelector: () => ({ nonce: "abc" }) };
    const sans = { querySelector: () => null };
    expect(nonceDeLaPage(avec as unknown as Document)).toBe("abc");
    expect(nonceDeLaPage(sans as unknown as Document)).toBe("");
  });
});
```

### Bout en bout (Playwright)

À lancer sur le site construit (`npm run build` puis `npm run start`, comme en CI) : en développement, la politique du nonce n'est pas servie.

<!-- fichier: e2e/csp-stricte.spec.ts -->
```ts
// e2e/csp-stricte.spec.ts
import { expect, type Page, test } from "@playwright/test";

const PAGES = ["/", "/connexion", "/adresse-qui-n-existe-pas"];

/** Note chaque blocage de la CSP dans la page. */
async function noterLesBlocages(page: Page) {
  const blocages: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("CSP:")) blocages.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) =>
      console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  return blocages;
}

test.describe("CSP stricte", () => {
  test.skip(!process.env.CI, "politique servie par le site construit seulement");

  for (const chemin of PAGES) {
    test(`US-XXX-1 – ${chemin} s'affiche sans blocage`, async ({ page }) => {
      const blocages = await noterLesBlocages(page);
      await page.goto(chemin);
      await page.waitForLoadState("networkidle");
      expect(blocages).toEqual([]);
    });

    test(`US-XXX-1 – ${chemin} : chaque script du HTML servi porte le nonce`, async ({
      request,
    }) => {
      // Les morceaux chargés ensuite par Next.js passent par 'strict-dynamic', sans nonce.
      const html = await (await request.get(chemin)).text();
      const scripts = html.match(/<script\b[^>]*>/g) ?? [];
      const sansNonce = scripts.filter(
        (balise) =>
          !balise.includes("nonce=") &&
          !balise.includes('type="application/ld+json"'),
      );
      expect(scripts.length).toBeGreaterThan(0);
      expect(sansNonce).toEqual([]);
    });
  }

  test("US-XXX-1 – le nonce change à chaque visite", async ({ request }) => {
    const nonce = async () =>
      (await request.get("/")).headers()["content-security-policy"]?.match(
        /'nonce-([^']+)'/,
      )?.[1];
    const premier = await nonce();
    expect(premier).toBeTruthy();
    expect(await nonce()).not.toBe(premier);
  });

  test("US-XXX-3 – un script ou un <style> injecté dans la page est bloqué", async ({
    page,
  }) => {
    const blocages = await noterLesBlocages(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => {
      const zone = document.createElement("div");
      zone.innerHTML =
        '<img src="data:," onload="document.title=\'pirate\'"><style>body{display:none}</style>';
      document.body.append(zone);
    });
    await expect.poll(() => blocages.length).toBeGreaterThanOrEqual(2);
    await expect(page).not.toHaveTitle("pirate");
    await expect(page.locator("body")).toBeVisible();
  });
});
```
