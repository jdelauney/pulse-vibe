import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { constater, VERIFICATIONS } from "./helpers/motifs-securite.mjs";

// Règles de sécurité lues dans le code du projet (tests/helpers/motifs-securite.mjs) : ce test échoue
// à chaque oubli, même quand personne ne relit. Chaque échec donne le fichier, la ligne et la règle.

// Routes qui écrivent sans vérifier l'origine de la requête, chacune avec sa raison.
// Une recette qui ajoute une telle route l'inscrit ici.
const ROUTES_SANS_ORIGINE: Record<string, string> = {
  "app/api/erreur-client/route.ts":
    "origine vérifiée dans src/lib/errors/erreur-client.ts",
};

// Appels qui envoient un e-mail ou coûtent à chaque usage : l'action qui les fait est limitée.
// Une recette qui ajoute un service payant inscrit ici son appel.
const APPELS_COUTEUX: string[] = ["getEnvoyeurEmail("];

const RACINES = ["app", "src", "proxy.ts", "next.config.ts"];
const IGNORES = new Set(["node_modules", ".next", "__tests__"]);

function fichiersDe(chemin: string): string[] {
  if (!existsSync(chemin)) return [];
  if (!statSync(chemin).isDirectory()) return [chemin];
  return readdirSync(chemin)
    .filter((nom) => !IGNORES.has(nom))
    .flatMap((nom) => fichiersDe(join(chemin, nom)));
}

const fichiers = RACINES.flatMap(fichiersDe).map((chemin) => ({
  chemin: relative(process.cwd(), chemin).split(sep).join("/"),
  contenu: readFileSync(chemin, "utf8"),
}));
const constats = constater(fichiers, {
  routesSansOrigine: ROUTES_SANS_ORIGINE,
  appelsCouteux: APPELS_COUTEUX,
});

describe("Sécurité du code", () => {
  it.each(VERIFICATIONS.map((v) => [v.code, v.message]))(
    "%s",
    (code, message) => {
      expect(
        constats[code].map((c) => `${c.chemin}:${c.ligne}`),
        message,
      ).toEqual([]);
    },
  );

  it("chaque route de ROUTES_SANS_ORIGINE existe encore", () => {
    expect(
      Object.keys(ROUTES_SANS_ORIGINE).filter((r) => !existsSync(r)),
      "Retirez de ROUTES_SANS_ORIGINE les routes supprimées.",
    ).toEqual([]);
  });
});
