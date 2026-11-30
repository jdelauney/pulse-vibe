import { describe, expect, it, vi } from "vitest";
import { migrationsEnAttente, migrer } from "../scripts/migrer.mjs";

const ADRESSE = "mysql://app:secret@base.exemple.org:3306/app";
const JOURNAL = [
  { tag: "0000_debut", when: 1000 },
  { tag: "0001_factures", when: 2000 },
];

/** Tout ce que migrer() a écrit dans le journal de construction. */
const journalDe = (d: ReturnType<typeof dependances>) =>
  d.dire.mock.calls.map(([message]) => String(message)).join("\n");

function dependances(
  env: Record<string, string>,
  derniere: string | null,
  options: { vercel?: boolean; enLigne?: boolean } = {},
) {
  return {
    env,
    journal: JOURNAL,
    lireDerniere: vi.fn(async () => derniere),
    appliquerMigrations: vi.fn(),
    dire: vi.fn(),
    vercel: false,
    enLigne: false,
    ...options,
  };
}

describe("Migrations avant construction (MariaDB)", () => {
  it("en attente : celles plus récentes que la dernière appliquée", () => {
    expect(migrationsEnAttente(JOURNAL, null)).toEqual(JOURNAL);
    expect(migrationsEnAttente(JOURNAL, "1000")).toEqual([JOURNAL[1]]);
    expect(migrationsEnAttente(JOURNAL, "2000")).toEqual([]);
  });

  it("hors mise en ligne : rien n'est lancé", async () => {
    const d = dependances({}, null);
    expect(await migrer(d)).toBe("hors-ligne");
    expect(d.appliquerMigrations).not.toHaveBeenCalled();
  });

  it("Vercel, production : migrations appliquées sur DATABASE_URL", async () => {
    const d = dependances(
      { VERCEL: "1", VERCEL_ENV: "production", DATABASE_URL: ADRESSE },
      "1000",
      { vercel: true },
    );
    expect(await migrer(d)).toBe("applique");
    expect(d.appliquerMigrations).toHaveBeenCalledWith(ADRESSE);
    expect(journalDe(d)).toMatch(/sauvegarde automatique du service/);
  });

  it("Vercel, prévisualisation : la base n'est jamais migrée", async () => {
    const d = dependances(
      { VERCEL: "1", VERCEL_ENV: "preview", DATABASE_URL: ADRESSE },
      "1000",
      { vercel: true },
    );
    expect(await migrer(d)).toBe("ignore-previsualisation");
    expect(d.lireDerniere).not.toHaveBeenCalled();
    expect(d.appliquerMigrations).not.toHaveBeenCalled();
  });

  it("Vercel sans VERCEL_ENV : arrêt avec la marche à suivre", async () => {
    const d = dependances({ DATABASE_URL: ADRESSE }, null, { vercel: true });
    await expect(migrer(d)).rejects.toThrow(/VERCEL_ENV manque/);
  });

  it("serveur : PULSE_ENV=production obligatoire", async () => {
    const d = dependances({ DATABASE_URL: ADRESSE }, null, { enLigne: true });
    await expect(migrer(d)).rejects.toThrow(/PULSE_ENV manque/);
    const e = dependances({ DATABASE_URL: ADRESSE, PULSE_ENV: "dev" }, null, {
      enLigne: true,
    });
    await expect(migrer(e)).rejects.toThrow(/seule la production existe/);
  });

  it("serveur sans DATABASE_URL : arrêt", async () => {
    const d = dependances({ PULSE_ENV: "production" }, null, { enLigne: true });
    await expect(migrer(d)).rejects.toThrow(/DATABASE_URL/);
  });

  it("serveur : copie mariadb-dump faite juste avant, puis migrations", async () => {
    const d = dependances(
      {
        PULSE_ENV: "production",
        DATABASE_URL: ADRESSE,
        PULSE_SAUVEGARDE: "mariadb-dump",
      },
      "1000",
      { enLigne: true },
    );
    expect(await migrer(d)).toBe("applique");
    expect(journalDe(d)).toMatch(/mariadb-dump/);
    expect(d.appliquerMigrations).toHaveBeenCalledWith(ADRESSE);
  });

  it("base à jour, ou jamais migrée", async () => {
    const aJour = dependances(
      { PULSE_ENV: "production", DATABASE_URL: ADRESSE },
      "2000",
      { enLigne: true },
    );
    expect(await migrer(aJour)).toBe("a-jour");
    expect(aJour.appliquerMigrations).not.toHaveBeenCalled();
    const neuve = dependances(
      { PULSE_ENV: "production", DATABASE_URL: ADRESSE },
      null,
      { enLigne: true },
    );
    expect(await migrer(neuve)).toBe("applique");
    expect(journalDe(neuve)).toMatch(/jamais migrée/);
  });
});
