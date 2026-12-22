import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const FICHIERS_DE_TESTS = [
  "{app,src}/**/*.test.{ts,tsx}",
  "tests/**/*.test.ts",
];

// Sans base MariaDB (construction de l'image Docker, mise en ligne sur un serveur, construction chez Vercel) :
// TESTS_SANS_BASE=1 (ou VERCEL=1) saute les fichiers de tests qui utilisent la base (tests/helpers/base-de-test.ts).
// Ils passent sur ce poste (npm run db:up) et dans la CI du projet, qui a son service MariaDB.
const sansBase =
  process.env.TESTS_SANS_BASE === "1" || process.env.VERCEL === "1";
const testsDeLaBase = sansBase
  ? globSync(FICHIERS_DE_TESTS)
      .map((fichier) => fichier.replaceAll("\\", "/"))
      .filter((fichier) =>
        readFileSync(fichier, "utf8").includes("base-de-test"),
      )
  : [];
if (sansBase) {
  console.log(
    `Tests sans base MariaDB : ${testsDeLaBase.length} fichier(s) de tests de la base sauté(s) ; ils passent sur le poste et dans la CI.`,
  );
}

// Tests unitaires et d'intégration : dans les dossiers __tests__/ (app/, src/), aides dans tests/.
export default defineConfig({
  resolve: {
    alias: {
      "@app": fileURLToPath(new URL("./app", import.meta.url)),
      "@src": fileURLToPath(new URL("./src", import.meta.url)),
      // Le paquet server-only refuse d'être chargé hors du serveur React : neutre dans les tests.
      "server-only": fileURLToPath(
        new URL("./tests/helpers/server-only-vide.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    // pulse-aidd preuve demande le rapport de chaque test (variable PULSE_RAPPORT_TESTS) : il relie chaque critère à son test réussi.
    reporters: process.env.PULSE_RAPPORT_TESTS
      ? [
          ...configDefaults.reporters,
          ["json", { outputFile: process.env.PULSE_RAPPORT_TESTS }],
        ]
      : configDefaults.reporters,
    include: FICHIERS_DE_TESTS,
    exclude: [...configDefaults.exclude, ...testsDeLaBase],
    // Le serveur MariaDB des tests répond, sinon un message dit quoi faire ; ses bases de test repartent à zéro.
    globalSetup: sansBase ? [] : ["./tests/helpers/preparer-mariadb.ts"],
    // Les tests simulent env ; src/config/__tests__/env.test.ts rétablit la validation.
    env: { SKIP_ENV_VALIDATION: "1" },
    // Un test ou sa préparation peut démarrer une base : plusieurs secondes sur un ordinateur lent ou très occupé.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
