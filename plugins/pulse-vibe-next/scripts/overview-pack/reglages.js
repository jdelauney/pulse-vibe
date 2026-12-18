// Pulse Next.js – les réglages de l'application pour la visite (/pulse:overview) : les noms des variables
// d'environnement déclarées (src/config/env*.ts : blocs server, client, shared de createEnv) ou lues dans le code
// (process.env.NOM, env.NOM). Jamais une valeur, jamais un fichier .env* (le cœur ne les donne pas).
//
// Un réglage est « secret » si son nom le laisse penser (SECRET, KEY, TOKEN, PASSWORD, PRIVATE, DATABASE_URL, DSN),
// sauf NEXT_PUBLIC_* (visible par le navigateur) ; il est rattaché au service dont son nom porte le préfixe
// (RESEND_API_KEY → resend). Les variables posées par la plateforme (NODE_ENV, VERCEL*, NEXT_RUNTIME…) sont laissées
// de côté, comme celles des fichiers de test.
//
// Module : lireReglages(fichiers, { lire }) → elements (type « reglage »), SERVICES_PREFIXES.
"use strict";

const PLATEFORME = /^(NODE_ENV|NEXT_RUNTIME|NEXT_PHASE|SKIP_ENV_VALIDATION|CI|PORT|VERCEL(_.*)?|PULSE_ENV)$/;
const SECRET = /(SECRET|KEY|TOKEN|PASSWORD|PASSWD|PRIVATE|DATABASE_URL|DSN)/;
const SERVICES_PREFIXES = [
  [/^RESEND_/, "resend"], [/^BREVO_/, "brevo"], [/^SENDGRID_/, "sendgrid"], [/^POSTMARK_/, "postmark"], [/^SMTP_/, "smtp"],
  [/^(NEXT_PUBLIC_)?STRIPE_/, "stripe"], [/^(AWS_|S3_)/, "s3"], [/^BLOB_/, "vercel-blob"], [/^(NEON_|DATABASE_URL)/, "base"],
  [/^UPSTASH_/, "upstash"], [/^(NEXT_PUBLIC_)?SENTRY_/, "sentry"], [/^(NEXT_PUBLIC_)?POSTHOG_/, "posthog"], [/^TWILIO_/, "twilio"],
  [/^OPENAI_/, "openai"], [/^ANTHROPIC_/, "anthropic"], [/^BETTER_AUTH_/, "connexion"],
];
const CODE = /\.(ts|tsx|js|jsx|mjs|mts)$/;
const TEST = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[a-z]+$/;
const DECLARATIONS = /^src\/(config\/)?env[^/]*\.(ts|mjs|js)$/;
const SOURCES_MAX = 5;

/** Les noms déclarés dans un fichier env (clés en majuscules des blocs server, client, shared) avec leur ligne. */
function declarations(texte) {
  const res = [];
  const lignes = texte.split(/\r?\n/);
  let bloc = 0;
  let profondeur = 0;
  lignes.forEach((l, i) => {
    if (!bloc && /^\s*(server|client|shared)\s*:\s*\{/.test(l)) {
      bloc = 1;
      profondeur = 0;
    }
    if (bloc) {
      const m = /^\s+([A-Z][A-Z0-9_]+)\s*:/.exec(l);
      if (m && profondeur === 1) {
        // Facultatif si la déclaration (jusqu'à la clé suivante) dit .optional() ou .default(.
        let fin = i + 1;
        while (fin < lignes.length && !/^\s+[A-Z][A-Z0-9_]+\s*:|^\s*\}/.test(lignes[fin])) fin++;
        const corps = lignes.slice(i, fin).join(" ");
        res.push({ nom: m[1], ligne: i + 1, facultatif: /\.optional\(|\.default\(/.test(corps), public: /^\s*client|NEXT_PUBLIC_/.test(m[1]) });
      }
      profondeur += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length;
      if (profondeur <= 0) bloc = 0;
    }
  });
  return res;
}

function lireReglages(fichiers, { lire }) {
  const parNom = new Map();
  const noter = (nom, source, plus = {}) => {
    if (PLATEFORME.test(nom)) return;
    if (!parNom.has(nom)) parNom.set(nom, { sources: [], declare: false, facultatif: false });
    const r = parNom.get(nom);
    if (r.sources.length < SOURCES_MAX && !r.sources.some((s) => s.chemin === source.chemin && s.ligne === source.ligne)) r.sources.push(source);
    Object.assign(r, plus);
  };
  for (const f of fichiers) {
    if (!f.startsWith("src/") || !CODE.test(f) || TEST.test(f)) continue;
    const texte = lire(f);
    if (!texte) continue;
    if (DECLARATIONS.test(f)) for (const d of declarations(texte)) noter(d.nom, { chemin: f, ligne: d.ligne, extrait: d.nom }, { declare: true, facultatif: d.facultatif });
    texte.split(/\r?\n/).forEach((l, i) => {
      for (const m of l.matchAll(/\b(?:process\.)?env\.([A-Z][A-Z0-9_]+)\b/g)) noter(m[1], { chemin: f, ligne: i + 1, extrait: m[0] });
    });
  }
  return [...parNom].sort(([a], [b]) => a.localeCompare(b)).map(([nom, r]) => {
    const service = (SERVICES_PREFIXES.find(([re]) => re.test(nom)) || [])[1];
    return {
      id: `reglage:${nom}`,
      type: "reglage",
      titre: nom,
      niveau: "repere",
      // La déclaration d'abord, puis les lectures.
      sources: r.sources.slice().sort((x, y) => (DECLARATIONS.test(y.chemin) ? 1 : 0) - (DECLARATIONS.test(x.chemin) ? 1 : 0)),
      details: {
        secret: (SECRET.test(nom) && !/^NEXT_PUBLIC_/.test(nom)) || undefined,
        public: /^NEXT_PUBLIC_/.test(nom) || undefined,
        facultatif: r.facultatif || undefined,
        declare: r.declare || undefined,
        service,
      },
    };
  });
}

module.exports = { lireReglages, declarations, SERVICES_PREFIXES };
