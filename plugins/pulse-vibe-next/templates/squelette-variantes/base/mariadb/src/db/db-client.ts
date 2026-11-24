import "server-only";
import { env } from "@src/config/env";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import { createPool, type Pool } from "mysql2/promise";

// Type commun à l'application et aux tests (MariaDB dans Docker) : les repositories reçoivent la base en paramètre.
// Les tables s'importent directement depuis src/db/<domaine>/<sujet>.table.ts (pas d'objet schéma global).
export type Db = MySql2Database;

/**
 * Fabrique (patron Factory) : la base MariaDB (ou MySQL) de l'adresse, par le pilote mysql2.
 * Dates en UTC de bout en bout : celles envoyées par l'application (timezone « Z ») comme celles que la base calcule
 * (time_zone de chaque connexion), quel que soit le fuseau de l'ordinateur, du serveur ou du service de la base.
 * Un service qui exige une connexion chiffrée (TLS) se règle dans l'adresse : mysql://…/app?ssl={"rejectUnauthorized":true}
 */
export class FabriqueDeBase {
  constructor(private readonly adresse: string) {}

  creer(): Db & { $client: Pool } {
    const pool = createPool({ uri: this.adresse, timezone: "Z" });
    pool.pool.on("connection", (connexion) => {
      connexion.query("set time_zone = '+00:00'");
    });
    return drizzle({ client: pool });
  }
}

let db: Db | undefined;

/** La base de l'application, créée à la première demande (pas pendant la construction). */
export function getDb(): Db {
  if (!db) db = new FabriqueDeBase(env.DATABASE_URL).creer();
  return db;
}
