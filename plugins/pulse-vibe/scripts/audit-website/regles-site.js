// Pulse – contrôles propres à l'audit d'un site (`pulse-aidd audit-website`), fonctions pures, sans réseau.
// Le contenu (T1 à T7) et les données structurées (D1, D2) ; le référencement vient de skills/seo/scripts/seo-regles.js.
//
// Une « page » et le « contexte » sont ceux de seo-regles.js. Un « constat » : { code, gravite, message, conseil, url?, preuve? } ;
// le message est le même d'une page à l'autre (les constats se regroupent), l'extrait propre à la page va dans « preuve ».
// Un contrôle ajouté ici naît avec ses exemples : tests/regles/audit-website.js.
"use strict";

const { relationAdresse } = require("../../skills/seo/scripts/seo-regles");

const CONTROLES = {
  T1: ["contenu", "Aucun code brut dans le texte affiché"],
  T2: ["contenu", "Aucun texte oublié (Lorem ipsum, undefined…)"],
  T3: ["contenu", "Aucun lien d'attente ou de travail"],
  T4: ["contenu", "Téléphones et e-mails : le lien correspond au texte"],
  T5: ["contenu", "Descriptions : l'essentiel au début"],
  T6: ["contenu", "Aucun lien cassé vers un autre site"],
  T7: ["contenu", "Politique de confidentialité à portée des formulaires"],
  D1: ["donnees", "Une seule version des coordonnées dans les données structurées"],
  D2: ["donnees", "Organisation et site identifiés d'une page à l'autre"],
};

const c = (code, gravite, message, conseil, url, preuve) => ({ code, gravite, message, conseil, ...(url ? { url } : {}), ...(preuve ? { preuve } : {}) });

/** L'extrait autour d'un motif trouvé, sur une ligne. */
function extrait(texte, debut, longueur) {
  const de = Math.max(0, debut - 20);
  const a = Math.min(texte.length, debut + longueur + 40);
  return `${de ? "…" : ""}${texte.slice(de, a).trim()}${a < texte.length ? "…" : ""}`;
}

// ---------------------------------------------------------------- T1, T2 : ce que le visiteur ne devrait pas lire

const CODE_BRUT = [
  { gravite: "haute", motif: /```/, quoi: "un bloc de code" },
  { gravite: "haute", motif: /\{\{\s*[A-Za-z_][\w.]*\s*\}\}|\$\{[A-Za-z_][\w.]*\}/, quoi: "une variable non remplacée" },
  { gravite: "moyenne", motif: /(?<![\p{L}\p{N}*])\*\*(?=[^\s*])(?=[^*]*\p{L})[^*]{0,80}(?<=[^\s*])\*\*(?![\p{N}*])/u, quoi: "des étoiles de mise en forme" },
  { gravite: "moyenne", motif: /\[[^\][]{1,80}\]\((?:https?:\/\/|\/)[^\s)]+\)/, quoi: "un lien non mis en forme" },
];

const SEULS = /^(undefined|NaN|Invalid Date|\[object Object\])$/;
const BALISES_DE_PROSE = new Set(["b", "strong", "em", "i", "q", "mark", "a"]);

function reglesTextes(page) {
  const constats = [];
  const textes = page.html.textes;
  for (const { gravite, motif, quoi } of CODE_BRUT) {
    const trouves = textes.map((t) => ({ t: t.texte, m: motif.exec(t.texte) })).filter((x) => x.m);
    if (trouves.length) constats.push(c("T1", gravite, `Code brut visible dans le texte : ${quoi}.`, "Mettre ce contenu en forme avant de l'afficher (ou corriger ce qui l'écrit).", page.url, extrait(trouves[0].t, trouves[0].m.index, trouves[0].m[0].length)));
  }
  for (const { texte, balise } of textes) {
    const lorem = /lorem ipsum dolor/i.exec(texte);
    const seul = SEULS.test(texte) && !BALISES_DE_PROSE.has(balise);
    // « Publié le Invalid Date » : une étiquette courte, à la différence d'une phrase d'article qui en parle.
    const colle = /(?:^|\s)(Invalid Date|\[object Object\])$/.exec(texte);
    if (lorem || seul || (colle && texte.length <= 50 && !BALISES_DE_PROSE.has(balise))) {
      constats.push(c("T2", "haute", lorem ? "Texte de remplissage oublié (« Lorem ipsum »)." : "Valeur manquante affichée telle quelle au visiteur.", lorem ? "Remplacer par le vrai texte, ou retirer le bloc." : "Prévoir l'affichage quand l'information manque.", page.url, extrait(texte, lorem ? lorem.index : 0, 30)));
      break;
    }
  }
  return constats;
}

// ---------------------------------------------------------------- T3, T4 : les liens

const PREVISUALISATION = /(-git-[\w-]+\.vercel\.app|^deploy-preview-\d+--[\w-]+\.netlify\.app)$/i;
const EXEMPLE = /(^|\.)example\.(com|org|net)$/i;

const chiffres = (t) => String(t).replace(/\(0\)/g, "").replace(/[^\d+]/g, "").replace(/^(\+|00)/, "").replace(/^0+/, "");
/** Deux écritures du même numéro : l'une avec l'indicatif du pays, l'autre sans. */
function memeNumero(a, b) {
  const [x, y] = [chiffres(a), chiffres(b)];
  return x === y || (Math.min(x.length, y.length) >= 8 && (x.endsWith(y) || y.endsWith(x)));
}

function decoder(t) {
  try {
    return decodeURIComponent(t);
  } catch {
    return t;
  }
}

function reglesLiensDePage(page, ctx) {
  const constats = [];
  for (const a of page.html.ancres) {
    const href = (a.href || "").trim();
    const texte = a.texte || "";
    if (/^tel:/i.test(href)) {
      const numero = decoder(href.slice(4)).split(";")[0];
      const affiche = texte.match(/(?:\+|\b)\d[\d\s().\-/\u00a0\u202f]{6,}\d/);
      if (affiche && !memeNumero(affiche[0], numero)) constats.push(c("T4", "haute", "Le numéro affiché n'est pas celui que le lien appelle.", "Mettre le même numéro dans le texte et dans le lien.", page.url, `affiché ${affiche[0]}, appelé ${numero}`));
      continue;
    }
    if (/^mailto:/i.test(href)) {
      const adresses = decoder(href.slice(7).split("?")[0]).toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
      const affichee = texte.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
      if (affichee && adresses.length && !adresses.some((x) => texte.toLowerCase().includes(x))) constats.push(c("T4", "haute", "L'e-mail affiché n'est pas celui du lien.", "Mettre la même adresse dans le texte et dans le lien.", page.url, `affiché ${affichee[0]}, lien vers ${adresses[0]}`));
      continue;
    }
    if (!/^https?:\/\//i.test(href)) continue;
    let hote;
    try {
      hote = new URL(href).hostname;
    } catch {
      continue;
    }
    if (relationAdresse(href, ctx) === "localhost") constats.push(c("T3", "haute", "Lien vers l'ordinateur de développement (localhost) : il échoue chez tous les visiteurs.", "Viser l'adresse en ligne.", page.url, href));
    else if (relationAdresse(href, ctx) === "autre" && (EXEMPLE.test(hote) || PREVISUALISATION.test(hote))) constats.push(c("T3", "moyenne", "Lien d'attente : adresse d'exemple ou version de travail.", "Mettre l'adresse définitive, ou retirer le lien.", page.url, href));
  }
  return constats;
}

// ---------------------------------------------------------------- T5, T7

const DESCRIPTION_LONGUE = 160;
const CONFIDENTIALITE = /confidentialit|vie[\s-]priv|donn[ée]es[\s-]personnelles|protection[\s-]des[\s-]donn[ée]es|privacy|datenschutz|\brgpd\b|\bgdpr\b/i;
const CHAMP_PERSONNEL = /e-?mail|courriel|t[ée]l[ée]?phone|\btel\b|phone|pr[ée]nom|first.?name|last.?name|\bnom\b|adresse|address|naissance|birth/i;

const estPersonnel = (ch) => ch.type === "email" || ch.type === "tel" || (["text", "textarea"].includes(ch.type) && CHAMP_PERSONNEL.test(`${ch.nom.replace(/[_-]/g, " ")} ${ch.autocomplete}`));

function reglesPageSite(page, ctx) {
  if (!page.html) return [];
  const constats = [...reglesTextes(page), ...reglesLiensDePage(page, ctx)];
  const description = ((page.html.metas.find((m) => m.name === "description") || {}).content || "").trim();
  if (description.length > DESCRIPTION_LONGUE) constats.push(c("T5", "basse", "Description longue : Google la coupe selon l'écran.", "Placer l'essentiel dans la première phrase ; aucune longueur n'est imposée.", page.url, `${description.length} caractères`));

  const collecte = page.html.formulaires.find((f) => {
    if (f.role === "search" || !f.champs.some(estPersonnel)) return false;
    const remplis = f.champs.filter((ch) => !["hidden", "submit", "button", "checkbox", "radio", "reset", "image"].includes(ch.type));
    return !(remplis.length <= 2 && remplis.some((ch) => ch.type === "password")); // une connexion ne recueille rien de neuf
  });
  if (collecte && !page.html.ancres.some((a) => CONFIDENTIALITE.test(`${a.texte} ${decoder(a.href || "")}`))) {
    constats.push(c("T7", "moyenne", "À vérifier : formulaire qui demande des données personnelles, sans lien vers une politique de confidentialité sur la page.", "Ajouter ce lien près du formulaire ou en pied de page (RGPD art. 13, nLPD art. 19).", page.url, `champs : ${collecte.champs.filter(estPersonnel).map((x) => x.nom || x.type).join(", ")}`));
  }
  return constats;
}

// ---------------------------------------------------------------- D1, D2 : les données structurées entre pages

/** Tous les objets typés d'un bloc, imbriqués compris (l'éditeur d'un article, le prestataire d'un service). */
function objetsImbriques(o, acc = []) {
  if (Array.isArray(o)) o.forEach((x) => objetsImbriques(x, acc));
  else if (o && typeof o === "object") {
    if (o["@type"]) acc.push(o);
    Object.values(o).forEach((x) => objetsImbriques(x, acc));
  }
  return acc;
}

const simple = (v) => String(v).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Les coordonnées comparables d'une organisation ; une liste (plusieurs adresses, plusieurs numéros) est légitime et ne se compare pas. */
function coordonnees(o) {
  const v = {};
  if (typeof o.telephone === "string" && o.telephone.trim()) v.téléphone = o.telephone.trim();
  const a = o.address;
  if (a && typeof a === "object" && !Array.isArray(a)) {
    if (typeof a.streetAddress === "string" && a.streetAddress.trim()) v.rue = a.streetAddress.trim();
    if (["string", "number"].includes(typeof a.postalCode) && String(a.postalCode).trim()) v["code postal"] = String(a.postalCode).trim();
  }
  return v;
}

function reglesDonneesSite(pages) {
  const constats = [];
  const entites = new Map(); // « type|nom » → { type, nom, pages, sansId, valeurs }
  for (const page of pages.filter((p) => p.html && p.statut === 200)) {
    for (const bloc of page.html.jsonLd) {
      let donnees;
      try {
        donnees = JSON.parse(bloc.brut);
      } catch {
        continue; // relevé par L20
      }
      for (const o of objetsImbriques(donnees)) {
        const type = [].concat(o["@type"]).find((t) => t === "Organization" || t === "WebSite");
        if (!type || typeof o.name !== "string" || !o.name.trim()) continue;
        const cle = `${type}|${simple(o.name)}`;
        if (!entites.has(cle)) entites.set(cle, { type, nom: o.name.trim(), sansId: new Set(), valeurs: [] });
        const e = entites.get(cle);
        if (!o["@id"]) e.sansId.add(page.url);
        if (type === "Organization") for (const [champ, valeur] of Object.entries(coordonnees(o))) e.valeurs.push({ champ, valeur, url: page.url });
      }
    }
  }
  for (const e of entites.values()) {
    for (const champ of new Set(e.valeurs.map((v) => v.champ))) {
      const vues = e.valeurs.filter((v) => v.champ === champ);
      const autre = vues.find((v) => (champ === "téléphone" ? !memeNumero(v.valeur, vues[0].valeur) : simple(v.valeur) !== simple(vues[0].valeur)));
      if (autre) constats.push(c("D1", "moyenne", `« ${e.nom} » a deux valeurs différentes pour : ${champ}.`, "Déclarer l'organisation à un seul endroit du code, reprise par toutes les pages.", autre.url, `« ${vues[0].valeur} » et « ${autre.valeur} »`));
    }
    if (e.sansId.size > 1) for (const url of e.sansId) constats.push(c("D2", "basse", `« ${e.nom} » (${e.type}) répétée sur plusieurs pages sans identifiant commun.`, 'Conseil, sans exigence de Google : donner le même "@id" partout (par exemple l\'adresse du site suivie de #organization).', url));
  }
  return constats;
}

// ---------------------------------------------------------------- T6 : les liens vers d'autres sites

/** reponses : [{ url, statut, erreur, depuis }]. Seule une absence certaine est un lien cassé ; un refus (403, 429, 999) ne dit rien. */
function reglesLiensExternes(reponses) {
  const casses = [];
  const incertains = [];
  for (const r of reponses) {
    if ([404, 410].includes(r.statut) || r.erreur === "ENOTFOUND") casses.push(c("T6", "moyenne", `Lien cassé vers un autre site : ${r.url}`, "Mettre la nouvelle adresse, ou retirer le lien.", r.depuis, r.statut ? `code ${r.statut}` : "ce site n'existe plus"));
    else if (r.erreur || r.statut >= 400) incertains.push(r.url);
  }
  return { constats: casses, incertains };
}

module.exports = { CONTROLES, constat: c, estPersonnel, reglesPageSite, reglesDonneesSite, reglesLiensExternes };
