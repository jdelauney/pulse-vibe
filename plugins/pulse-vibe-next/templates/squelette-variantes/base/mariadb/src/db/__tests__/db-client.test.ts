import { FabriqueDeBase } from "@src/db/db-client";
import { MySql2Database } from "drizzle-orm/mysql2";
import { describe, expect, it } from "vitest";

// Le pool se connecte à la première requête : ce test n'ouvre aucune connexion.
describe("Client de la base", () => {
  it("adresse MariaDB : pilote mysql2", () => {
    const db = new FabriqueDeBase("mysql://app:app@127.0.0.1:3306/app").creer();
    expect(db).toBeInstanceOf(MySql2Database);
  });
});
