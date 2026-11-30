// Migrations de la base MariaDB (ou MySQL), lancées avant chaque construction en ligne.
//
//   node scripts/migrer.mjs --vercel      chez Vercel (vercel.json : buildCommand)
//   node scripts/migrer.mjs --en-ligne    sur un serveur (scripts/deployer.sh, ou npm run mise-en-ligne)
//
// - Sans l'un des deux drapeaux : rien (en local, npm run db:migrate sur la base de .env).
// - La base : DATABASE_URL, saisie chez l'hébergeur (Vercel : en Production ; serveur : fichier .env).
// - Vercel : seule la production migre. Une prévisualisation ne migre jamais la base : ses migrations sont sautées,
//   avec un message, et la construction continue (jamais d'arrêt en Preview).
// - Serveur : PULSE_ENV=production ; seule la production existe.
// - Sauvegarde : sur un serveur, la mise en ligne copie la base juste avant (mariadb-dump, PULSE_SAUVEGARDE) ; chez
//   Vercel, la copie vient du service de la base (ses sauvegardes automatiques) : un message le rappelle.
// Un échec arrête la construction : la version en ligne reste celle d'avant.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const JOURNAL = "drizzle/meta/_journal.json";

/** Migrations du dossier drizzle/ : [{ tag, when }] (vide sans migration). */
export function lireJournal(chemin = JOURNAL) {
  if (!existsSync(chemin)) return [];
  return JSON.parse(readFileSync(chemin, "utf8")).entries ?? [];
}

/** Migrations à appliquer, avec la règle de drizzle-orm : `when` plus récent que la dernière appliquée. */
export function migrationsEnAttente(journal, derniereAppliquee) {
  return journal.filter(
    (m) => derniereAppliquee === null || Number(derniereAppliquee) < m.when,
  );
}

const DERNIERE_MIGRATION =
  "select created_at from __drizzle_migrations order by created_at desc limit 1";

/** Date (created_at) de la dernière migration appliquée, ou null (base neuve). */
async function derniereAppliquee(adresse) {
  const { createConnection } = await import("mysql2/promise");
  const connexion = await createConnection({ uri: adresse });
  try {
    const [lignes] = await connexion.query(DERNIERE_MIGRATION);
    return lignes[0]?.created_at ?? null;
  } catch (erreur) {
    // La table du journal n'existe pas encore : la base n'a reçu aucune migration.
    if (erreur?.code === "ER_NO_SUCH_TABLE") return null;
    throw erreur;
  } finally {
    await connexion.end();
  }
}

function appliquer(adresse) {
  const r = spawnSync("npx", ["drizzle-kit", "migrate"], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, DATABASE_URL: adresse },
  });
  if (r.status !== 0) throw new Error("drizzle-kit migrate a échoué");
}

/**
 * Déroulé complet ; les accès extérieurs sont injectables pour les tests.
 * @param {{
 *   env?: Record<string, string | undefined>;
 *   journal?: { tag: string; when: number }[];
 *   lireDerniere?: (adresse: string) => Promise<string | number | null>;
 *   appliquerMigrations?: (adresse: string) => void;
 *   dire?: (message: string) => void;
 *   vercel?: boolean;
 *   enLigne?: boolean;
 * }} [options]
 */
export async function migrer({
  env = process.env,
  journal = lireJournal(),
  lireDerniere = derniereAppliquee,
  appliquerMigrations = appliquer,
  dire = console.log,
  vercel = process.argv.includes("--vercel"),
  enLigne = process.argv.includes("--en-ligne"),
} = {}) {
  const surVercel = vercel || env.VERCEL === "1";
  if (!surVercel && !enLigne) {
    dire(
      "Hors mise en ligne : migrations non lancées (en local : npm run db:migrate).",
    );
    return "hors-ligne";
  }
  if (!journal.length) {
    dire("Aucune migration dans drizzle/ : rien à appliquer.");
    return "rien";
  }
  if (vercel && !env.VERCEL_ENV) {
    throw new Error(
      "VERCEL_ENV manque : activez l'accès aux variables système de Vercel (Settings → Environment Variables → cochez « Enable access to System Environment Variables »)",
    );
  }
  if (surVercel && env.VERCEL_ENV !== "production") {
    dire(
      "Prévisualisation : migrations non appliquées. Une prévisualisation ne migre jamais la base MariaDB. La construction continue ; ses pages qui ont besoin des nouvelles migrations peuvent afficher des erreurs.",
    );
    return "ignore-previsualisation";
  }
  if (!surVercel && env.PULSE_ENV !== "production") {
    throw new Error(
      env.PULSE_ENV
        ? `PULSE_ENV vaut « ${env.PULSE_ENV} » : chez cet hébergeur, seule la production existe (PULSE_ENV=production)`
        : "PULSE_ENV manque : saisissez PULSE_ENV=production chez l'hébergeur (docs/technical.md, « Mise en place »)",
    );
  }
  const adresse = env.DATABASE_URL;
  if (!adresse) {
    throw new Error(
      "la base de production manque (DATABASE_URL) : saisissez son adresse chez l'hébergeur (docs/technical.md, « Mise en place »)",
    );
  }
  const derniere = await lireDerniere(adresse);
  const enAttente = migrationsEnAttente(journal, derniere);
  if (!enAttente.length) {
    dire("Base à jour : aucune migration à appliquer.");
    return "a-jour";
  }
  dire(`Migrations à appliquer : ${enAttente.map((m) => m.tag).join(", ")}`);
  if (derniere === null) {
    dire("Base jamais migrée : rien à sauvegarder.");
  } else if (env.PULSE_SAUVEGARDE === "mariadb-dump") {
    dire(
      "Copie de la base faite juste avant la mise en ligne (mariadb-dump, dossier sauvegardes/ du serveur).",
    );
  } else {
    dire(
      "Pas de copie de la base par Pulse avant cette migration : la sauvegarde automatique du service de la base sert au retour arrière (docs/technical.md, « Retour arrière »).",
    );
  }
  appliquerMigrations(adresse);
  dire("Migrations appliquées.");
  return "applique";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  migrer().catch((erreur) => {
    console.error(
      `❌ Migrations : ${erreur.message}. La version en ligne reste celle d'avant.`,
    );
    process.exit(1);
  });
}
