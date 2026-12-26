
### Unitaires (Vitest)

<!-- fichier: src/core/compte/__tests__/administration.rules.test.ts -->
```ts
// src/core/compte/__tests__/administration.rules.test.ts
import { describe, expect, it } from "vitest";
import { estAdministrateur } from "../administration.rules";

const LISTE = "camille@exemple.fr, Leo@Exemple.fr";

describe("estAdministrateur", () => {
  it("US-XXX-1 – une adresse de la liste, vérifiée, administre le site", () => {
    expect(
      estAdministrateur(
        { email: "camille@exemple.fr", emailVerified: true },
        LISTE,
      ),
    ).toBe(true);
    expect(
      estAdministrateur(
        { email: "leo@exemple.fr", emailVerified: true },
        LISTE,
      ),
    ).toBe(true);
  });

  it("US-XXX-2 – une adresse de la liste, pas encore vérifiée, n'administre pas le site", () => {
    expect(
      estAdministrateur(
        { email: "camille@exemple.fr", emailVerified: false },
        LISTE,
      ),
    ).toBe(false);
  });

  it("une adresse hors de la liste, ou une liste vide, n'administre pas le site", () => {
    const verifiee = { email: "zoe@exemple.fr", emailVerified: true };
    expect(estAdministrateur(verifiee, LISTE)).toBe(false);
    expect(estAdministrateur(verifiee, undefined)).toBe(false);
    expect(estAdministrateur(verifiee, "")).toBe(false);
    expect(estAdministrateur({ email: "", emailVerified: true }, ",")).toBe(
      false,
    );
  });

  it("une adresse qui contient celle de la liste ne suffit pas", () => {
    expect(
      estAdministrateur(
        { email: "camille@exemple.fr.pirate.fr", emailVerified: true },
        LISTE,
      ),
    ).toBe(false);
  });
});
```

<!-- fichier: src/lib/__tests__/action-admin.test.ts -->
```ts
// src/lib/__tests__/action-admin.test.ts
import { getAuth } from "@src/adapters/auth/auth.adapter";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { actionAdmin, MESSAGE_RESERVE_ADMINISTRATION } from "../safe-action";

vi.mock("@src/lib/logger", () => ({
  logger: { error: vi.fn(), info: vi.fn() },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@src/config/env", () => ({
  env: { ADMIN_EMAILS: "camille@exemple.fr" },
}));
// vi.mock est remonté en tête du fichier : la fonction simulée naît avec lui (vi.hoisted).
const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@src/adapters/auth/auth.adapter", () => ({
  enTetesDeSession: async () => new Headers(),
  getAuth: vi.fn(() => ({ api: { getSession } })),
}));

const session = (email: string, emailVerified = true) => ({
  user: { id: "u1", name: "Camille", email, emailVerified },
});

const qui = actionAdmin
  .metadata({ nom: "qui" })
  .action(async ({ ctx }) => ctx.utilisateur.email);

describe("actionAdmin", () => {
  beforeEach(() => {
    getSession.mockReset();
    vi.mocked(getAuth).mockClear();
  });

  it("une adresse vérifiée de la liste lance l'action", async () => {
    getSession.mockResolvedValue(session("camille@exemple.fr"));
    expect((await qui()).data).toBe("camille@exemple.fr");
  });

  it("US-XXX-3 – Léo, connecté sans être dans la liste, ne lance pas l'action", async () => {
    getSession.mockResolvedValue(session("leo@exemple.fr"));
    expect((await qui()).serverError).toBe(MESSAGE_RESERVE_ADMINISTRATION);
  });

  it("une adresse de la liste pas encore vérifiée ne lance pas l'action", async () => {
    getSession.mockResolvedValue(session("camille@exemple.fr", false));
    expect((await qui()).serverError).toBe(MESSAGE_RESERVE_ADMINISTRATION);
  });

  it("sans session : « Connexion requise »", async () => {
    getSession.mockResolvedValue(null);
    expect((await qui()).serverError).toBe("Connexion requise");
  });
});
```

### Bout en bout (Playwright)

Avant de lancer : mettre l'adresse de test `admin@pulse-e2e.test` dans `ADMIN_EMAILS` de `.env.local` (jamais en production) et lancer Mailpit (recette `envoi-email`).

<!-- fichier: e2e/aides/admin.ts -->
```ts
// e2e/aides/admin.ts
import { expect, type Page } from "@playwright/test";
import { champ, MOT_DE_PASSE_DE_TEST } from "./connexion";
import { emailPour, premierLien } from "./mailpit";

/** Adresse du compte d'administration des tests : domaine réservé aux essais, à mettre dans ADMIN_EMAILS de .env.local. */
export const ADRESSE_ADMIN_DE_TEST = "admin@pulse-e2e.test";

/** Essaie de se connecter ; rend vrai si « Mon compte » s'ouvre. */
async function essayerConnexion(page: Page) {
  await page.goto("/connexion");
  await champ(page, "Adresse e-mail").fill(ADRESSE_ADMIN_DE_TEST);
  await champ(page, "Mot de passe").fill(MOT_DE_PASSE_DE_TEST);
  await page.getByRole("button", { name: "Se connecter" }).click();
  return page
    .waitForURL(/\/compte$/, { timeout: 5_000 })
    .then(() => true)
    .catch(() => false);
}

/** Connecte le compte d'administration des tests ; le crée et confirme son adresse la première fois. */
export async function connecterAdmin(page: Page) {
  if (await essayerConnexion(page)) return;
  await page.goto("/inscription");
  await champ(page, "Nom").fill("Administration");
  await champ(page, "Adresse e-mail").fill(ADRESSE_ADMIN_DE_TEST);
  await champ(page, "Mot de passe (8 caractères au moins)").fill(
    MOT_DE_PASSE_DE_TEST,
  );
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText(/Ouvrez l'e-mail/)).toBeVisible();
  const email = await emailPour(
    ADRESSE_ADMIN_DE_TEST,
    "Confirmez votre adresse e-mail",
  );
  await page.goto(premierLien(email.Text));
  await expect(
    page.getByText("Adresse vérifiée, vous pouvez vous connecter."),
  ).toBeVisible();
  expect(await essayerConnexion(page)).toBe(true);
}
```

<!-- fichier: e2e/admin.spec.ts -->
```ts
// e2e/admin.spec.ts
import { expect, test } from "@playwright/test";
import { connecterAdmin } from "./aides/admin";
import { connecterNouvelUtilisateur } from "./aides/connexion";

// Un seul compte d'administration pour tous les tests : sa création, la première fois, ne se fait qu'une fois.
test.describe.configure({ mode: "serial" });

test.describe("Administration", () => {
  test("le compte d'administration ouvre /admin", async ({ page }) => {
    await connecterAdmin(page);
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", { name: "Administration" }),
    ).toBeVisible();
    await expect(page.getByText(/vous administrez le site/)).toBeVisible();
  });

  test("US-XXX-4 – Léo n'ouvre pas la page d'administration", async ({
    page,
  }) => {
    await connecterNouvelUtilisateur(page, "Léo Bernard");
    await page.goto("/admin");
    await expect(page.getByText(/vous administrez le site/)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Administration" }),
    ).toHaveCount(0);
  });
});
```

