import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// Charge .env comme Next.js le fait.
loadEnvConfig(process.cwd());

// En local : DATABASE_URL de .env (MariaDB dans Docker). En ligne : celle saisie chez l'hébergeur.
const adresse = process.env.DATABASE_URL;
if (!adresse) {
  throw new Error(
    "DATABASE_URL manque dans .env (adresse de la base de développement : voir .env.example).",
  );
}

export default defineConfig({
  dialect: "mysql",
  // Chaque domaine range ses tables dans src/db/<domaine>/<sujet>.table.ts.
  schema: "./src/db/*/*.table.ts",
  out: "./drizzle",
  dbCredentials: { url: adresse },
  strict: true,
  verbose: true,
});
