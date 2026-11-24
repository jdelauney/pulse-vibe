import { existsSync } from "node:fs";
import { type Db, FabriqueDeBase } from "@src/db/db-client";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import {
  ADRESSE_SERVEUR_DE_TEST,
  connecterServeurDeTest,
  PREFIXE_DES_BASES,
} from "./mariadb-de-test";

const DOSSIER_MIGRATIONS = "./drizzle";
const TABLE_DES_MIGRATIONS = "__drizzle_migrations";

// Une base par processus de test : deux fichiers de tests lancés en même temps ne se gênent pas.
const NOM = `${PREFIXE_DES_BASES}${process.env.VITEST_POOL_ID ?? "1"}`;
let creee: Promise<void> | undefined;

async function creerLaBase(): Promise<void> {
  const serveur = await connecterServeurDeTest();
  try {
    await serveur.query(`create database if not exists \`${NOM}\``);
  } finally {
    await serveur.end();
  }
}

/** Vide toutes les tables, sauf le journal des migrations (contraintes de clés étrangères suspendues le temps de vider). */
async function vider(db: Db): Promise<void> {
  const [lignes] = await db.execute(
    sql`select table_name as nom from information_schema.tables where table_schema = ${NOM} and table_type = 'BASE TABLE' and table_name <> ${TABLE_DES_MIGRATIONS}`,
  );
  const tables = (lignes as unknown as { nom: string }[]).map((t) => t.nom);
  if (!tables.length) return;
  // Une transaction garde la même connexion : la suspension des contraintes vaut pour toutes les suppressions.
  await db.transaction(async (tx) => {
    await tx.execute(sql`set foreign_key_checks = 0`);
    for (const nom of tables)
      await tx.execute(sql`delete from ${sql.identifier(nom)}`);
    await tx.execute(sql`set foreign_key_checks = 1`);
  });
}

/**
 * Base MariaDB vide, avec toutes les migrations du dossier drizzle/ appliquées, ouverte par le client de l'application :
 * la même à chaque appel du processus, vidée à chaque fois (plus rapide qu'une base neuve). Demande le serveur des
 * tests (npm run db:up).
 */
export async function creerBaseDeTest(): Promise<{
  db: Db;
  fermer: () => Promise<void>;
}> {
  creee ??= creerLaBase();
  await creee;
  const adresse = new URL(ADRESSE_SERVEUR_DE_TEST);
  adresse.pathname = `/${NOM}`;
  const db = new FabriqueDeBase(adresse.toString()).creer();
  if (existsSync(`${DOSSIER_MIGRATIONS}/meta/_journal.json`)) {
    await migrate(db, { migrationsFolder: DOSSIER_MIGRATIONS });
  }
  await vider(db);
  return { db, fermer: () => db.$client.end() };
}
