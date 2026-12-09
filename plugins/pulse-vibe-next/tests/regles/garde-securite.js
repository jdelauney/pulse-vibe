// Contrôles de sécurité avant une écriture (scripts/garde-securite.js, appelés par scripts/garde.js du pack).
// Une règle = un code de REGLES ; un exemple = { fichier, avant, apres } (contenu du fichier avant et après l'écriture).
"use strict";

const { controler, REGLES } = require("../../scripts/garde-securite");

const regles = () => REGLES.map((r) => r.code);
const declenchees = ({ fichier, avant, apres }) => {
  const d = controler(fichier, avant, apres);
  return d ? REGLES.filter((r) => r.concerne(fichier) && r.trouver(avant, apres)).map((r) => r.code) : [];
};

const DOCKER = "FROM node:22\nCOPY package*.json ./\nRUN npm ci --no-audit --no-fund\n";
const CSP = 'const scripts = [\n  "\'self\'",\n  ...(enDeveloppement ? ["\'unsafe-eval\'"] : []),\n];\n';
const HSTS = 'const entetes = [{ key: "Strict-Transport-Security", value: "max-age=63072000" }];\n';

const exemples = {
  "npm-ci-remplace": {
    declenche: { fichier: "Dockerfile", avant: DOCKER, apres: DOCKER.replace("npm ci", "npm install") },
    passe: { fichier: "Dockerfile", avant: DOCKER, apres: `${DOCKER}RUN npm install --package-lock-only\n` },
  },
  "hsts-elargi": {
    declenche: { fichier: "next.config.ts", avant: HSTS, apres: HSTS.replace("max-age=63072000", "max-age=63072000; includeSubDomains") },
    passe: { fichier: "next.config.ts", avant: HSTS, apres: `${HSTS}// includeSubDomains : proposé à la mise en ligne\n` },
  },
  "eval-en-ligne": {
    declenche: { fichier: "next.config.ts", avant: CSP, apres: CSP.replace('"\'self\'",', '"\'self\'",\n  "\'unsafe-eval\'",') },
    passe: { fichier: "next.config.ts", avant: CSP, apres: CSP.replace('"\'self\'",', '"\'self\'",\n  "https://js.stripe.com",') },
  },
  "secret-public": {
    declenche: { fichier: "src/config/env-public.ts", avant: "client: {\n},\n", apres: "client: {\n  NEXT_PUBLIC_STRIPE_SECRET_KEY: z.string(),\n},\n" },
    passe: { fichier: "src/config/env-public.ts", avant: "client: {\n},\n", apres: "client: {\n  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string(),\n},\n" },
  },
};

module.exports = { regles, declenchees, exemples };
