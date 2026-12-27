// Pulse – la sécurité d'un site vue de l'extérieur (S1 à S7) et la protection de ses e-mails (M1, M2), pour
// `pulse-aidd audit-website`. Fonctions pures, sans réseau : lecture-securite.js va chercher ce qu'elles jugent.
//
// Aucune valeur de secret ni de cookie n'entre dans un constat : seulement son genre, son nom et l'endroit.
// Un contrôle ajouté ici naît avec ses exemples : tests/regles/audit-website-securite.js.
"use strict";

const { MOTIFS } = require("../motifs");
const { relationAdresse } = require("../../skills/seo/scripts/seo-regles");
const { constat: c, estPersonnel } = require("./regles-site");

const CONTROLES = {
  S1: ["securite", "Aucun secret dans ce que reçoit le navigateur"],
  S2: ["securite", "Formulaires envoyés en https"],
  S3: ["securite", "Aucune ressource en http sur une page https"],
  S4: ["securite", "En-têtes de sécurité"],
  S5: ["securite", "Cookies de session protégés"],
  S6: ["securite", "Certificat valide"],
  S7: ["securite", "Aucun fichier interne accessible"],
  M1: ["emails", "Expéditeurs autorisés déclarés (SPF)"],
  M2: ["emails", "Consigne contre l'usurpation (DMARC)"],
};

// ---------------------------------------------------------------- S1 : secrets servis

// Une clé d'API Google (Maps, Firebase) est faite pour le navigateur : sa protection est une restriction par site.
const PUBLICS = new Set(["clé d'API Google"]);
// Un nom qui annonce un secret ne prouve rien dans du code servi (jeton public, texte d'interface) : à vérifier.
const INCERTAINS = new Set(["secret en clair", "secret en clair sur sa ligne"]);

// Dans du JSON servi, « https://a.ch","email":"info@a.ch » ressemble à une adresse avec mot de passe : une vraie ne traverse pas de guillemets.
const ADRESSE = /^mot de passe dans une adresse/;
const traverse = (t) => /["'`<>\\{},;]/.test(t);

/** fichiers : [{ url, texte }], le HTML des pages et les scripts du site. */
function reglesSecrets(fichiers) {
  const constats = [];
  for (const { url, texte } of fichiers) {
    for (const m of MOTIFS) {
      if (PUBLICS.has(m.nom)) continue;
      const trouves = [...texte.matchAll(new RegExp(m.re.source, [...new Set(`${m.re.flags}g`)].join("")))].filter((r) => (!m.garder || m.garder(r)) && !(ADRESSE.test(m.nom) && traverse(r[0])));
      if (!trouves.length) continue;
      const essai = trouves.every((r) => /_test_/.test(r[0]));
      if (INCERTAINS.has(m.nom)) constats.push(c("S1", "moyenne", "À vérifier : une valeur qui ressemble à un secret est servie aux visiteurs.", "Vérifier si elle est publique par nature ; sinon la garder sur le serveur et la renouveler (/pulse:secrets).", url, `nom : ${trouves[0][1]}`));
      else if (essai) constats.push(c("S1", "moyenne", `À vérifier : ${m.nom}, de test, servie aux visiteurs.`, "Garder aussi les clés de test sur le serveur.", url));
      else constats.push(c("S1", "critique", `Secret servi à tous les visiteurs : ${m.nom}.`, "Le renouveler tout de suite chez le fournisseur, puis le garder sur le serveur (/pulse:secrets).", url));
    }
  }
  return constats;
}

// ---------------------------------------------------------------- S2, S3 : ce qui part ou arrive en clair

const politiqueCsp = (page) => {
  const balises = page.html ? page.html.metas.filter((m) => m.httpEquiv === "content-security-policy").map((m) => m.content || "") : [];
  return [(page.entetes || {})["content-security-policy"] || "", ...balises].join("; ").toLowerCase();
};

function reglesClair(page, ctx) {
  // « upgrade-insecure-requests » : le navigateur passe lui-même ces adresses en https.
  if (!page.html || !page.url.startsWith("https:") || /upgrade-insecure-requests/.test(politiqueCsp(page))) return [];
  const constats = [];
  const enClair = (u) => /^http:\/\//i.test((u || "").trim()) && relationAdresse(u, ctx) !== "localhost";
  for (const f of page.html.formulaires.filter((x) => enClair(x.action))) {
    const sensible = f.champs.some((ch) => ch.type === "password" || estPersonnel(ch));
    constats.push(c("S2", sensible ? "critique" : "haute", sensible ? "Formulaire qui envoie des données personnelles sans chiffrement (http)." : "Formulaire envoyé sans chiffrement (http).", "Envoyer le formulaire vers une adresse https.", page.url, f.action));
  }
  const actives = page.html.ressources.filter((r) => r.active && enClair(r.url));
  const passives = page.html.ressources.filter((r) => !r.active && enClair(r.url));
  if (actives.length) constats.push(c("S3", "haute", "Script, style ou cadre demandé en http : le navigateur le bloque, une partie de la page manque.", "Passer l'adresse en https.", page.url, actives[0].url));
  if (passives.length) constats.push(c("S3", "moyenne", "Image, son ou vidéo demandé en http sur une page https.", "Passer l'adresse en https.", page.url, passives[0].url));
  return constats;
}

// ---------------------------------------------------------------- S4, S5 : en-têtes et cookies

function reglesEntetes(page, ctx) {
  const e = page.entetes || {};
  const constats = [];
  const csp = politiqueCsp(page).replace(/[;\s]/g, "") !== "";
  const https = page.url.startsWith("https:");
  const hsts = !https || Number((/max-age\s*=\s*"?(\d+)/i.exec(e["strict-transport-security"] || "") || [])[1] || 0) > 0;
  const conseil = "Régler les en-têtes à un seul endroit (/pulse:security entetes).";
  if (ctx.local) return []; // posés par l'hébergeur ou par la production : à juger en ligne
  if (!csp && !hsts) constats.push(c("S4", "haute", "Ni politique de contenu (CSP) ni https imposé (HSTS) : le navigateur n'a aucune consigne de protection.", conseil, page.url));
  else if (!csp) constats.push(c("S4", "moyenne", "Pas de politique de contenu (CSP) : un script glissé dans la page s'exécuterait.", conseil, page.url));
  else if (!hsts) constats.push(c("S4", "moyenne", "https n'est pas imposé pour les visites suivantes (HSTS).", conseil, page.url));
  if (!e["x-frame-options"] && !/frame-ancestors/.test((e["content-security-policy"] || "").toLowerCase())) constats.push(c("S4", "moyenne", "Le site peut être affiché dans le cadre d'un autre site, qui peut piéger les clics.", conseil, page.url));
  if (!/nosniff/i.test(e["x-content-type-options"] || "")) constats.push(c("S4", "moyenne", "Le navigateur peut deviner le type des fichiers (X-Content-Type-Options absent).", conseil, page.url));
  const secondaires = [["referrer-policy", "Referrer-Policy"], ["permissions-policy", "Permissions-Policy"], ["cross-origin-opener-policy", "Cross-Origin-Opener-Policy"]].filter(([k]) => !e[k]).map(([, n]) => n);
  if (secondaires.length) constats.push(c("S4", "basse", `En-têtes secondaires absents : ${secondaires.join(", ")}.`, conseil, page.url));
  return constats;
}

const COOKIE_SESSION = /sess(ion)?|\bsid\b|\.sid$|auth|token|jwt|remember/i;
const COOKIE_LISIBLE = /csrf|xsrf|^_(ga|gid|gat|hj|pk|cl|fb)/i; // lus par la page, ou mesure d'audience

/** cookies : les lignes Set-Cookie d'une page. Seul le nom du cookie est gardé. */
function reglesCookies(page, ctx) {
  const constats = [];
  for (const ligne of page.cookies || []) {
    const nom = ligne.split("=")[0].trim();
    const attributs = ligne.split(";").slice(1).map((x) => x.trim().toLowerCase());
    if (!COOKIE_SESSION.test(nom) || COOKIE_LISIBLE.test(nom) || attributs.includes("max-age=0")) continue;
    const manque = [];
    if (!attributs.includes("httponly")) manque.push("HttpOnly (illisible par les scripts)");
    if (!ctx.local && !attributs.includes("secure")) manque.push("Secure (https seulement)");
    const grave = manque.length > 0;
    if (!attributs.some((x) => x.startsWith("samesite"))) manque.push("SameSite (pas envoyé depuis un autre site)");
    if (manque.length) constats.push(c("S5", grave ? "haute" : "basse", `Cookie de session « ${nom} » sans ${manque.join(", ")}.`, "Compléter les attributs du cookie là où il est créé.", page.url));
  }
  return constats;
}

// ---------------------------------------------------------------- S6 : certificat

const JOUR = 24 * 3600 * 1000;

/** certificat : { debut, fin } (dates), ou null pour un site en http. Les certificats courts se renouvellent tard : le seuil suit leur durée de vie. */
function reglesCertificat(certificat, url, maintenant) {
  if (!certificat) return [c("S6", "haute", "Site servi sans chiffrement (http) : le navigateur l'annonce « Non sécurisé ».", "Activer https chez l'hébergeur (gratuit le plus souvent), puis rediriger http vers https.", url)];
  const reste = (certificat.fin - maintenant) / JOUR;
  const vie = (certificat.fin - certificat.debut) / JOUR;
  if (reste < 0) return [c("S6", "critique", "Certificat expiré : le navigateur affiche une alerte à la place du site.", "Renouveler le certificat chez l'hébergeur, puis vérifier son renouvellement automatique.", url)];
  if (reste < Math.min(14, vie / 6)) return [c("S6", "haute", `Le certificat expire dans ${Math.floor(reste)} jour(s), et aurait déjà dû être renouvelé.`, "Vérifier le renouvellement automatique chez l'hébergeur.", url)];
  return [];
}

// ---------------------------------------------------------------- S7 : fichiers internes (son propre site seulement)

const HTML = /<(!doctype|html|head|body)\b/i;
const FICHIERS_INTERNES = [
  ...["/.env", "/.env.local", "/.env.production"].map((chemin) => ({ chemin, quoi: "les variables secrètes du projet", reconnait: (t) => /^(export\s+)?[A-Z][A-Z0-9_]*\s*=/m.test(t) })),
  { chemin: "/.git/HEAD", quoi: "tout l'historique du code", reconnait: (t) => /^(ref: refs\/|[0-9a-f]{40}\s*$)/.test(t) },
  ...["/backup.sql", "/dump.sql", "/database.sql"].map((chemin) => ({ chemin, quoi: "une copie de la base de données", reconnait: (t) => /CREATE TABLE|INSERT INTO|database dump|MySQL dump|MariaDB dump/i.test(t) })),
  { chemin: "/backup.zip", quoi: "une sauvegarde", reconnait: (t) => t.startsWith("PK\u0003\u0004") },
];

/** reponses : [{ chemin, url, statut, debut }] ; debut = les premiers caractères reçus, jugés ici puis oubliés. */
function reglesFichiersInternes(reponses) {
  return reponses
    .filter((r) => r.statut === 200 || r.statut === 206)
    .map((r) => ({ r, f: FICHIERS_INTERNES.find((x) => x.chemin === r.chemin) }))
    .filter(({ r, f }) => f && !HTML.test(r.debut) && f.reconnait(r.debut))
    .map(({ r, f }) => c("S7", "critique", `Fichier interne ouvert à tous : ${r.chemin} (${f.quoi}).`, "Fermer l'accès tout de suite, puis renouveler chaque secret qu'il contient (/pulse:secrets).", r.url));
}

// ---------------------------------------------------------------- M1, M2 : e-mails du domaine

/** dns : { domaine, mx (nombre), txt: [lignes], dmarc: [lignes] }. */
function reglesEmails(dns) {
  if (!dns.mx) return [];
  const constats = [];
  const spf = dns.txt.filter((t) => /^v=spf1(\s|$)/i.test(t.trim()));
  const ou = "Copier la ligne donnée par votre fournisseur d'e-mail dans les réglages du domaine.";
  if (!spf.length) constats.push(c("M1", "haute", `${dns.domaine} ne déclare pas qui peut envoyer ses e-mails (SPF) : vos messages risquent les indésirables, et d'autres peuvent se faire passer pour vous.`, ou));
  else if (spf.length > 1) constats.push(c("M1", "haute", `${dns.domaine} a ${spf.length} lignes SPF : elles s'annulent.`, "Les réunir en une seule ligne."));
  else if (/\s\+?all\s*$/i.test(spf[0])) constats.push(c("M1", "haute", `Le SPF de ${dns.domaine} autorise tout le monde (+all).`, "Finir la ligne par « ~all » ou « -all »."));
  const dmarc = dns.dmarc.filter((t) => /^v=DMARC1\b/i.test(t.trim()));
  if (!dmarc.length) constats.push(c("M2", "haute", `${dns.domaine} n'a pas de consigne contre l'usurpation (DMARC).`, "Commencer par « v=DMARC1; p=none; rua=mailto:… » pour observer, puis passer à « quarantine »."));
  else if (/;\s*p\s*=\s*none\b/i.test(dmarc[0])) constats.push(c("M2", "basse", `DMARC de ${dns.domaine} en observation (p=none) : une étape normale, qui ne bloque encore rien.`, "Après quelques semaines sans erreur dans les rapports, passer à « p=quarantine »."));
  return constats;
}

module.exports = { CONTROLES, FICHIERS_INTERNES, reglesSecrets, reglesClair, reglesEntetes, reglesCookies, reglesCertificat, reglesFichiersInternes, reglesEmails };
