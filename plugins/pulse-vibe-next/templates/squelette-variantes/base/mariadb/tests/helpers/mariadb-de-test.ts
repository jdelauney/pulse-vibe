import { type Connection, createConnection } from "mysql2/promise";

// Serveur MariaDB des tests : la base Docker de ce poste (npm run db:up), ou le service MariaDB de la CI. Le compte
// root y crée une base par processus de test (tests_1, tests_2…) ; la base « app » du développement reste intacte.
export const ADRESSE_SERVEUR_DE_TEST =
  process.env.TEST_DATABASE_URL ?? "mysql://root:mariadb@127.0.0.1:3306";
export const PREFIXE_DES_BASES = "tests_";

/** Une connexion au serveur des tests ; s'il ne répond pas, une erreur qui dit quoi faire. */
export async function connecterServeurDeTest(): Promise<Connection> {
  try {
    return await createConnection({
      uri: ADRESSE_SERVEUR_DE_TEST,
      timezone: "Z",
    });
  } catch (erreur) {
    const { host } = new URL(ADRESSE_SERVEUR_DE_TEST);
    throw new Error(
      `La base MariaDB des tests ne répond pas (${host}) : ouvrez Docker Desktop, lancez npm run db:up, puis relancez les tests.`,
      { cause: erreur },
    );
  }
}
