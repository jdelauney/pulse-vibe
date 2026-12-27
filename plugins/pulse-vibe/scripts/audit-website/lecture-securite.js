// Pulse – ce que l'audit d'un site va chercher pour regles-securite.js : scripts servis, certificat, fichiers internes, DNS.
//
//   lireScripts(pages, ctx, client)  → { fichiers: [{ url, texte }], ecartes }   scripts du site lui-même, 40 au plus
//   lireCertificat(origine)          → { debut, fin } ou { erreur }
//   lireInternes(origine, agent)     → [{ chemin, url, statut, debut }]          son propre site seulement (--mon-site)
//   lireDns(hote)                    → { domaine, mx, txt, dmarc } ou { erreur } ou { hebergeur: true }
"use strict";

const tls = require("tls");
const dns = require("dns").promises;
const { FICHIERS_INTERNES } = require("./regles-securite");
const { normaliser } = require("../../skills/seo/scripts/seo-regles");

const SCRIPTS_MAX = 40;
const DELAI = 8000;
const DEBUT_MAX = 2048;
const HEBERGEURS = /\.(vercel\.app|netlify\.app|pages\.dev|workers\.dev|github\.io|gitlab\.io|onrender\.com|fly\.dev|web\.app|firebaseapp\.com|herokuapp\.com|azurewebsites\.net|myshopify\.com|wixsite\.com|webflow\.io)$/i;

async function lireScripts(pages, ctx, client) {
  const adresses = new Set();
  for (const p of pages) for (const r of p.html.ressources) {
    const u = r.genre === "script" ? normaliser(r.url, p.url) : null;
    if (u && new URL(u).origin === ctx.origine) adresses.add(u);
  }
  const fichiers = [];
  let ecartes = Math.max(0, adresses.size - SCRIPTS_MAX);
  for (const url of [...adresses].slice(0, SCRIPTS_MAX)) {
    const rep = await client.lire(url);
    if (rep.erreur || rep.statut !== 200) ecartes++;
    else fichiers.push({ url, texte: rep.tampon.toString("utf8") });
  }
  return { fichiers, ecartes };
}

function lireCertificat(origine) {
  const u = new URL(origine);
  return new Promise((resoudre) => {
    // Le certificat est lu même refusé par le poste : c'est justement ce que l'on veut juger. Rien n'est envoyé ensuite.
    const s = tls.connect({ host: u.hostname, port: Number(u.port) || 443, servername: u.hostname, rejectUnauthorized: false }, () => {
      const cert = s.getPeerCertificate();
      s.destroy();
      resoudre(cert && cert.valid_to ? { debut: new Date(cert.valid_from), fin: new Date(cert.valid_to) } : { erreur: "certificat illisible" });
    });
    s.setTimeout(DELAI, () => s.destroy(new Error("délai dépassé")));
    s.on("error", (e) => resoudre({ erreur: e.code || e.message }));
  });
}

/** Les premiers octets seulement : le fichier entier n'est jamais téléchargé. */
async function debutDe(url, agent) {
  const r = await fetch(url, { redirect: "manual", headers: { "user-agent": agent, range: `bytes=0-${DEBUT_MAX - 1}` }, signal: AbortSignal.timeout(DELAI) });
  if (![200, 206].includes(r.status) || !r.body) {
    if (r.body) await r.body.cancel().catch(() => {});
    return { statut: r.status, debut: "" };
  }
  const lecteur = r.body.getReader();
  const morceaux = [];
  let taille = 0;
  while (taille < DEBUT_MAX) {
    const { done, value } = await lecteur.read();
    if (done) break;
    morceaux.push(value);
    taille += value.length;
  }
  await lecteur.cancel().catch(() => {});
  return { statut: r.status, debut: Buffer.concat(morceaux).subarray(0, DEBUT_MAX).toString("latin1") };
}

async function lireInternes(origine, agent) {
  const reponses = [];
  for (const { chemin } of FICHIERS_INTERNES) {
    const url = new URL(chemin, origine).href;
    try {
      reponses.push({ chemin, url, ...(await debutDe(url, agent)) });
    } catch (e) {
      reponses.push({ chemin, url, erreur: (e.cause && e.cause.code) || e.message, statut: null, debut: "" });
    }
  }
  return reponses;
}

const ABSENT = new Set(["ENODATA", "ENOTFOUND"]);

/** Une réponse « rien » du DNS est un fait ; une panne n'en est pas un et remonte. */
async function resoudreDns(nom, type) {
  try {
    const r = await dns.resolve(nom, type);
    return type === "TXT" ? r.map((x) => x.join("")) : r;
  } catch (e) {
    if (ABSENT.has(e.code)) return [];
    throw e;
  }
}

async function lireDns(hote) {
  if (HEBERGEURS.test(hote)) return { hebergeur: true };
  // app.exemple.ch : les e-mails sont le plus souvent ceux du domaine parent.
  let domaine = hote.replace(/^www\./i, "");
  try {
    let mx = await resoudreDns(domaine, "MX");
    while (!mx.length && domaine.split(".").length > 2) {
      domaine = domaine.split(".").slice(1).join(".");
      mx = await resoudreDns(domaine, "MX");
    }
    mx = mx.filter((x) => x.exchange && x.exchange !== "."); // « . » : le domaine déclare ne recevoir aucun e-mail
    if (!mx.length) return { domaine, mx: 0, txt: [], dmarc: [] };
    const [txt, propre] = await Promise.all([resoudreDns(domaine, "TXT"), resoudreDns(`_dmarc.${domaine}`, "TXT")]);
    // Un sous-domaine suit la consigne de son domaine parent.
    const parent = domaine.split(".").slice(-2).join(".");
    const dmarc = propre.length || parent === domaine ? propre : await resoudreDns(`_dmarc.${parent}`, "TXT");
    return { domaine, mx: mx.length, txt, dmarc };
  } catch (e) {
    return { erreur: e.code || e.message };
  }
}

module.exports = { lireScripts, lireCertificat, lireInternes, lireDns };
