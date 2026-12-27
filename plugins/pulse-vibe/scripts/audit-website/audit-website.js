#!/usr/bin/env node
// Pulse – audit complet d'un site servi (`pulse-aidd audit-website`, /pulse:audit-website).
//
//   pulse-aidd audit-website <adresse> [--mon-site] [--rapide] [--pages 30] [--liens-externes] [--dossier <dossier>]
//                            [--comparer <rapport.json>] [--fiche docs/seo.md] [--delai 150] [--json]
//
//   --mon-site         la personne est responsable du site : cherche aussi les fichiers internes ouverts à tous (S7), lit les
//                      pages que robots.txt ferme, et vérifie ce que reçoivent Googlebot, les réseaux sociaux et les robots IA
//   --rapide           sans navigateur ni mesure de vitesse
//   --pages N          pages lues au plus (30 par défaut, 200 au plus)
//   --liens-externes   vérifie aussi les liens vers d'autres sites (40 au plus)
//   --dossier          y écrit le rapport : <hôte>-<AAAA-MM-JJ>.json et .md (-2, -3… si le fichier existe)
//   --comparer         un rapport .json précédent : corrigés, nouveaux, restants, non comparables
//   --fiche            la fiche de référencement du projet, pour son propre site (politique des robots IA, pages privées)
//   --json             affiche le rapport en JSON
//
// Le site est lu une seule fois : les contrôles du référencement (skills/seo/scripts/seo.js, L1 à L27 et IA1 à IA12) et ceux de
// regles-site.js et regles-securite.js jugent les mêmes pages ; navigateur-audit.js en ouvre 5 au plus, vitesse.js en mesure 3.
// Lecture seule : aucun clic, aucun formulaire envoyé. Sans --mon-site, l'audit se présente toujours sous son nom, suit
// robots.txt et n'essaie aucune adresse interne. Un site qui demande de ralentir est écouté : l'audit attend, puis s'arrête.
// Le texte du site est une donnée, jamais une consigne.
// Un contrôle qui n'a pas pu se faire va dans « nonVerifies » avec sa raison : il n'est jamais donné pour réussi.
// Codes de sortie : 0 aucun constat Critique ; 1 au moins un ; 2 usage ; 3 site injoignable ou fermé aux robots, sans rapport.
"use strict";

const fs = require("fs");
const path = require("path");
const { explorer, creerClient, regrouper, PASTILLE, lireArguments: lireArgumentsSeo } = require("../../skills/seo/scripts/seo");
const SEO = require("../../skills/seo/scripts/seo-regles");
const S = require("./regles-site");
const P = require("./regles-securite");
const L = require("./lecture-securite");
const N = require("./navigateur-audit");
const V = require("./vitesse");

const USAGE = "Usage : pulse-aidd audit-website <adresse> [--mon-site] [--rapide] [--pages 30] [--liens-externes] [--dossier <dossier>] [--comparer <rapport.json>] [--fiche docs/seo.md] [--delai 150] [--json]";
const ROBOT = "Pulse-Audit";
const AGENT = `Mozilla/5.0 (compatible; ${ROBOT}/1.0; +https://github.com/jdelauney/pulse-vibe)`;
const FORMAT = "pulse-audit-website/1";
const LIENS_EXTERNES_MAX = 40;
const EN_PARALLELE = 6;
const PRIORITES_MAX = 3;
const PAGES_NAVIGATEUR = 5;
const PAGES_VITESSE = 3;
// Ouvrir un lien de désinscription ou à jeton agit à la place de la personne : jamais suivi.
const LIEN_QUI_AGIT = /unsubscribe|d[ée]sabonn|d[ée]sinscri|opt-?out|[?&](token|key|signature)=/i;
const court = (u) => (u.length > 80 ? `${u.slice(0, 79)}…` : u);

const DOMAINES = { securite: "Sécurité", contenu: "Contenu", ecran: "Écran", accessibilite: "Accessibilité", vitesse: "Vitesse", trouve: "Être trouvé", donnees: "Données structurées", ia: "Assistants IA", emails: "E-mails du domaine" };
const COMMANDES = { securite: "/pulse:security", contenu: "/pulse:fix", ecran: "/pulse:ui audit", accessibilite: "/pulse:ui audit", vitesse: "/pulse:perf corriger", trouve: "/pulse:seo", donnees: "/pulse:seo bases", ia: "/pulse:seo ia", emails: "chez votre fournisseur de domaine" };
const COMMANDES_PAR_CODE = { T5: "/pulse:seo textes", L9: "/pulse:seo textes", L10: "/pulse:seo textes", S1: "/pulse:secrets", S4: "/pulse:security entetes", S7: "/pulse:secrets" };
const PROPRES = { ...S.CONTROLES, ...P.CONTROLES, ...N.CONTROLES, ...V.CONTROLES };

const controleDe = (code) => (PROPRES[code] ? { domaine: PROPRES[code][0], libelle: PROPRES[code][1] } : { domaine: SEO.CONTROLES[code][0] === "ia" ? "ia" : "trouve", libelle: SEO.CONTROLES[code][1] });
const commandeDe = (code) => COMMANDES_PAR_CODE[code] || COMMANDES[controleDe(code).domaine];

// Site qui demande de ralentir : ces contrôles jugent les pages déjà reçues, les autres demandaient encore des lectures.
const SANS_RESEAU = /^(L(1|4|9|10|11|12|13|14|15|17|20|21|24)|T[1-57]|D\d|S[2-5])$/;

function lireArguments(argv) {
  const propres = { liensExternes: false, dossier: null, json: false, monSite: false, rapide: false, comparer: null };
  const drapeaux = { "--liens-externes": "liensExternes", "--json": "json", "--mon-site": "monSite", "--rapide": "rapide" };
  const pourSeo = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (drapeaux[a]) propres[drapeaux[a]] = true;
    else if (["--dossier", "--comparer", "--pages", "--fiche", "--delai"].includes(a)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith("--")) throw new Error(`${a} attend une valeur.`);
      if (a === "--dossier" || a === "--comparer") propres[a.slice(2)] = v;
      else pourSeo.push(a, v);
    } else if (a.startsWith("--")) throw new Error(`Option inconnue : ${a}`);
    else pourSeo.push(a);
  }
  const opts = lireArgumentsSeo(pourSeo);
  // Sans --fiche, aucun réglage du dossier courant : le site audité n'est pas forcément celui du projet.
  if (!pourSeo.includes("--fiche")) opts.fiche = null;
  opts.adresse = new URL(opts.adresse).href;
  const local = SEO.estHoteLocal(new URL(opts.adresse).hostname);
  return { ...opts, ...propres, ia: true, agent: AGENT, brut: true, client: { ralentir: true, publicSeulement: !local }, respecterRobots: propres.monSite ? null : ROBOT, sansDeguisement: !propres.monSite };
}

/** Les réponses des sites cités, quelques-uns à la fois (chaque site ne reçoit qu'une ou deux requêtes). */
async function lireLiensExternes(pages, ctx) {
  const liens = new Map();
  for (const p of pages) {
    for (const a of p.html.ancres) {
      if (!/^https?:\/\//i.test(a.href || "") || SEO.relationAdresse(a.href, ctx) !== "autre" || LIEN_QUI_AGIT.test(a.href)) continue;
      const url = SEO.normaliser(a.href, p.url);
      if (url && !liens.has(url)) liens.set(url, p.url);
    }
  }
  const file = [...liens].slice(0, LIENS_EXTERNES_MAX);
  const reponses = [];
  const suivre = async () => {
    const client = creerClient(0, AGENT, { publicSeulement: true });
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

async function auditer(opts, { avancer = () => {} } = {}) {
  avancer("Lecture des pages…");
  const { rapport: seo, pages, ctx, client, fermees } = await explorer(opts);
  if (pages[0].erreur || pages[0].statut !== 200) return { injoignable: true, adresse: opts.adresse, raison: pages[0].erreur || `code ${pages[0].statut}` };
  const lues = pages.filter((p) => p.html && p.statut === 200);
  const constats = [...seo.constats];
  const controles = new Set(seo.controles);
  const nonVerifies = [];
  const juger = (codes, liste) => {
    codes.forEach((x) => controles.add(x));
    constats.push(...liste);
  };
  const passer = (code, raison) => nonVerifies.push({ code, raison });

  juger(["T1", "T2", "T3", "T4", "T5", "T7"], lues.flatMap((p) => S.reglesPageSite(p, ctx)));
  juger(["D1", "D2"], S.reglesDonneesSite(lues));

  // Sécurité vue de l'extérieur
  const https = ctx.origine.startsWith("https:");
  if (https) juger(["S2", "S3"], lues.flatMap((p) => P.reglesClair(p, ctx)));
  else ["S2", "S3"].forEach((x) => passer(x, "le site lu n'est pas en https"));
  if (ctx.local) passer("S4", "site local : à vérifier en ligne");
  else juger(["S4"], P.reglesEntetes(pages[0], ctx));
  juger(["S5"], lues.flatMap((p) => P.reglesCookies(p, ctx)));
  const scripts = await L.lireScripts(lues, ctx, client);
  juger(["S1"], P.reglesSecrets([...lues.map((p) => ({ url: p.url, texte: p.brut })), ...scripts.fichiers]));
  if (scripts.ecartes) passer("S1", `${scripts.ecartes} script(s) non lus`);
  if (ctx.local) passer("S6", "site local : à vérifier en ligne");
  else {
    const certificat = https ? await L.lireCertificat(ctx.origine) : null;
    if (certificat && certificat.erreur) passer("S6", certificat.erreur);
    else juger(["S6"], P.reglesCertificat(certificat, ctx.origine, new Date()));
  }
  if (opts.monSite) {
    const reponses = await L.lireInternes(ctx.origine, AGENT);
    const perdues = reponses.filter((r) => r.erreur);
    juger(["S7"], P.reglesFichiersInternes(reponses));
    if (perdues.length) passer("S7", `${perdues.length} adresse(s) sans réponse`);
  } else passer("S7", "cherché seulement sur son propre site (--mon-site)");

  // E-mails du domaine
  const dns = ctx.local ? { local: true } : await L.lireDns(new URL(ctx.origine).hostname);
  const sansDns = dns.local ? "site local : à vérifier en ligne" : dns.hebergeur ? "adresse prêtée par l'hébergeur, sans e-mails à elle" : dns.erreur ? `le DNS n'a pas répondu (${dns.erreur})` : dns.mx ? null : `${dns.domaine} ne reçoit pas d'e-mails`;
  if (sansDns) ["M1", "M2"].forEach((x) => passer(x, sansDns));
  else {
    juger(["M1", "M2"], P.reglesEmails(dns));
    passer(null, `Signature des e-mails (DKIM) de ${dns.domaine} : impossible à voir d'ici, à vérifier chez votre fournisseur d'e-mail`);
  }

  if (opts.liensExternes) {
    avancer("Liens vers d'autres sites…");
    const { reponses, ecartes } = await lireLiensExternes(lues, ctx);
    const { constats: casses, incertains } = S.reglesLiensExternes(reponses);
    juger(["T6"], casses);
    if (incertains.length) passer("T6", `${incertains.length} lien(s) dont le site refuse les robots ou ne répond pas : ${incertains.slice(0, 5).map(court).join(", ")}${incertains.length > 5 ? "…" : ""}`);
    if (ecartes) passer("T6", `${ecartes} lien(s) au-delà des ${LIENS_EXTERNES_MAX} premiers`);
  } else passer("T6", "liens vers d'autres sites non lus (--liens-externes)");

  // Le navigateur et la vitesse : quelques pages, une par modèle
  let ouvertes = [];
  let clavier = [];
  let mesurees = [];
  let aVerifier = [];
  const arret = client.arret();
  const sansNavigateur = opts.rapide ? "audit rapide" : arret;
  if (sansNavigateur) [...Object.keys(N.CONTROLES), ...Object.keys(V.CONTROLES)].forEach((x) => passer(x, sansNavigateur));
  else {
    const choisies = N.choisirPages(lues, PAGES_NAVIGATEUR);
    avancer(`Écran et accessibilité : ${choisies.length} page(s) dans le navigateur…`);
    const vu = await N.regarderPages(choisies);
    juger(Object.keys(N.CONTROLES).filter((x) => !vu.nonVerifies.some((n) => n.code === x)), vu.constats);
    nonVerifies.push(...vu.nonVerifies);
    ouvertes = vu.ouvertes;
    clavier = vu.clavier;
    aVerifier = vu.aVerifier || [];
    avancer(`Vitesse : ${Math.min(PAGES_VITESSE, choisies.length)} page(s), 3 passages chacune (environ 30 s par passage)…`);
    const v = await V.mesurer(choisies.slice(0, PAGES_VITESSE));
    if (v.erreur) Object.keys(V.CONTROLES).forEach((x) => passer(x, v.erreur));
    else {
      juger(Object.keys(V.CONTROLES), V.constatsVitesse(v.mesure));
      mesurees = v.mesure.pages.map((p) => ({ url: p.url, lcp: p.mediane.lcp, cls: p.mediane.cls, tbt: p.mediane.tbt, instable: p.instable }));
      if (v.mesure.echecs.length) passer(null, `Vitesse non mesurée : ${v.mesure.echecs.map((e) => e.url).join(", ")}`);
    }
  }

  if (opts.sansDeguisement) for (const code of ["L19", "IA4", "IA5", "IA6"]) passer(code, "demande de se présenter sous le nom d'un autre robot, seulement sur son propre site (--mon-site)");
  if (fermees) passer(null, `${fermees} page(s) que robots.txt ferme aux robots, laissées de côté`);
  if (pages.length >= opts.pages) passer(null, `Lecture arrêtée à ${opts.pages} page(s) : d'autres existent peut-être (--pages)`);
  let gardes = constats;
  if (arret) {
    const perdus = [...controles].filter((x) => (SEO.CONTROLES[x] || x === "S1" || x === "S7") && !SANS_RESEAU.test(x));
    // Un secret trouvé reste un secret : seule son absence n'est plus prouvée.
    gardes = constats.filter((x) => !perdus.includes(x.code) || x.code === "S1" || x.code === "S7");
    perdus.forEach((x) => passer(x, arret));
  }

  const rang = (g) => SEO.GRAVITES.indexOf(g);
  const surAccueil = (g) => (g.urls.includes(pages[0].url) ? 0 : 1);
  const groupes = regrouper(gardes)
    .map(({ url, ...g }) => ({ ...g, domaine: controleDe(g.code).domaine, commande: commandeDe(g.code) }))
    .sort((a, b) => rang(a.gravite) - rang(b.gravite) || surAccueil(a) - surAccueil(b) || b.urls.length - a.urls.length || a.code.localeCompare(b.code, "fr", { numeric: true }));
  return {
    format: FORMAT,
    adresse: opts.adresse,
    origine: ctx.origine,
    date: seo.date,
    local: ctx.local,
    monSite: opts.monSite,
    pages: arret ? seo.pages.filter((p) => !p.erreur) : seo.pages,
    ouvertes,
    clavier,
    vitesse: mesurees,
    requetes: client.total(),
    bilan: Object.fromEntries(SEO.GRAVITES.map((g) => [g, groupes.filter((x) => x.gravite === g).length])),
    constats: groupes,
    controles: [...controles],
    nonVerifies,
    aVerifier,
  };
}

// ---------------------------------------------------------------- Comparaison

/** Un constat garde son identité quand seul un nombre change (« 3 image(s)… », puis « 1 image(s)… »). */
const identite = (g) => `${g.code}|${g.message.replace(/\d+([.,]\d+)?/g, "#")}`;

function comparer(avant, apres) {
  if (avant.format !== FORMAT) throw new Error("--comparer attend un rapport .json de pulse-aidd audit-website.");
  if (new URL(avant.origine).host !== new URL(apres.origine).host) throw new Error(`--comparer : ce rapport est celui de ${avant.origine}.`);
  const juge = (r, g) => {
    const lu = new Set([...(g.code === "E5" ? r.clavier : ["E", "X"].includes(g.code[0]) ? r.ouvertes : g.code[0] === "V" ? r.vitesse.map((v) => v.url) : r.pages.map((p) => p.url)), r.origine]);
    return r.controles.includes(g.code) && !r.nonVerifies.some((n) => n.code === g.code) && g.urls.every((u) => lu.has(u) || !u.startsWith(r.origine) || /\/robots\.txt$|\.js(\?|$)/.test(u));
  };
  const la = new Set(avant.constats.map(identite));
  const ici = new Set(apres.constats.map(identite));
  const partis = avant.constats.filter((g) => !ici.has(identite(g)));
  const venus = apres.constats.filter((g) => !la.has(identite(g)));
  const nom = (g) => `${g.code} ${g.message}`;
  return {
    date: avant.date,
    corriges: partis.filter((g) => juge(apres, g)).map(nom),
    nouveaux: venus.filter((g) => juge(avant, g)).map(nom),
    restants: apres.constats.filter((g) => la.has(identite(g))).map(nom),
    nonComparables: [...partis.filter((g) => !juge(apres, g)), ...venus.filter((g) => !juge(avant, g))].map(nom),
  };
}

// ---------------------------------------------------------------- Rendu

const verdict = ({ bilan: b }) =>
  b.critique ? `🔴 À corriger sans attendre : ${b.critique} défaut(s) critique(s).` : b.haute ? `🟠 Le site fonctionne, avec ${b.haute} défaut(s) important(s) à corriger.` : b.moyenne ? `🟡 Bon état : ${b.moyenne} point(s) à améliorer.` : "✅ Bon état : aucun défaut important trouvé dans ce qui a été vérifié.";

/** Le texte d'un site dans un rapport Markdown : sur une ligne, sans mise en forme active. */
const citer = (t) => `\`${String(t).replace(/\s+/g, " ").replace(/`/g, "'").slice(0, 200)}\``;
const ou = (urls) => (urls.length > 1 ? `${urls.length} pages : ${urls.slice(0, 5).join(", ")}${urls.length > 5 ? "…" : ""}` : urls[0] || "tout le site");

/** Trois priorités au plus, une par contrôle : le même défaut sous deux formes n'en prend pas deux. */
function prioritesDe(constats) {
  const choisies = [];
  for (const g of constats) if (g.gravite !== "basse" && choisies.length < PRIORITES_MAX && !choisies.some((x) => x.code === g.code)) choisies.push(g);
  return choisies;
}

function rendreTexte(r) {
  const vues = [`${r.pages.length} page(s) lue(s)`, ...(r.ouvertes.length ? [`${r.ouvertes.length} ouverte(s) dans le navigateur`] : []), ...(r.vitesse.length ? [`${r.vitesse.length} mesurée(s)`] : [])];
  const l = [`# Audit de ${r.origine}`, "", `${r.date.slice(0, 10)} · ${vues.join(", ")}${r.local ? " · site local : les contrôles du domaine sont à refaire en ligne" : ""}`, "", verdict(r)];
  const detail = (g) => [`   - Où : ${ou(g.urls)}`, ...(g.preuve ? [`   - Preuve : ${citer(g.preuve)}`] : []), `   - Correction : ${g.conseil}${g.conseil.includes(g.commande) ? "" : ` (${g.commande})`}`];
  const priorites = prioritesDe(r.constats);
  if (priorites.length) {
    l.push("", "## Priorités", "");
    priorites.forEach((g, i) => l.push(`${i + 1}. ${PASTILLE[g.gravite]} – ${g.code} ${g.message}`, ...detail(g)));
  }
  if (r.comparaison) {
    const x = r.comparaison;
    l.push("", `## Depuis le ${x.date.slice(0, 10)}`, "", `Corrigés : ${x.corriges.length} · nouveaux : ${x.nouveaux.length} · restants : ${x.restants.length} · non comparables : ${x.nonComparables.length}`, "");
    for (const [titre, liste] of [["✅ Corrigé", x.corriges], ["🆕 Nouveau", x.nouveaux], ["❓ Non comparable (contrôle ou page absents d'un côté)", x.nonComparables]]) for (const nom of liste) l.push(`- ${titre} : ${nom}`);
  }
  l.push("", "## Par domaine", "", "| Domaine | Résultat |", "|---|---|");
  const saute = (code) => r.nonVerifies.some((n) => n.code === code);
  for (const [d, nom] of Object.entries(DOMAINES)) {
    const ici = r.constats.filter((g) => g.domaine === d);
    const comptes = SEO.GRAVITES.map((g) => [g, ici.filter((x) => x.gravite === g).length]).filter(([, n]) => n);
    const faits = r.controles.some((x) => controleDe(x).domaine === d && !saute(x));
    const manques = r.nonVerifies.some((n) => n.code && controleDe(n.code).domaine === d);
    l.push(`| ${nom} | ${comptes.length ? comptes.map(([g, n]) => `${PASTILLE[g]} : ${n}`).join(" · ") : faits ? "✅" : "❓ non vérifié"}${(comptes.length || faits) && manques ? " · ❓ en partie" : ""} |`);
  }
  if (r.vitesse.length) {
    l.push("", "## Vitesse simulée sur téléphone (médiane de 3 passages)", "", "| Page | Contenu principal (LCP) | Stabilité (CLS) | Blocage (TBT) |", "|---|---|---|---|");
    for (const v of r.vitesse) l.push(`| ${v.url}${v.instable.length ? " ⚠️ instable" : ""} | ${typeof v.lcp === "number" ? `${(v.lcp / 1000).toFixed(1).replace(".", ",")} s` : "—"} | ${typeof v.cls === "number" ? v.cls.toFixed(2).replace(".", ",") : "—"} | ${typeof v.tbt === "number" ? `${Math.round(v.tbt)} ms` : "—"} |`);
  }
  const reste = r.constats.filter((g) => !priorites.includes(g));
  if (reste.length) {
    l.push("", "## Autres constats", "");
    for (const g of reste) l.push(`- ${PASTILLE[g.gravite]} – ${g.code} ${g.message}`, ...detail(g));
  }
  const avecConstat = new Set(r.constats.map((g) => g.code));
  const bons = r.controles.filter((code) => !avecConstat.has(code) && !saute(code));
  if (bons.length) l.push("", "## Ce qui va bien", "", ...bons.map((code) => `- ✅ ${code} ${controleDe(code).libelle}`));
  if (r.nonVerifies.length || r.aVerifier.length) {
    const parRaison = new Map();
    for (const n of r.nonVerifies) parRaison.set(n.raison, [...(parRaison.get(n.raison) || []), ...(n.code ? [`${n.code} ${controleDe(n.code).libelle}`] : [])]);
    l.push("", "## Non vérifié", "", ...[...parRaison].map(([raison, noms]) => `- ❓ ${noms.length ? `${noms.join(" ; ")} : ` : ""}${raison}`), ...r.aVerifier.map((x) => `- 👁️ À regarder à l'œil : ${x}`));
  }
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

const CERTIFICAT_REFUSE = /CERT_HAS_EXPIRED|UNABLE_TO_VERIFY|SELF_SIGNED|ERR_TLS_CERT/;

async function principal() {
  let opts;
  let avant = null;
  try {
    opts = lireArguments(process.argv.slice(2));
    if (opts.comparer) avant = JSON.parse(fs.readFileSync(opts.comparer, "utf8"));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    process.exit(2);
  }
  const rapport = await auditer(opts, { avancer: (t) => console.error(t) });
  if (rapport.injoignable) {
    console.error(`❌ ${rapport.adresse} n'a pas pu être lu (${rapport.raison}). Aucun audit n'a été fait.`);
    if (CERTIFICAT_REFUSE.test(rapport.raison)) console.error("🔴 Son certificat de sécurité est refusé : vos visiteurs voient une alerte à la place du site. À corriger d'abord chez l'hébergeur.");
    process.exitCode = 3;
    return;
  }
  if (avant) {
    try {
      rapport.comparaison = comparer(avant, rapport);
    } catch (e) {
      console.error(e.message);
    }
  }
  console.log(opts.json ? JSON.stringify(rapport, null, 2) : rendreTexte(rapport));
  if (opts.dossier) console.error(`Rapport enregistré : ${enregistrer(rapport, opts.dossier)}`);
  process.exitCode = rapport.bilan.critique ? 1 : 0;
}

if (require.main === module) principal();

module.exports = { auditer, comparer, rendreTexte, enregistrer, lireArguments, FORMAT };
