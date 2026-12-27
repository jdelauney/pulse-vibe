// Sécurité et e-mails de l'audit d'un site (scripts/audit-website/regles-securite.js : pulse-aidd audit-website).
// Un exemple = une fonction qui rend les constats du contrôle, sur des données inventées.
"use strict";

const { analyserHtml } = require("../../skills/seo/scripts/seo-html");
const R = require("../../scripts/audit-website/regles-securite");

const URL_PAGE = "https://menuiserie-dupont.ch/";
const ctx = { origine: "https://menuiserie-dupont.ch", local: false };
const regles = () => Object.keys(R.CONTROLES);
const declenchees = (essai) => essai().map((c) => c.code);

const page = (corps, plus = {}) => ({ url: URL_PAGE, statut: 200, entetes: {}, cookies: [], html: analyserHtml(`<html lang="fr"><head><title>Menuiserie</title></head><body>${corps}</body></html>`), ...plus });
const secrets = (texte) => () => R.reglesSecrets([{ url: URL_PAGE, texte }]);
const clair = (corps, entetes = {}) => () => R.reglesClair(page(corps, { entetes }), ctx);
const entetes = (e) => () => R.reglesEntetes(page("", { entetes: e }), ctx);
const cookies = (...lignes) => () => R.reglesCookies(page("", { cookies: lignes }), ctx);
const certificat = (debut, fin) => () => R.reglesCertificat({ debut: new Date(debut), fin: new Date(fin) }, URL_PAGE, new Date("2026-12-27"));
const interne = (chemin, debut, statut = 200) => () => R.reglesFichiersInternes([{ chemin, url: `https://menuiserie-dupont.ch${chemin}`, statut, debut }]);
const emails = (txt, dmarc, mx = 1) => () => R.reglesEmails({ domaine: "menuiserie-dupont.ch", mx, txt, dmarc });

// Clés inventées, assemblées ici pour que ce fichier n'en contienne aucune d'un seul tenant.
const STRIPE = ["sk", "live", "4eC39HqLyjWDarjtT1zdp7dc4eC39HqL"].join("_");
const GOOGLE = `AIza${"SyD3mo0nly1nventeeP0urLesTests_12345"}`.slice(0, 39);
const PROTEGE = { "content-security-policy": "default-src 'self'; frame-ancestors 'none'", "strict-transport-security": "max-age=31536000", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin", "permissions-policy": "camera=()", "cross-origin-opener-policy": "same-origin" };
const { "strict-transport-security": _hsts, ...SANS_HSTS } = PROTEGE;
const SPF = ["v=spf1 include:_spf.exemple.net -all"];
const DMARC = ["v=DMARC1; p=quarantine"];

const exemples = {
  S1: [
    { nom: "clé d'un fournisseur ; une clé Google est faite pour le navigateur", declenche: secrets(`const cle = "${STRIPE}";`), passe: secrets(`const cle = "${GOOGLE}";`) },
    { nom: "mot de passe dans une adresse ; une adresse suivie d'un e-mail dans du JSON", declenche: secrets('fetch("postgres://admin:motdepasse-invente@base.exemple.net/app")'), passe: secrets('{"url":"https://a.ch","email":"info@a.ch"}') },
  ],
  S2: { declenche: clair('<form action="http://menuiserie-dupont.ch/envoi"><input type="email" name="email"></form>'), passe: clair('<form action="/envoi"><input type="email" name="email"></form>') },
  S3: [
    { nom: "script", declenche: clair('<script src="http://cdn.exemple.net/a.js"></script>'), passe: clair('<script src="https://cdn.exemple.net/a.js"></script><a href="http://ancien.exemple.net">Ancien site</a>') },
    { nom: "le navigateur passe lui-même en https", declenche: clair('<img src="http://cdn.exemple.net/a.png">'), passe: clair('<img src="http://cdn.exemple.net/a.png">', { "content-security-policy": "upgrade-insecure-requests" }) },
  ],
  S4: { declenche: entetes(SANS_HSTS), passe: entetes(PROTEGE) },
  S5: [
    { nom: "sans HttpOnly", declenche: cookies("session=x; Secure; SameSite=Lax"), passe: cookies("session=x; Secure; HttpOnly; SameSite=Lax") },
    { nom: "cookie lu par la page", declenche: cookies("auth_token=x; Path=/"), passe: cookies("csrf_token=x; Path=/", "_ga=x; Path=/", "langue=fr") },
  ],
  S6: [
    { nom: "expiré", declenche: certificat("2026-09-01", "2026-12-20"), passe: certificat("2026-12-01", "2027-03-01") },
    { nom: "certificat court : renouvelé tard par nature", declenche: certificat("2026-10-01", "2026-12-30"), passe: certificat("2026-12-25", "2026-12-31") },
  ],
  S7: [
    { nom: "variables du projet ; page d'accueil servie partout", declenche: interne("/.env", "BASE_URL=valeur-inventee\n"), passe: interne("/.env", "<!doctype html><html><body>Accueil</body></html>") },
    { nom: "historique ; accès refusé", declenche: interne("/.git/HEAD", "ref: refs/heads/main\n"), passe: interne("/.git/HEAD", "", 403) },
  ],
  M1: [
    { nom: "absent ; domaine sans e-mails", declenche: emails([], DMARC), passe: emails([], DMARC, 0) },
    { nom: "ouvert à tous", declenche: emails(["v=spf1 +all"], DMARC), passe: emails(SPF, DMARC) },
    { nom: "en double", declenche: emails([...SPF, ...SPF], DMARC), passe: emails([...SPF, "google-site-verification=abc"], DMARC) },
  ],
  M2: [
    { nom: "absent", declenche: emails(SPF, []), passe: emails(SPF, DMARC) },
    { nom: "en observation ; consigne des sous-domaines", declenche: emails(SPF, ["v=DMARC1; p=none"]), passe: emails(SPF, ["v=DMARC1; p=reject; sp=none"]) },
  ],
};

module.exports = { regles, declenchees, exemples };
