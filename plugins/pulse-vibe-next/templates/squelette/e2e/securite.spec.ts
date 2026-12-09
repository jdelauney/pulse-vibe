import { expect, test } from "@playwright/test";

// En-têtes de sécurité réellement servis (next.config.ts). En CI, le site est construit puis
// servi (npm run start) : c'est la configuration de production qui est vérifiée.
const ENTETES = [
  "content-security-policy",
  "strict-transport-security",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "permissions-policy",
  "x-frame-options",
  "x-content-type-options",
  "referrer-policy",
];
const DIRECTIVES = [
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];
// Pages ouvertes dans un navigateur, sans violation de la CSP. Une recette qui ajoute une page publique
// avec un formulaire l'ajoute ici (zod, React Hook Form et les composants y chargent leur code).
const PAGES_SANS_VIOLATION = [
  // Les recettes ajoutent leurs pages sous cette ligne.
  "/",
  "/adresse-qui-n-existe-pas",
];
const ADRESSES = [
  "/",
  "/robots.txt",
  "/favicon.ico",
  "/adresse-qui-n-existe-pas",
];

test.describe("Sécurité", () => {
  for (const chemin of ADRESSES) {
    test(`${chemin} : les en-têtes de sécurité sont servis`, async ({
      request,
    }) => {
      const entetes = (await request.get(chemin)).headers();
      for (const nom of ENTETES) expect(entetes[nom], nom).toBeTruthy();
      expect(entetes["x-powered-by"]).toBeUndefined();
      // Sous-domaines ajoutés seulement à la mise en ligne, après vérification.
      expect(entetes["strict-transport-security"]).not.toContain(
        "includeSubDomains",
      );
      const csp = entetes["content-security-policy"];
      for (const directive of DIRECTIVES) expect(csp).toContain(directive);
      // 'unsafe-eval' sert seulement au développement (messages d'erreur de React).
      if (process.env.CI) expect(csp).not.toContain("'unsafe-eval'");
    });
  }

  for (const chemin of PAGES_SANS_VIOLATION) {
    test(`${chemin} s'affiche sans violation de la CSP`, async ({ page }) => {
      const violations: string[] = [];
      page.on("console", (message) => {
        if (/CSP:|Content Security Policy/.test(message.text()))
          violations.push(message.text());
      });
      await page.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (e) =>
          console.error(`CSP: ${e.violatedDirective} ${e.blockedURI}`),
        );
      });
      await page.goto(chemin);
      await page.waitForLoadState("networkidle");
      expect(violations).toEqual([]);
    });
  }

  test("un script de /_next/static porte aussi les en-têtes", async ({
    request,
  }) => {
    // Servi sans passer par proxy.ts : seuls les en-têtes de next.config.ts le couvrent.
    const accueil = await (await request.get("/")).text();
    const script = accueil.match(/\/_next\/static\/[^"']+\.js/)?.[0];
    expect(script, "un script de /_next/static dans la page").toBeTruthy();
    const entetes = (await request.get(script as string)).headers();
    for (const nom of ENTETES) expect(entetes[nom], nom).toBeTruthy();
  });
});
