// Motifs de clés secrètes (scripts/motifs.js, utilisés par garde-secrets.js et templates/verifier.js).
// Une règle = un nom de MOTIFS ; un exemple = un texte. Chaque clé est construite par morceaux : jamais de clé
// d'apparence réelle en clair dans ce fichier.
"use strict";

const { MOTIFS, trouverSecrets } = require("../../scripts/motifs");

const codes = () => [...new Set(MOTIFS.map((m) => m.nom))];

const exemples = {
  "clé secrète (Stripe ou Clerk)": { declenche: ["sk", "test", "4eC39HqLyjWDarjtT1zdp7dc"].join("_"), passe: ["sk", "test", "4eC39Hq"].join("_") },
  "secret de webhook Stripe": { declenche: ["whsec", "Ab12".repeat(6)].join("_"), passe: ["whsec", "Ab12".repeat(3)].join("_") },
  "clé secrète Supabase": { declenche: ["sb", "secret", "Ab12".repeat(5)].join("_"), passe: ["sb", "publishable", "Ab12".repeat(5)].join("_") },
  "clé Anthropic": { declenche: ["sk", "ant", "api03", "Ab12".repeat(6)].join("-"), passe: ["sk", "ant", "Ab12"].join("-") },
  "clé OpenAI": { declenche: ["sk", "proj", "Ab12Cd34".repeat(5)].join("-"), passe: ["sk", "a".repeat(40)].join("-") },
  "jeton GitHub": { declenche: ["ghp", "Ab12Cd34Ef56Gh78Ij90Kl"].join("_"), passe: ["ghp", "court"].join("_") },
  "jeton GitLab": { declenche: ["glpat", "Ab12Cd34Ef56Gh78Ij90"].join("-"), passe: ["glpat", "Ab12"].join("-") },
  "jeton npm": { declenche: ["npm", "Ab12".repeat(9)].join("_"), passe: ["npm", "Ab12".repeat(8)].join("_") },
  "jeton Hugging Face": { declenche: ["hf", "Ab12".repeat(8)].join("_"), passe: ["hf", "Ab12".repeat(5)].join("_") },
  "clé Groq": { declenche: ["gsk", "Ab12".repeat(10)].join("_"), passe: ["gsk", "Ab12".repeat(9)].join("_") },
  "jeton Replicate": { declenche: ["r8", "Ab12".repeat(8)].join("_"), passe: ["r8", "Ab12".repeat(5)].join("_") },
  "clé AWS": { declenche: ["AKIA", "Z3Q7".repeat(4)].join(""), passe: ["AKIA", "Z3Q7".repeat(3)].join("") },
  "clé SendGrid": { declenche: ["SG", "Ab12".repeat(5), "Cd34".repeat(5)].join("."), passe: ["SG", "Ab12", "Cd34"].join(".") },
  "jeton Slack": { declenche: ["xoxb", "1234567890", "Ab12Cd"].join("-"), passe: ["xoxb", "123"].join("-") },
  "clé privée": { declenche: ["-----BEGIN", "RSA", "PRIVATE", "KEY-----"].join(" "), passe: ["-----BEGIN", "PUBLIC", "KEY-----"].join(" ") },
  "mot de passe dans une adresse de base de données": {
    declenche: ["postgres", "://app:", "Xk9Lm2Qp", "7Rt4", "@ep-calme.neon.tech/base"].join(""),
    passe: ["postgres", "://postgres:postgres", "@localhost:5432/base"].join(""),
  },
  "mot de passe dans une adresse web": {
    declenche: ["https", "://admin:", "Xk9Lm2Qp", "7Rt4", "@api.monsite.fr/"].join(""),
    passe: ["https", "://user:password", "@example.com/"].join(""),
  },
  "secret client Google OAuth": {
    declenche: ["GOCSPX", "-", "a".repeat(10), "B".repeat(10), "c_d-e", "fgh"].join(""),
    passe: ["GOCSPX", "-", "a".repeat(10), "B".repeat(10), "c_d-e", "fg"].join(""),
  },
  "jeton d'accès Google": { declenche: ["ya29", ".", "A0".repeat(30)].join(""), passe: ["ya29", ".", "court"].join("") },
  "jeton de rafraîchissement Google": { declenche: ["1//0", "g".repeat(40)].join(""), passe: ["1//0", "g".repeat(10)].join("") },
  "clé d'API Google": { declenche: ["AIza", "S".repeat(20), "y_".repeat(7), "Z"].join(""), passe: ["AIza", "S".repeat(20), "y_".repeat(7)].join("") },
  "clé d'API Brevo": {
    declenche: ["xkeysib", "-", "a1".repeat(32), "-", "Ab12".repeat(4)].join(""),
    passe: ["xkeysib", "-", "a1".repeat(32), "-", "Ab12".repeat(3)].join(""),
  },
  "clé d'API Neon": { declenche: ["napi", "a1b2".repeat(10)].join("_"), passe: ["napi", "a1b2".repeat(5)].join("_") },
  "jeton Vercel": { declenche: ["vcp", "Ab12".repeat(6)].join("_"), passe: ["vcp", "Ab12".repeat(3)].join("_") },
  "jeton d'API Cloudflare": { declenche: ["cfat", "Ab12".repeat(10)].join("_"), passe: ["cfat", "Ab12".repeat(5)].join("_") },
  "secret en clair": {
    declenche: ['const apiKey = "', "Xk9Lm2Qp", "7Rt4Vw8Z", '";'].join(""),
    passe: ['const apiKey = "', "VOTRE_CLE_API_ICI", '";'].join(""),
  },
  "secret en clair sur sa ligne": {
    declenche: ["AUTH_SECRET=", "Xk9Lm2Qp", "7Rt4Vw8Z"].join(""),
    passe: ["AUTH_SECRET=", "VOTRE_SECRET_ICI"].join(""),
  },
  "clé Resend": { declenche: ["re", "Ab12Cd", "Ef34Gh56Ij78"].join("_"), passe: ["re", "ab12cd", "ef34gh56ij78"].join("_") },
  "clé service_role Supabase": {
    declenche: ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url"), "c2lnbmF0dXJlLWVzc2Fp"].join("."),
    passe: ["eyJhbGciOiJIUzI1NiJ9", Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url"), "c2lnbmF0dXJlLWVzc2Fp"].join("."),
  },
};

module.exports = { regles: codes, declenchees: (texte) => trouverSecrets(texte), exemples };
