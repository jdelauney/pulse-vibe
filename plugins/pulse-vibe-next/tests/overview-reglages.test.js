// Tests des réglages de la visite (scripts/overview-pack/reglages.js) : noms déclarés ou lus dans le code, jamais une
// valeur ; secret, public, facultatif ; service rattaché par préfixe ; variables de la plateforme et tests écartés.
// Lancer : node --test plugins/pulse-vibe-next/tests/overview-reglages.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const { lireReglages } = require(path.join(__dirname, "..", "scripts", "overview-pack", "reglages.js"));

const FICHIERS = {
  "src/config/env.ts": [
    "export const env = createEnv({",
    "  server: {",
    "    RESEND_API_KEY: z.string(),",
    "    DATABASE_URL: z.url(),",
    "    LIMITE: z.coerce.number().default(3),",
    "    COULEUR: z",
    "      .string()",
    "      .optional(),",
    "  },",
    "  client: {",
    "    NEXT_PUBLIC_SITE_NAME: z.string(),",
    "  },",
    "});",
  ].join("\n"),
  "src/adapters/email/resend.ts": "const cle = env.RESEND_API_KEY;\nif (process.env.NODE_ENV === 'production') {}\n",
  "src/lib/x.ts": "const v = process.env.MON_REGLAGE ?? 'x';\n",
  "src/lib/__tests__/x.test.ts": "process.env.ESSAI_SEULEMENT = '1';\n",
  ".env": "RESEND_API_KEY=re_valeur_secrete\n",
};

test("réglages : noms déclarés et lus, secret, public, facultatif, service ; plateforme, tests et .env écartés", () => {
  const lus = [];
  const r = lireReglages(Object.keys(FICHIERS), { lire: (f) => (lus.push(f), FICHIERS[f]) });
  const par = new Map(r.map((e) => [e.titre, e]));
  assert.deepStrictEqual([...par.keys()], ["COULEUR", "DATABASE_URL", "LIMITE", "MON_REGLAGE", "NEXT_PUBLIC_SITE_NAME", "RESEND_API_KEY"]);
  const cle = par.get("RESEND_API_KEY");
  assert.strictEqual(cle.type, "reglage");
  assert.strictEqual(cle.details.secret, true);
  assert.strictEqual(cle.details.service, "resend");
  assert.deepStrictEqual(cle.sources.map((s) => s.chemin), ["src/config/env.ts", "src/adapters/email/resend.ts"], "la déclaration d'abord");
  assert.strictEqual(par.get("DATABASE_URL").details.service, "base");
  assert.strictEqual(par.get("DATABASE_URL").details.secret, true);
  assert.strictEqual(par.get("LIMITE").details.facultatif, true, ".default(");
  assert.strictEqual(par.get("COULEUR").details.facultatif, true, ".optional() sur une ligne suivante");
  assert.strictEqual(par.get("NEXT_PUBLIC_SITE_NAME").details.public, true);
  assert.strictEqual(par.get("NEXT_PUBLIC_SITE_NAME").details.secret, undefined);
  assert.strictEqual(par.get("MON_REGLAGE").details.declare, undefined, "lu sans être déclaré");
  assert.ok(!lus.includes(".env"), "un fichier .env n'est jamais lu");
  assert.ok(!JSON.stringify(r).includes("re_valeur_secrete"), "aucune valeur");
});
