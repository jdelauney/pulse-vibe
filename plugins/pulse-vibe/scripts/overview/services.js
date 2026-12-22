// Pulse – les services extérieurs de la visite (/pulse:overview), quel que soit le langage du projet. Trois traces :
//   - une bibliothèque connue dans un manifeste (package.json, Cargo.toml, requirements*.txt, pyproject.toml, Pipfile,
//     go.mod, composer.json, Gemfile, pom.xml, build.gradle, *.csproj, pubspec.yaml), où qu'il soit dans le projet ;
//   - une adresse en ligne écrite dans le code (https://api.github.com/…) : un domaine connu donne son service, un
//     autre domaine donne un service à son nom (hors adresses locales, d'exemple, de documentation et des registres de
//     paquets) ; un nom d'hôte seul entre guillemets compte s'il est celui d'un service connu ;
//   - un service connu cité dans « Services externes » de docs/technical.md (niveau « décrit »).
// Liste fermée pour les noms : un paquet inconnu ne devient pas un service (pas de devinette).
//
// Module : SERVICES ; servicesDe(dependances npm) (compatibilité) ; paquetsDesManifestes(fichiers, lire) → [{ chemin,
// ligne, extrait, ecosysteme, nom }] ; serviceDuPaquet(ecosysteme, nom) ; serviceDeLHote(hote) ; hotesDuTexte(texte) →
// [{ hote, ligne, extrait }] ; servicesCites(texte) → [service].
"use strict";

// paquets : { npm, cargo, pypi, go, composer, gem, maven, nuget, pub } ; domaines : suffixes d'hôte.
const SERVICES = [
  { id: "resend", nom: "Resend", role: "envoi d'e-mails", paquets: { npm: ["resend"], pypi: ["resend"], cargo: ["resend-rs"], go: ["github.com/resend/resend-go"], composer: ["resend/resend-php"], gem: ["resend"] }, domaines: ["resend.com"] },
  { id: "brevo", nom: "Brevo", role: "envoi d'e-mails", paquets: { npm: ["@getbrevo/brevo", "sib-api-v3-sdk"], pypi: ["brevo-python", "sib-api-v3-sdk"], composer: ["getbrevo/brevo-php"] }, domaines: ["brevo.com", "sendinblue.com"] },
  { id: "sendgrid", nom: "SendGrid", role: "envoi d'e-mails", paquets: { npm: ["@sendgrid/mail"], pypi: ["sendgrid"], composer: ["sendgrid/sendgrid"], gem: ["sendgrid-ruby"], nuget: ["SendGrid"] }, domaines: ["sendgrid.com", "sendgrid.net"] },
  { id: "postmark", nom: "Postmark", role: "envoi d'e-mails", paquets: { npm: ["postmark"], pypi: ["postmarker"], gem: ["postmark"] }, domaines: ["postmarkapp.com"] },
  { id: "mailgun", nom: "Mailgun", role: "envoi d'e-mails", paquets: { npm: ["mailgun.js", "mailgun-js"], composer: ["mailgun/mailgun-php"] }, domaines: ["mailgun.net", "mailgun.org"] },
  { id: "smtp", nom: "Serveur d'e-mails", role: "envoi d'e-mails", paquets: { npm: ["nodemailer"], cargo: ["lettre"], gem: ["mail"], composer: ["phpmailer/phpmailer", "symfony/mailer"], nuget: ["MailKit"] }, domaines: [] },
  { id: "stripe", nom: "Stripe", role: "paiement en ligne", paquets: { npm: ["stripe", "@stripe/stripe-js"], pypi: ["stripe"], cargo: ["async-stripe", "stripe-rust"], go: ["github.com/stripe/stripe-go"], composer: ["stripe/stripe-php"], gem: ["stripe"], maven: ["stripe-java"], nuget: ["Stripe.net"], pub: ["flutter_stripe"] }, domaines: ["stripe.com"] },
  { id: "paypal", nom: "PayPal", role: "paiement en ligne", paquets: { npm: ["@paypal/checkout-server-sdk", "@paypal/react-paypal-js"], pypi: ["paypalrestsdk"] }, domaines: ["paypal.com"] },
  { id: "mollie", nom: "Mollie", role: "paiement en ligne", paquets: { npm: ["@mollie/api-client"], composer: ["mollie/mollie-api-php"], pypi: ["mollie-api-python"] }, domaines: ["mollie.com"] },
  { id: "lemonsqueezy", nom: "Lemon Squeezy", role: "paiement en ligne", paquets: { npm: ["@lemonsqueezy/lemonsqueezy.js"] }, domaines: ["lemonsqueezy.com"] },
  { id: "s3", nom: "Stockage S3", role: "stockage de fichiers", paquets: { npm: ["@aws-sdk/client-s3"], cargo: ["aws-sdk-s3", "rust-s3"], pypi: ["boto3"], go: ["github.com/aws/aws-sdk-go-v2/service/s3"], composer: ["aws/aws-sdk-php"], gem: ["aws-sdk-s3"], nuget: ["AWSSDK.S3"] }, domaines: ["amazonaws.com", "r2.cloudflarestorage.com"] },
  { id: "vercel-blob", nom: "Vercel Blob", role: "stockage de fichiers", paquets: { npm: ["@vercel/blob"] }, domaines: ["blob.vercel-storage.com"] },
  { id: "cloudinary", nom: "Cloudinary", role: "stockage d'images", paquets: { npm: ["cloudinary"], pypi: ["cloudinary"] }, domaines: ["cloudinary.com"] },
  { id: "neon", nom: "Neon", role: "base de données en ligne", paquets: { npm: ["@neondatabase/serverless"] }, domaines: ["neon.tech"] },
  { id: "postgresql", nom: "PostgreSQL", role: "base de données", paquets: { npm: ["pg", "postgres"], cargo: ["tokio-postgres", "postgres", "sqlx"], pypi: ["psycopg", "psycopg2", "psycopg2-binary", "asyncpg"], go: ["github.com/jackc/pgx", "github.com/lib/pq"], gem: ["pg"], maven: ["postgresql"], nuget: ["Npgsql"] }, domaines: [] },
  { id: "mariadb", nom: "MariaDB ou MySQL", role: "base de données", paquets: { npm: ["mysql2", "mariadb"], cargo: ["mysql", "mysql_async"], pypi: ["mysqlclient", "pymysql", "mariadb"], go: ["github.com/go-sql-driver/mysql"], gem: ["mysql2"], maven: ["mysql-connector-java", "mariadb-java-client"], nuget: ["MySqlConnector", "MySql.Data"] }, domaines: [] },
  { id: "sqlite", nom: "SQLite", role: "base de données dans un fichier", paquets: { npm: ["better-sqlite3", "sqlite3", "@libsql/client"], cargo: ["rusqlite", "sqlite"], go: ["github.com/mattn/go-sqlite3", "modernc.org/sqlite"], nuget: ["Microsoft.Data.Sqlite"], pub: ["sqflite"] }, domaines: [] },
  { id: "mongodb", nom: "MongoDB", role: "base de données", paquets: { npm: ["mongodb", "mongoose"], cargo: ["mongodb"], pypi: ["pymongo", "motor"], go: ["go.mongodb.org/mongo-driver"], nuget: ["MongoDB.Driver"] }, domaines: ["mongodb.net"] },
  { id: "redis", nom: "Redis", role: "mémoire partagée", paquets: { npm: ["redis", "ioredis"], cargo: ["redis"], pypi: ["redis"], go: ["github.com/redis/go-redis"], gem: ["redis"], nuget: ["StackExchange.Redis"] }, domaines: [] },
  { id: "supabase", nom: "Supabase", role: "base de données et connexion", paquets: { npm: ["@supabase/supabase-js"], pypi: ["supabase"], pub: ["supabase_flutter"] }, domaines: ["supabase.co"] },
  { id: "firebase", nom: "Firebase", role: "base de données et connexion", paquets: { npm: ["firebase", "firebase-admin"], pypi: ["firebase-admin"], pub: ["firebase_core", "cloud_firestore", "firebase_auth"] }, domaines: ["firebaseio.com", "firebaseapp.com", "firestore.googleapis.com"] },
  { id: "upstash", nom: "Upstash", role: "mémoire partagée", paquets: { npm: ["@upstash/redis", "@upstash/ratelimit"] }, domaines: ["upstash.io"] },
  { id: "auth0", nom: "Auth0", role: "connexion des utilisateurs", paquets: { npm: ["@auth0/nextjs-auth0", "auth0"], pypi: ["auth0-python"] }, domaines: ["auth0.com"] },
  { id: "clerk", nom: "Clerk", role: "connexion des utilisateurs", paquets: { npm: ["@clerk/nextjs", "@clerk/clerk-react"] }, domaines: ["clerk.com", "clerk.accounts.dev"] },
  { id: "sentry", nom: "Sentry", role: "suivi des erreurs", paquets: { npm: ["@sentry/nextjs", "@sentry/node", "@sentry/browser", "@sentry/react"], cargo: ["sentry"], pypi: ["sentry-sdk"], go: ["github.com/getsentry/sentry-go"], gem: ["sentry-ruby"], nuget: ["Sentry"], pub: ["sentry_flutter"] }, domaines: ["sentry.io"] },
  { id: "posthog", nom: "PostHog", role: "mesure d'audience", paquets: { npm: ["posthog-js", "posthog-node"], pypi: ["posthog"] }, domaines: ["posthog.com"] },
  { id: "google-analytics", nom: "Google Analytics", role: "mesure d'audience", paquets: { npm: ["react-ga4", "@next/third-parties"] }, domaines: ["google-analytics.com", "googletagmanager.com"] },
  { id: "plausible", nom: "Plausible", role: "mesure d'audience", paquets: { npm: ["plausible-tracker", "next-plausible"] }, domaines: ["plausible.io"] },
  { id: "twilio", nom: "Twilio", role: "envoi de SMS", paquets: { npm: ["twilio"], pypi: ["twilio"], composer: ["twilio/sdk"], gem: ["twilio-ruby"], nuget: ["Twilio"] }, domaines: ["twilio.com"] },
  { id: "openai", nom: "OpenAI", role: "intelligence artificielle", paquets: { npm: ["openai"], pypi: ["openai"], cargo: ["async-openai"], go: ["github.com/sashabaranov/go-openai"], nuget: ["OpenAI"] }, domaines: ["openai.com"] },
  { id: "anthropic", nom: "Claude (Anthropic)", role: "intelligence artificielle", paquets: { npm: ["@anthropic-ai/sdk"], pypi: ["anthropic"], go: ["github.com/anthropics/anthropic-sdk-go"] }, domaines: ["anthropic.com"] },
  { id: "mistral", nom: "Mistral AI", role: "intelligence artificielle", paquets: { npm: ["@mistralai/mistralai"], pypi: ["mistralai"] }, domaines: ["mistral.ai"] },
  { id: "huggingface", nom: "Hugging Face", role: "modèles d'intelligence artificielle", paquets: { npm: ["@huggingface/inference", "@huggingface/hub"], pypi: ["huggingface_hub", "transformers"], cargo: ["hf-hub"] }, domaines: ["huggingface.co", "hf.co"], mots: ["Hugging Face", "HuggingFace"] },
  { id: "github", nom: "GitHub", role: "dépôt de code et publications", paquets: { npm: ["@octokit/rest", "octokit"], pypi: ["PyGithub"], cargo: ["octocrab"], go: ["github.com/google/go-github"] }, domaines: ["api.github.com", "github.com", "githubusercontent.com"], mots: ["GitHub"] },
  { id: "google-maps", nom: "Google Maps", role: "cartes", paquets: { npm: ["@googlemaps/js-api-loader", "@react-google-maps/api"], pub: ["google_maps_flutter"] }, domaines: ["maps.googleapis.com"] },
  { id: "mapbox", nom: "Mapbox", role: "cartes", paquets: { npm: ["mapbox-gl"] }, domaines: ["mapbox.com"] },
  { id: "openstreetmap", nom: "OpenStreetMap", role: "cartes", paquets: { npm: ["leaflet"] }, domaines: ["openstreetmap.org"] },
  { id: "algolia", nom: "Algolia", role: "recherche", paquets: { npm: ["algoliasearch"], pypi: ["algoliasearch"] }, domaines: ["algolia.net", "algolianet.com"] },
  { id: "pusher", nom: "Pusher", role: "messages en direct", paquets: { npm: ["pusher", "pusher-js"], pypi: ["pusher"] }, domaines: ["pusher.com"] },
  { id: "slack", nom: "Slack", role: "messagerie", paquets: { npm: ["@slack/web-api", "@slack/bolt"], pypi: ["slack_sdk"] }, domaines: ["slack.com"] },
  { id: "discord", nom: "Discord", role: "messagerie", paquets: { npm: ["discord.js"], pypi: ["discord.py"], cargo: ["serenity"] }, domaines: ["discord.com", "discordapp.com"] },
  { id: "telegram", nom: "Telegram", role: "messagerie", paquets: { npm: ["telegraf", "node-telegram-bot-api"], pypi: ["python-telegram-bot"], cargo: ["teloxide"] }, domaines: ["api.telegram.org"] },
  { id: "bunny-fonts", nom: "Bunny Fonts", role: "polices de caractères", paquets: {}, domaines: ["fonts.bunny.net"] },
  { id: "google-fonts", nom: "Google Fonts", role: "polices de caractères", paquets: {}, domaines: ["fonts.googleapis.com", "fonts.gstatic.com"] },
];

// Adresses sans service derrière : locales, d'exemple, de normes, de documentation.
const HOTES_IGNORES = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|.*\.localhost|.*\.local|.*\.test|.*\.invalid|tauri\.localhost|ipc\.localhost|example\.(com|org|net)|.*\.example\.(com|org|net)|www\.w3\.org|w3\.org|schema\.org|json-schema\.org|.*\.schema\.org|purl\.org|xmlns\.com|ns\.adobe\.com|schemas\.(microsoft|openxmlformats|android)\.com|.*\.wikipedia\.org|developer\.mozilla\.org|stackoverflow\.com|learn\.microsoft\.com|docs\.microsoft\.com|support\.microsoft\.com|go\.microsoft\.com|aka\.ms|docs\.rs|crates\.io|npmjs\.(com|org)|www\.npmjs\.com|registry\.npmjs\.org|pypi\.org|(www\.|api\.)?nuget\.org|rubygems\.org|packagist\.org|pkg\.go\.dev|proxy\.golang\.org|repo1?\.maven(\.apache)?\.org|mvnrepository\.com|pub\.dev|semver\.org|spdx\.org|opensource\.org|choosealicense\.com|www\.gnu\.org|gnu\.org|tools\.ietf\.org|datatracker\.ietf\.org|www\.rfc-editor\.org|unicode\.org|www\.unicode\.org|tailwindcss\.com|ui\.shadcn\.com|react\.dev|nextjs\.org|vitejs\.dev|v2\.tauri\.app|tauri\.app|reactjs\.org|nodejs\.org)$/i;

const ECOSYSTEMES = {
  npm: "npm", cargo: "cargo", pypi: "pypi", go: "go", composer: "composer", gem: "gem", maven: "maven", nuget: "nuget", pub: "pub",
};

function servicesDe(dependances) {
  const noms = new Set(Object.keys(dependances || {}));
  return SERVICES.filter((s) => (s.paquets.npm || []).some((p) => noms.has(p))).map((s) => ({ ...s, trouves: s.paquets.npm.filter((p) => noms.has(p)) }));
}

/** Le service d'un paquet, ou null ; un paquet Go vaut pour ses sous-paquets (…/service/s3). */
function serviceDuPaquet(ecosysteme, nom) {
  const n = String(nom || "").toLowerCase();
  return SERVICES.find((s) => (s.paquets[ecosysteme] || []).some((p) => p.toLowerCase() === n || (ecosysteme === "go" && n.startsWith(`${p.toLowerCase()}/`)))) || null;
}

function serviceDeLHote(hote) {
  const h = String(hote || "").toLowerCase();
  return SERVICES.find((s) => s.domaines.some((d) => h === d || h.endsWith(`.${d}`))) || null;
}

/** Les paquets déclarés dans les manifestes du projet : [{ chemin, ligne, extrait, ecosysteme, nom }]. */
function paquetsDesManifestes(fichiers, lire) {
  const res = [];
  const noter = (chemin, lignes, i, ecosysteme, nom) => res.push({ chemin, ligne: i + 1, extrait: lignes[i].trim().slice(0, 160), ecosysteme, nom });
  for (const f of fichiers) {
    const base = f.split("/").pop();
    if (!/^(package\.json|Cargo\.toml|requirements[\w.-]*\.txt|pyproject\.toml|Pipfile|go\.mod|composer\.json|Gemfile|pom\.xml|build\.gradle(\.kts)?|[^/]+\.csproj|pubspec\.yaml)$/.test(base)) continue;
    if (/(^|\/)(node_modules|vendor|target|\.venv|venv)\//.test(f)) continue;
    const texte = lire(f);
    if (texte === null || texte === undefined) continue;
    const lignes = texte.split(/\r?\n/);
    if (base === "package.json") {
      let j;
      try {
        j = JSON.parse(texte);
      } catch {
        continue;
      }
      for (const nom of Object.keys({ ...(j.dependencies || {}), ...(j.devDependencies || {}) })) {
        const i = lignes.findIndex((l) => l.includes(`"${nom}"`));
        if (i >= 0) noter(f, lignes, i, "npm", nom);
      }
    } else if (base === "Cargo.toml") {
      let section = "";
      lignes.forEach((l, i) => {
        const s = /^\s*\[([^\]]+)\]/.exec(l);
        if (s) section = s[1];
        else if (/dependencies$/.test(section)) {
          const m = /^\s*([\w-]+)\s*=/.exec(l);
          if (m) noter(f, lignes, i, "cargo", m[1]);
        } else {
          const m = /^\s*\[?(?:[\w.-]*\.)?dependencies\.([\w-]+)\]?/.exec(l);
          if (m) noter(f, lignes, i, "cargo", m[1]);
        }
      });
    } else if (/^requirements/.test(base) || base === "Pipfile" || base === "pyproject.toml") {
      lignes.forEach((l, i) => {
        const m = /^\s*["']?([A-Za-z0-9_.-]+)(?:\[[^\]]*\])?\s*(?:[<>=!~^]|["',]|\s*=\s*["'{]|$)/.exec(l);
        if (m && !/^\s*(\[|#|name\s*=|version\s*=|python\s*=|requires|build-backend|description|readme|license|authors)/.test(l)) noter(f, lignes, i, "pypi", m[1]);
      });
    } else if (base === "go.mod") {
      lignes.forEach((l, i) => {
        const m = /^\s*(?:require\s+)?([\w.-]+\.[\w.-]+\/[\w./-]+)\s+v/.exec(l);
        if (m) noter(f, lignes, i, "go", m[1]);
      });
    } else if (base === "composer.json") {
      let j;
      try {
        j = JSON.parse(texte);
      } catch {
        continue;
      }
      for (const nom of Object.keys({ ...(j.require || {}), ...(j["require-dev"] || {}) })) {
        const i = lignes.findIndex((l) => l.includes(`"${nom}"`));
        if (i >= 0) noter(f, lignes, i, "composer", nom);
      }
    } else if (base === "Gemfile") {
      lignes.forEach((l, i) => {
        const m = /^\s*gem\s+["']([\w-]+)["']/.exec(l);
        if (m) noter(f, lignes, i, "gem", m[1]);
      });
    } else if (base === "pom.xml") {
      lignes.forEach((l, i) => {
        const m = /<artifactId>([\w.-]+)<\/artifactId>/.exec(l);
        if (m) noter(f, lignes, i, "maven", m[1]);
      });
    } else if (/^build\.gradle/.test(base)) {
      lignes.forEach((l, i) => {
        const m = /\b(?:implementation|api|compileOnly|runtimeOnly)\s*\(?\s*["']([\w.-]+):([\w.-]+)/.exec(l);
        if (m) noter(f, lignes, i, "maven", m[2]);
      });
    } else if (/\.csproj$/.test(base)) {
      lignes.forEach((l, i) => {
        const m = /<PackageReference\s+Include="([\w.-]+)"/.exec(l);
        if (m) noter(f, lignes, i, "nuget", m[1]);
      });
    } else if (base === "pubspec.yaml") {
      let dans = false;
      lignes.forEach((l, i) => {
        if (/^(dev_)?dependencies:/.test(l)) dans = true;
        else if (/^\S/.test(l)) dans = false;
        else if (dans) {
          const m = /^ {2}([\w]+):/.exec(l);
          if (m) noter(f, lignes, i, "pub", m[1]);
        }
      });
    }
  }
  return res;
}

/** Les hôtes des adresses en ligne d'un texte de code, hors lignes de commentaire : [{ hote, ligne, extrait }]. */
function hotesDuTexte(texte) {
  const res = [];
  String(texte || "").split(/\r?\n/).forEach((l, i) => {
    if (/^\s*(\/\/|#|\*|\/\*|--|<!--|;|')/.test(l) || l.length > 2000) return;
    for (const m of l.matchAll(/\b(?:https?|wss?):\/\/([a-z0-9][a-z0-9.-]*\.[a-z]{2,}|localhost|\[[0-9a-f:]+\]|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?=[/"'`\s)?#,;>\\]|$)/gi)) {
      const hote = m[1].toLowerCase();
      if (HOTES_IGNORES.test(hote) || /^\d/.test(hote)) continue;
      res.push({ hote, ligne: i + 1, extrait: l.trim().slice(0, 160) });
    }
    // Un nom d'hôte seul entre guillemets (« "huggingface.co" ») : gardé seulement s'il est celui d'un service connu.
    for (const m of l.matchAll(/["'`]((?:[a-z0-9-]+\.)+[a-z]{2,})["'`]/gi)) {
      const hote = m[1].toLowerCase();
      if (serviceDeLHote(hote) && !res.some((x) => x.hote === hote && x.ligne === i + 1)) res.push({ hote, ligne: i + 1, extrait: l.trim().slice(0, 160) });
    }
  });
  return res;
}

/** Les services connus cités dans un texte (par leur nom ou leur domaine). */
function servicesCites(texte) {
  const t = String(texte || "");
  return SERVICES.filter((s) => [s.nom, ...(s.mots || []), ...s.domaines].some((mot) => mot.length > 3 && new RegExp(`(^|[^\\w.-])${mot.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\w-]|$)`, "i").test(t)));
}

module.exports = { SERVICES, servicesDe, serviceDuPaquet, serviceDeLHote, paquetsDesManifestes, hotesDuTexte, servicesCites, HOTES_IGNORES, ECOSYSTEMES };
