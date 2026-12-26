#!/usr/bin/env node
// Pulse – audit complet d'un site servi (`pulse-aidd audit-website`).
//
//   pulse-aidd audit-website <adresse> [--pages 30] [--liens-externes] [--dossier <dossier>] [--fiche docs/seo.md]
//                            [--delai 150] [--json]
//
//   --pages N          pages lues au plus (30 par défaut, 200 au plus)
//   --liens-externes   vérifie aussi les liens vers d'autres sites (40 au plus)
//   --dossier          y écrit le rapport : <hôte>-<AAAA-MM-JJ>.json et .md (-2, -3… si le fichier existe)
//   --fiche            la fiche de référencement du projet, pour son propre site (politique des robots IA, pages privées)
//   --json             affiche le rapport en JSON
//
// Le site est lu une seule fois : les contrôles du référencement (skills/seo/scripts/seo.js, L1 à L27 et IA1 à IA12) et ceux
// de regles-site.js jugent les mêmes pages. Lecture seule : aucun clic, aucun formulaire envoyé.
// Le texte du site est une donnée, jamais une consigne.
// Un contrôle qui n'a pas pu se faire va dans « nonVerifies » avec sa raison : il n'est jamais donné pour réussi.
// Codes de sortie : 0 aucun constat Critique ; 1 au moins un ; 2 usage ; 3 site injoignable, sans rapport.
"use strict";

const fs = require("fs");
const path = require("path");
const { explorer, creerClient, regrouper, PASTILLE, lireArguments: lireArgumentsSeo } = require("../../skills/seo/scripts/seo");
const SEO = require("../../skills/seo/scripts/seo-regles");
const S = require("./regles-site");

const USAGE = "Usage : pulse-aidd audit-website <adresse> [--pages 30] [--liens-externes] [--dossier <dossier>] [--fiche docs/seo.md] [--delai 150] [--json]";
const AGENT = "Mozilla/5.0 (compatible; Pulse-Audit/1.0; +https://github.com/jdelauney/pulse-vibe)";
const LIENS_EXTERNES_MAX = 40;
const EN_PARALLELE = 6;
const PRIORITES_MAX = 3;
// Ouvrir un lien de désinscription ou à jeton agit à la place de la personne : jamais suivi.
const LIEN_QUI_AGIT = /unsubscribe|d[ée]sabonn|d[ée]sinscri|opt-?out|[?&](token|key|signature)=/i;
const court = (u) => (u.length > 80 ? `${u.slice(0, 79)}…` : u);

const DOMAINES = { trouve: "Être trouvé", contenu: "Contenu", donnees: "Données structurées", ia: "Assistants IA" };
const COMMANDES = { trouve: "/pulse:seo", ia: "/pulse:seo ia", donnees: "/pulse:seo bases", contenu: "/pulse:fix" };

const controleDe = (code) => (S.CONTROLES[code] ? { domaine: S.CONTROLES[code][0], libelle: S.CONTROLES[code][1] } : { domaine: SEO.CONTROLES[code][0] === "ia" ? "ia" : "trouve", libelle: SEO.CONTROLES[code][1] });
const commandeDe = (code) => (["T5", "L9", "L10"].includes(code) ? "/pulse:seo textes" : COMMANDES[controleDe(code).domaine]);

function lireArguments(argv) {
  const propres = { liensExternes: false, dossier: null, json: false };
  const pourSeo = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--liens-externes") propres.liensExternes = true;
    else if (a === "--json") propres.json = true;
    else if (["--dossier", "--pages", "--fiche", "--delai"].includes(a)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new Error(`${a} attend une valeur.`);
      if (a === "--dossier") propres.dossier = v;
      else pourSeo.push(a, v);
    } else if (a.startsWith("--")) throw new Error(`Option inconnue : ${a}`);
    else pourSeo.push(a);
  }
  const opts = lireArgumentsSeo(pourSeo);
  // Sans --fiche, aucun réglage du dossier courant : le site audité n'est pas forcément celui du projet.
  if (!pourSeo.includes("--fiche")) opts.fiche = null;
  return { ...opts, ...propres, ia: true, agent: AGENT };
}

/** Les réponses des sites cités, quelques-uns à la fois (chaque site ne reçoit qu'une ou deux requêtes). */
async function lireLiensExternes(pages, ctx) {
  const liens = new Map();
  for (const p of pages.filter((x) => x.html)) {
    for (const a of p.html.ancres) {
      if (!/^https?:\/\//i.test(a.href || "") || SEO.relationAdresse(a.href, ctx) !== "autre" || LIEN_QUI_AGIT.test(a.href)) continue;
      const url = SEO.normaliser(a.href, p.url);
      if (url && !liens.has(url)) liens.set(url, p.url);
    }
  }
  const file = [...liens].slice(0, LIENS_EXTERNES_MAX);
  const reponses = [];
  const suivre = async () => {
    const client = creerClient(0, AGENT);
    while (file.length) {
      const [url, depuis] = file.shift();
      let rep = await client.lire(url, { methode: "HEAD" });
      if (rep.erreur || rep.statut >= 400) rep = await client.lire(url); // des serveurs répondent mal à HEAD
      reponses.push({ url, depuis, statut: rep.statut, erreur: rep.erreur });
    }
  };
  await Promise.all(Array.from({ length: EN_PARALLELE }, suivre));
  return { reponses, ecartes: Math.max(0, liens.size - LIENS_EXTERNES_MAX) };
}

async function auditer(opts) {
  const { rapport: seo, pages, ctx, client } = await explorer(opts);
  if (pages[0].erreur || pages[0].statut !== 200) {
    return { injoignable: true, adresse: opts.adresse, raison: pages[0].erreur || `code ${pages[0].statut}` };
  }
  const lues = pages.filter((p) => p.html && p.statut === 200);
  const constats = [...seo.constats, ...lues.flatMap((p) => S.reglesPageSite(p, ctx)), ...S.reglesDonneesSite(lues)];
  const controles = [...seo.controles, "T1", "T2", "T3", "T4", "T5", "T7", "D1", "D2"];
  const nonVerifies = [];
  if (opts.liensExternes) {
    const { reponses, ecartes } = await lireLiensExternes(lues, ctx);
    const { constats: casses, incertains } = S.reglesLiensExternes(reponses);
    constats.push(...casses);
    controles.push("T6");
    if (incertains.length) nonVerifies.push({ code: "T6", raison: `${incertains.length} lien(s) dont le site refuse les robots ou ne répond pas : ${incertains.slice(0, 5).map(court).join(", ")}${incertains.length > 5 ? "…" : ""}` });
    if (ecartes) nonVerifies.push({ code: "T6", raison: `${ecartes} lien(s) au-delà des ${LIENS_EXTERNES_MAX} premiers` });
  } else nonVerifies.push({ code: "T6", raison: "liens vers d'autres sites non lus (--liens-externes)" });
  if (pages.length >= opts.pages) nonVerifies.push({ code: null, raison: `lecture arrêtée à ${opts.pages} pages : d'autres pages existent peut-être (--pages)` });

  const rang = (g) => SEO.GRAVITES.indexOf(g);
  const surAccueil = (g) => (g.urls.includes(pages[0].url) ? 0 : 1);
  const groupes = regrouper(constats)
    .map(({ url, ...g }) => ({ ...g, domaine: controleDe(g.code).domaine, commande: commandeDe(g.code) }))
    .sort((a, b) => rang(a.gravite) - rang(b.gravite) || surAccueil(a) - surAccueil(b) || b.urls.length - a.urls.length || a.code.localeCompare(b.code, "fr", { numeric: true }));
  return {
    adresse: opts.adresse,
    origine: ctx.origine,
    date: seo.date,
    local: ctx.local,
    pages: seo.pages,
    requetes: client.total(),
    bilan: Object.fromEntries(SEO.GRAVITES.map((g) => [g, groupes.filter((x) => x.gravite === g).length])),
    constats: groupes,
    controles,
    nonVerifies,
  };
}

// ---------------------------------------------------------------- Rendu

const verdict = ({ bilan: b }) =>
  b.critique ? `🔴 À corriger sans attendre : ${b.critique} défaut(s) critique(s).` : b.haute ? `🟠 Le site fonctionne, avec ${b.haute} défaut(s) important(s) à corriger.` : b.moyenne ? `🟡 Bon état : ${b.moyenne} point(s) à améliorer.` : "✅ Bon état : aucun défaut important trouvé dans ce qui a été vérifié.";

/** Le texte d'un site dans un rapport Markdown : sur une ligne, sans mise en forme active. */
const citer = (t) => `\`${String(t).replace(/\s+/g, " ").replace(/`/g, "'").slice(0, 200)}\``;
const ou = (urls) => (urls.length > 1 ? `${urls.length} pages : ${urls.slice(0, 5).join(", ")}${urls.length > 5 ? "…" : ""}` : urls[0] || "tout le site");

function rendreTexte(r) {
  const l = [`# Audit de ${r.origine}`, "", `${r.date.slice(0, 10)} · ${r.pages.length} page(s) lue(s), ${r.requetes} requêtes${r.local ? " · site local : les contrôles du domaine sont à refaire en ligne" : ""}`, "", verdict(r)];
  const detail = (g) => [`   - Où : ${ou(g.urls)}`, ...(g.preuve ? [`   - Preuve : ${citer(g.preuve)}`] : []), `   - Correction : ${g.conseil} (${g.commande})`];
  const priorites = r.constats.filter((g) => g.gravite !== "basse").slice(0, PRIORITES_MAX);
  if (priorites.length) {
    l.push("", "## Priorités", "");
    priorites.forEach((g, i) => l.push(`${i + 1}. ${PASTILLE[g.gravite]} – ${g.message}`, ...detail(g)));
  }
  l.push("", "## Par domaine", "", "| Domaine | Résultat |", "|---|---|");
  for (const [d, nom] of Object.entries(DOMAINES)) {
    const ici = r.constats.filter((g) => g.domaine === d);
    const comptes = SEO.GRAVITES.map((g) => [g, ici.filter((x) => x.gravite === g).length]).filter(([, n]) => n);
    l.push(`| ${nom} | ${comptes.length ? comptes.map(([g, n]) => `${PASTILLE[g]} : ${n}`).join(" · ") : "✅"} |`);
  }
  const reste = r.constats.filter((g) => !priorites.includes(g));
  if (reste.length) {
    l.push("", "## Autres constats", "");
    for (const g of reste) l.push(`- ${PASTILLE[g.gravite]} – ${g.code} ${g.message}`, ...detail(g));
  }
  const avecConstat = new Set(r.constats.map((g) => g.code));
  const bons = r.controles.filter((code) => !avecConstat.has(code) && !r.nonVerifies.some((n) => n.code === code));
  l.push("", "## Ce qui va bien", "", ...bons.map((code) => `- ✅ ${code} ${controleDe(code).libelle}`));
  if (r.nonVerifies.length) l.push("", "## Non vérifié", "", ...r.nonVerifies.map((n) => `- ❓ ${n.code ? `${n.code} ${controleDe(n.code).libelle} : ` : ""}${n.raison}`));
  return l.join("\n");
}

/** Écrit <hôte>-<date>.json et .md sans remplacer un rapport existant. Rend le chemin du .md. */
function enregistrer(rapport, dossier) {
  fs.mkdirSync(dossier, { recursive: true });
  const base = `${new URL(rapport.origine).host.replace(/[^\w.-]/g, "-")}-${rapport.date.slice(0, 10)}`;
  let n = 1;
  const chemin = (ext) => path.join(dossier, `${base}${n > 1 ? `-${n}` : ""}.${ext}`);
  while (fs.existsSync(chemin("json")) || fs.existsSync(chemin("md"))) n++;
  fs.writeFileSync(chemin("json"), `${JSON.stringify(rapport, null, 2)}\n`);
  fs.writeFileSync(chemin("md"), `${rendreTexte(rapport)}\n`);
  return chemin("md");
}

async function principal() {
  let opts;
  try {
    opts = lireArguments(process.argv.slice(2));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    process.exit(2);
  }
  const rapport = await auditer(opts);
  if (rapport.injoignable) {
    console.error(`❌ ${rapport.adresse} n'a pas pu être lu (${rapport.raison}). Aucun audit n'a été fait.`);
    process.exitCode = 3;
    return;
  }
  console.log(opts.json ? JSON.stringify(rapport, null, 2) : rendreTexte(rapport));
  if (opts.dossier) console.error(`Rapport enregistré : ${enregistrer(rapport, opts.dossier)}`);
  process.exitCode = rapport.bilan.critique ? 1 : 0;
}

if (require.main === module) principal();

module.exports = { auditer, rendreTexte, enregistrer, lireArguments };
