import { describe, expect, it } from "vitest";
import {
  constater,
  sansCommentaires,
  VERIFICATIONS,
} from "../motifs-securite.mjs";

const REGLAGES = {
  routesSansOrigine: { "app/api/stripe/route.ts": "signature Stripe" },
  appelsCouteux: ["getEnvoyeurEmail("],
};

function lignes(code: string, chemin: string, contenu: string): number[] {
  return constater([{ chemin, contenu }], REGLAGES)[code].map((c) => c.ligne);
}

// Pour chaque règle : un exemple qui la déclenche, et un exemple proche qui ne la déclenche pas.
const EXEMPLES: Record<
  string,
  { chemin: string; declenche: string; proche: string }
> = {
  "action-sans-client": {
    chemin: "src/features/notes/actions/creer.action.ts",
    declenche: `"use server";\nexport async function creer(titre: string) {}`,
    proche: `"use server";\nexport const creer = actionConnectee.inputSchema(s).action(f);`,
  },
  "route-sans-origine": {
    chemin: "app/api/notes/route.ts",
    declenche: "export async function POST(requete: Request) {}",
    proche: `export async function POST(requete: Request) {\n  if (requete.headers.get("origin") !== ORIGINE) return refus();\n}`,
  },
  "get-qui-ecrit": {
    chemin: "app/api/notes/route.ts",
    declenche:
      "export async function GET() {\n  await db.delete(note);\n  return ok();\n}",
    proche:
      "export async function GET() {\n  return ok(await db.select().from(note));\n}",
  },
  "sql-brut": {
    chemin: "src/db/notes.repository.ts",
    declenche: "db.execute(sql.raw(`select * from note where id = ${id}`));",
    proche: `db.execute(sql.raw("select 1"));`,
  },
  "corps-sans-borne": {
    chemin: "app/api/notes/route.ts",
    declenche: "const donnees = await requete.json();",
    proche: "const donnees = await lireCorpsBorne(requete, 10_000);",
  },
  "redirection-ouverte": {
    chemin: "app/connexion/page.tsx",
    declenche: `redirect(searchParams.get("retour") ?? "/");`,
    proche: `redirect(cheminDeRetour(searchParams.get("retour")));`,
  },
  "secret-public": {
    chemin: "src/config/env-public.ts",
    declenche: "const cle = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;",
    proche: "const cle = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;",
  },
  "secret-compare": {
    chemin: "app/api/cron/route.ts",
    declenche: "if (jeton === env.CRON_SECRET) return ok();",
    proche: "if (secretEgal(jeton, env.CRON_SECRET)) return ok();",
  },
  "configuration-ouverte": {
    chemin: "next.config.ts",
    declenche:
      "const c = { poweredByHeader: false, productionBrowserSourceMaps: true };",
    proche:
      "const c = { poweredByHeader: false, productionBrowserSourceMaps: false };",
  },
  "envoi-sans-limite": {
    chemin: "src/features/contact/actions/envoyer.action.ts",
    declenche: `"use server";\nexport const envoyer = actionPublique.action(async () => {\n  await getEnvoyeurEmail().envoyer(m);\n});`,
    proche: `"use server";\nexport const envoyer = actionPublique.action(async () => {\n  await exigerLimite("contact", ip);\n  await getEnvoyeurEmail().envoyer(m);\n});`,
  },
};

describe("motifs de sécurité", () => {
  it("chaque règle a ses deux exemples", () => {
    expect(Object.keys(EXEMPLES).sort()).toEqual(
      VERIFICATIONS.map((v) => v.code).sort(),
    );
  });

  it.each(Object.entries(EXEMPLES))(
    "%s : déclenchée par l'exemple, pas par l'exemple proche",
    (code, { chemin, declenche, proche }) => {
      expect(lignes(code, chemin, declenche)).not.toEqual([]);
      expect(lignes(code, chemin, proche)).toEqual([]);
    },
  );

  it("donne la ligne du constat", () => {
    expect(
      lignes(
        "corps-sans-borne",
        "app/api/notes/route.ts",
        "// lecture\nconst d = await requete.json();",
      ),
    ).toEqual([2]);
  });

  it("ignore le code en commentaire, et garde les adresses https://", () => {
    expect(
      lignes(
        "corps-sans-borne",
        "app/api/notes/route.ts",
        "/* await requete.json() */\n// await requete.text()",
      ),
    ).toEqual([]);
    expect(sansCommentaires(`const a = "https://exemple.fr"; // note`)).toBe(
      `const a = "https://exemple.fr";        `,
    );
  });

  it("laisse passer une route inscrite dans ROUTES_SANS_ORIGINE", () => {
    expect(
      lignes(
        "route-sans-origine",
        "app/api/stripe/route.ts",
        "export async function POST() {}",
      ),
    ).toEqual([]);
  });

  it("ne lit pas les tests", () => {
    expect(
      lignes(
        "sql-brut",
        "src/db/__tests__/notes.test.ts",
        "sql.raw(`${x}`)",
      ),
    ).toEqual([]);
  });
});
