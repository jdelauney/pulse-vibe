// Pulse – services extérieurs reconnus à leurs bibliothèques (package.json), pour la carte de la visite.
// Liste fermée : un paquet absent ne devient pas un service (pas de devinette). Une ligne par service.
"use strict";

const SERVICES = [
  { id: "resend", nom: "Resend", role: "envoi d'e-mails", paquets: ["resend"] },
  { id: "brevo", nom: "Brevo", role: "envoi d'e-mails", paquets: ["@getbrevo/brevo", "sib-api-v3-sdk"] },
  { id: "sendgrid", nom: "SendGrid", role: "envoi d'e-mails", paquets: ["@sendgrid/mail"] },
  { id: "postmark", nom: "Postmark", role: "envoi d'e-mails", paquets: ["postmark"] },
  { id: "smtp", nom: "Serveur d'e-mails", role: "envoi d'e-mails", paquets: ["nodemailer"] },
  { id: "stripe", nom: "Stripe", role: "paiement en ligne", paquets: ["stripe", "@stripe/stripe-js"] },
  { id: "s3", nom: "Stockage S3", role: "stockage de fichiers", paquets: ["@aws-sdk/client-s3"] },
  { id: "vercel-blob", nom: "Vercel Blob", role: "stockage de fichiers", paquets: ["@vercel/blob"] },
  { id: "neon", nom: "Neon", role: "base de données en ligne", paquets: ["@neondatabase/serverless"] },
  { id: "postgresql", nom: "PostgreSQL", role: "base de données", paquets: ["pg", "postgres"] },
  { id: "mariadb", nom: "MariaDB ou MySQL", role: "base de données", paquets: ["mysql2", "mariadb"] },
  { id: "supabase", nom: "Supabase", role: "base de données et connexion", paquets: ["@supabase/supabase-js"] },
  { id: "firebase", nom: "Firebase", role: "base de données et connexion", paquets: ["firebase", "firebase-admin"] },
  { id: "upstash", nom: "Upstash", role: "mémoire partagée", paquets: ["@upstash/redis", "@upstash/ratelimit"] },
  { id: "sentry", nom: "Sentry", role: "suivi des erreurs", paquets: ["@sentry/nextjs", "@sentry/node", "@sentry/browser"] },
  { id: "posthog", nom: "PostHog", role: "mesure d'audience", paquets: ["posthog-js", "posthog-node"] },
  { id: "twilio", nom: "Twilio", role: "envoi de SMS", paquets: ["twilio"] },
  { id: "openai", nom: "OpenAI", role: "intelligence artificielle", paquets: ["openai"] },
  { id: "anthropic", nom: "Claude (Anthropic)", role: "intelligence artificielle", paquets: ["@anthropic-ai/sdk"] },
];

/** Les services dont un paquet figure dans les dépendances données ({ nom: version }). */
function servicesDe(dependances) {
  const noms = new Set(Object.keys(dependances || {}));
  return SERVICES.filter((s) => s.paquets.some((p) => noms.has(p))).map((s) => ({ ...s, trouves: s.paquets.filter((p) => noms.has(p)) }));
}

module.exports = { SERVICES, servicesDe };
