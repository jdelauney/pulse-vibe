// Contrôles de sécurité du code (scripts/controles-securite.js, appliqués en fin de tour et par pulse-aidd defauts).
// Une règle = un code de REGLES() ; un exemple = { fichier, contenu } (un projet vide autour : réglages par défaut).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { constats, REGLES } = require("../../scripts/controles-securite");

const regles = () => REGLES();
const racine = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-next-regles-"));
process.on("exit", () => fs.rmSync(racine, { recursive: true, force: true }));

const declenchees = ({ fichier, contenu }) => [...new Set(constats(racine, fichier, contenu).map((c) => c.code))];

const route = "app/api/notes/route.ts";
const action = "src/features/notes/actions/creer.action.ts";
const exemples = {
  "action-sans-client": {
    declenche: { fichier: action, contenu: '"use server";\nexport async function creer(titre: string) {}\n' },
    passe: { fichier: action, contenu: '"use server";\nexport const creer = actionConnectee.inputSchema(s).action(f);\n' },
  },
  "route-sans-origine": {
    declenche: { fichier: route, contenu: "export async function POST(requete: Request) {}\n" },
    passe: { fichier: route, contenu: 'export async function POST(requete: Request) {\n  if (requete.headers.get("origin") !== ORIGINE) return refus();\n}\n' },
  },
  "get-qui-ecrit": {
    declenche: { fichier: route, contenu: "export async function GET() {\n  await db.delete(note);\n}\n" },
    passe: { fichier: route, contenu: "export async function GET() {\n  return ok(await db.select().from(note));\n}\n" },
  },
  "sql-brut": {
    declenche: { fichier: "src/db/notes.repository.ts", contenu: "db.execute(sql.raw(filtre));\n" },
    passe: { fichier: "src/db/notes.repository.ts", contenu: 'db.execute(sql.raw("select 1"));\n' },
  },
  "corps-sans-borne": {
    declenche: { fichier: route, contenu: "const donnees = await requete.json();\n" },
    passe: { fichier: route, contenu: "const donnees = await lireCorpsBorne(requete, 10_000);\n" },
  },
  "redirection-ouverte": {
    declenche: { fichier: "app/connexion/page.tsx", contenu: 'redirect(searchParams.get("retour") ?? "/");\n' },
    passe: { fichier: "app/connexion/page.tsx", contenu: 'redirect(cheminDeRetour(searchParams.get("retour")));\n' },
  },
  "secret-public": {
    declenche: { fichier: "src/config/env-public.ts", contenu: "const cle = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;\n" },
    passe: { fichier: "src/config/env-public.ts", contenu: "const cle = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;\n" },
  },
  "secret-compare": {
    declenche: { fichier: "app/api/cron/route.ts", contenu: "if (jeton === env.CRON_SECRET) return ok();\n" },
    passe: { fichier: "app/api/cron/route.ts", contenu: "if (secretEgal(jeton, env.CRON_SECRET)) return ok();\n" },
  },
  "configuration-ouverte": {
    declenche: { fichier: "next.config.ts", contenu: "const c = { poweredByHeader: false, productionBrowserSourceMaps: true };\n" },
    passe: { fichier: "next.config.ts", contenu: "const c = { poweredByHeader: false, productionBrowserSourceMaps: false };\n" },
  },
  "envoi-sans-limite": {
    declenche: { fichier: action, contenu: '"use server";\nexport const envoyer = actionPublique.action(async () => {\n  await getEnvoyeurEmail().envoyer(m);\n});\n' },
    passe: { fichier: action, contenu: '"use server";\nexport const envoyer = actionPublique.action(async () => {\n  await exigerLimite("contact", ip);\n  await getEnvoyeurEmail().envoyer(m);\n});\n' },
  },
  "html-brut": {
    declenche: { fichier: "src/features/notes/components/note.tsx", contenu: "<div dangerouslySetInnerHTML={{ __html: note.texte }} />\n" },
    passe: { fichier: "src/features/notes/components/note.tsx", contenu: "<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(note.texte) }} />\n" },
  },
  "erreur-exposee": {
    declenche: { fichier: route, contenu: "} catch (erreur) {\n  return Response.json({ message: erreur.message }, { status: 500 });\n}\n" },
    passe: { fichier: route, contenu: "} catch (erreur) {\n  return reponseErreur(erreur);\n}\n" },
  },
  "adresse-variable": {
    declenche: { fichier: "src/adapters/apercu/apercu.adapter.ts", contenu: "const reponse = await fetch(adresse);\n" },
    passe: { fichier: "src/adapters/apercu/apercu.adapter.ts", contenu: 'const reponse = await fetch("https://api.exemple.fr/v1/apercu");\n' },
  },
};

module.exports = { regles, declenchees, exemples };
