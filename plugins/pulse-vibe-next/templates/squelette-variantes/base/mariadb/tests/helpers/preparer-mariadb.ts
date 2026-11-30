import type { RowDataPacket } from "mysql2/promise";
import { connecterServeurDeTest, PREFIXE_DES_BASES } from "./mariadb-de-test";

type NomDeLigne = RowDataPacket & { nom: string };

/** Retire les bases des tests (tests_1, tests_2…) : elles repartent des migrations du dossier drizzle/. */
async function retirerBasesDeTest(): Promise<void> {
  const serveur = await connecterServeurDeTest();
  try {
    const [lignes] = await serveur.query<NomDeLigne[]>(
      "select schema_name as nom from information_schema.schemata",
    );
    for (const { nom } of lignes) {
      if (nom.startsWith(PREFIXE_DES_BASES))
        await serveur.query(`drop database \`${nom}\``);
    }
  } finally {
    await serveur.end();
  }
}

/** Avant les tests (vitest.config.ts, globalSetup) : le serveur répond, les bases d'un lancement précédent partent ; après : les siennes aussi. */
export default async function preparer(): Promise<() => Promise<void>> {
  await retirerBasesDeTest();
  return retirerBasesDeTest;
}
