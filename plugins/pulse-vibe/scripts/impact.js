#!/usr/bin/env node
// Pulse – ce qu'un changement touche (`pulse-aidd impact <cible…>`), lancé par /pulse:plan (conception, « Ce que ce
// changement peut casser »), par /pulse:fix, /pulse:implement et /pulse:spirc (écrans à réessayer) et par la visite (/pulse:overview, vue
// « Ce que vos changements touchent »). Lecture seule.
//
// Une cible : un fichier du projet, une table (table:<nom>) ou une US (US-XXX : les fichiers « à modifier » de son plan).
// Le calcul suit les imports à l'envers, à partir de ce que la visite de l'application relève déjà (overview/collecter.js
// et le module « overview: » du pack de pile, passé par --pack ; sans pack, le lecteur commun, tout langage reconnu) :
//   direct       les fichiers qui importent la cible, et les écrans qu'elle enveloppe (gabarit commun)
//   atteint      les écrans, actions et adresses qui en dépendent, de proche en proche (« à n pas »)
//   meme-table   le code qui lit ou écrit une table écrite par la cible, sans l'importer
//   us, test     les fonctionnalités (US) et les fichiers de test concernés
//   a-cote       des fichiers du même dossier que rien ne relie à la cible : ils restent en dehors du changement
//   a-reessayer  les écrans qui en dépendent sans avoir changé eux-mêmes, en une phrase à dire à la personne
// Options :
//   --changements   la cible est le travail pas encore enregistré dans Git ; chaque test dit s'il a changé aussi
//   --depuis <commit>  avec --changements : tout ce qui a changé depuis ce commit, enregistré ou non (test groupé de /pulse:spirc)
//   --us US-XXX     écarte des écrans à réessayer ceux de cette US : sa fiche de test les couvre déjà
//   --phrase        seulement « a-reessayer », le bilan et sa raison
// Un lien d'une page vers une autre n'est pas une dépendance : seul un parcours de test qui ouvre la page compte.
// Affiche des lignes « clé: valeur », puis :
//   bilan: calculé | partiel | inconnu     inconnu (code non lu) ne veut jamais dire « rien n'est touché »
//   raison: …                               pour partiel et inconnu
//   limite: …                               ce que le code ne montre pas (services extérieurs)
// Sort toujours avec le code 0 : un échec annulerait la commande /pulse qui l'appelle.
// Module : analyser(racine, cibles, { pack }) → { cibles, directs, atteints, memeTable, us, tests, aCote, bilan, raison },
//          impactDesChangements(impact, changes, { us }) → le même, avec reessayer et testsModifies ; phrase(ecrans).
"use strict";

const path = require("path");
const { Collecte } = require("./overview/collecter");
const { FICHIER_DE_TEST } = require("./preuve");
const { travailEnCours } = require("./changements-git");
const { normaliserUs } = require("./constats");
const { trouverUs, lireTachesDetaillees, fichiersDeTache } = require("./verifier-plan");
const fs = require("fs");

const LISTE_MAX = 12;
const A_COTE_MAX = 5;
const REESSAYER_MAX = 3;
const { CODE } = require("./overview/lecteur/langages");
const TYPES_ATTEINTS = { ecran: "écran", action: "action", entree: "adresse" };
const LIMITE = "les services extérieurs (webhook, tâche planifiée, autre application) ne se voient pas dans le code : les demander à la personne si une adresse, une table ou un format change";

const versSlash = (f) => f.replace(/\\/g, "/");

/** Le chemin d'une cible, relatif au projet ; null hors du projet. */
function relatif(racine, cible) {
  const rel = versSlash(path.relative(racine, path.resolve(racine, cible)));
  return !rel || rel.startsWith("../") || path.isAbsolute(rel) ? null : rel;
}

/** Les fichiers « à modifier » du plan d'une US, ou null sans plan. */
function fichiersAModifier(racine, us) {
  const f = trouverUs(racine, us);
  if (!f) return null;
  return [...new Set(lireTachesDetaillees(fs.readFileSync(f.plan, "utf8")).flatMap((t) => fichiersDeTache(t.details.fichiers).modifier))];
}

class Impact {
  /** collecte : celle de la visite, déjà lancée, pour ne pas relire le projet. */
  constructor(racine, { pack = "", collecte = null } = {}) {
    this.racine = path.resolve(racine);
    this.pack = pack;
    this.collecte = collecte || new Collecte(this.racine, { pack });
    this.inventaire = collecte ? collecte.inventaire : this.collecte.lancer();
    this.code = [...this.inventaire.elements.values()].filter((e) => e.sources.length);
    this.importeurs = new Map();
    this.connus = new Set();
    this.relever();
  }

  /** Le graphe à l'envers : fichier → ceux qui en dépendent. */
  relever() {
    const { imports, importsReels, enveloppes } = this.collecte;
    const relier = (f, cible) => {
      this.connus.add(cible);
      if (!this.importeurs.has(cible)) this.importeurs.set(cible, new Set());
      this.importeurs.get(cible).add(f);
    };
    for (const f of new Set([...Object.keys(imports), ...Object.keys(importsReels || {})])) {
      this.connus.add(f);
      const cibles = FICHIER_DE_TEST.test(f) || !importsReels ? imports[f] || [] : (importsReels[f] || []).map((i) => i.vers);
      for (const c of cibles) relier(f, c);
    }
    for (const [gabarit, ecrans] of Object.entries(enveloppes)) for (const e of ecrans) relier(e, gabarit);
  }

  /** Les fichiers qui dépendent des départs, de proche en proche : Map fichier → nombre de pas (0 : le départ). */
  remonter(departs) {
    const pas = new Map(departs.map((f) => [f, 0]));
    let front = departs;
    for (let n = 1; front.length; n++) {
      const suivant = [];
      for (const f of front) for (const g of this.importeurs.get(f) || []) if (!pas.has(g)) pas.set(g, n), suivant.push(g);
      front = suivant;
    }
    return pas;
  }

  /** Les cibles demandées, rangées : fichiers, tables, US demandées, et ce qui n'a pas été trouvé. */
  lireCibles(cibles) {
    const r = { fichiers: [], tables: [], us: new Set(), inconnues: [] };
    for (const brut of cibles) {
      if (/^US-?\d+$/i.test(brut)) {
        const us = normaliserUs(brut);
        const liste = fichiersAModifier(this.racine, us);
        r.us.add(`us:${us}`);
        if (!liste) r.inconnues.push(`${us} (aucun plan)`);
        else if (!liste.length) r.inconnues.push(`${us} (son plan ne modifie aucun fichier existant)`);
        else r.fichiers.push(...liste);
      } else if (/^table:/i.test(brut)) {
        const id = `table:${brut.slice(6)}`;
        const existe = this.inventaire.get(id) || this.code.some((e) => (e.relations || []).some((x) => x.vers === id));
        if (existe) r.tables.push(id);
        else r.inconnues.push(`${brut} (table introuvable)`);
      } else {
        const rel = relatif(this.racine, brut);
        if (rel) r.fichiers.push(rel);
        else r.inconnues.push(`${brut} (hors du projet)`);
      }
    }
    r.fichiers = [...new Set(r.fichiers)];
    return r;
  }

  analyser(cibles) {
    const lu = this.lireCibles(cibles);
    const absents = lu.fichiers.filter((f) => !fs.existsSync(path.join(this.racine, f)));
    const nonSuivis = lu.fichiers.filter((f) => !absents.includes(f) && !this.connus.has(f));
    const surTable = (id, natures) => this.code.filter((e) => (e.relations || []).some((x) => x.vers === id && (!natures || natures.includes(x.nature))));
    // Une table change : le code qui la lit ou l'écrit est le point de départ, et compte comme touché.
    const parTable = lu.tables.flatMap((id) => surTable(id).map((e) => e.sources[0].chemin));
    const departs = [...new Set([...lu.fichiers, ...parTable])];
    const pas = this.remonter(departs);
    const estTest = (f) => FICHIER_DE_TEST.test(f);
    const demandes = new Set(lu.fichiers);

    const directs = [...pas].filter(([f, n]) => !demandes.has(f) && !estTest(f) && (n === 1 || (n === 0 && !demandes.has(f)))).map(([f]) => f).sort();
    const ordonner = (a, b) => a.pas - b.pas || a.titre.localeCompare(b.titre);
    const touches = this.code.filter((e) => pas.has(e.sources[0].chemin));
    const atteints = touches
      .filter((e) => TYPES_ATTEINTS[e.type])
      .map((e) => ({ id: e.id, sorte: TYPES_ATTEINTS[e.type], titre: e.titre, adresse: (e.details || {}).adresse, us: e.liens.filter((l) => l.startsWith("us:")).map((l) => l.slice(3)), chemin: e.sources[0].chemin, pas: pas.get(e.sources[0].chemin) }))
      .sort(ordonner);

    // Le code relié par la base seulement : la cible écrit une table, un autre fichier la lit ou l'écrit.
    const ecrites = new Set(this.code.filter((e) => departs.includes(e.sources[0].chemin)).flatMap((e) => (e.relations || []).filter((x) => x.nature === "ecrit" && /^table:/.test(x.vers)).map((x) => x.vers)));
    const memeTable = new Map();
    for (const id of ecrites) for (const e of surTable(id, ["lit", "ecrit"])) if (!pas.has(e.sources[0].chemin) && !estTest(e.sources[0].chemin)) memeTable.set(e.sources[0].chemin, id.slice(6));

    const tests = [...pas].filter(([f]) => estTest(f)).map(([f]) => f).sort();
    const us = this.usConcernees(lu, touches, tests);
    const calculables = lu.fichiers.filter((f) => this.connus.has(f));
    const dossiers = new Set(calculables.map((f) => path.posix.dirname(f)));
    const aCote = [...this.connus].filter((f) => dossiers.has(path.posix.dirname(f)) && !pas.has(f) && !memeTable.has(f) && !estTest(f)).sort();
    return { cibles: [...lu.fichiers, ...lu.tables], directs, atteints, memeTable: [...memeTable].map(([chemin, table]) => ({ chemin, table })), us, tests, aCote, ...this.juger(lu, absents, nonSuivis) };
  }

  /** Les US reliées à ce qui est touché, hors celle qu'on a demandée : par un plan qui nomme la cible, un test ou un écran. */
  usConcernees({ fichiers, us: demandees }, touches, tests) {
    const raisons = new Map();
    const noter = (id, raison) => !demandees.has(id) && this.inventaire.get(id) && !raisons.has(id) && raisons.set(id, raison);
    for (const [us, nommes] of this.collecte.fichiersPlan) if (fichiers.some((f) => nommes.has(f))) noter(`us:${us}`, "son plan nomme ce fichier");
    for (const t of tests) for (const id of this.collecte.testsUs.get(t) || []) noter(id, `testée par ${t}`);
    for (const e of this.inventaire.parType("test").filter((x) => tests.includes(x.sources[0].chemin)))
      for (const s of e.liens.map((l) => this.inventaire.get(l)).filter(Boolean)) for (const id of s.liens.filter((l) => l.startsWith("us:"))) noter(id, `testée par ${e.sources[0].chemin}`);
    for (const e of touches.filter((x) => TYPES_ATTEINTS[x.type])) for (const id of e.liens.filter((l) => l.startsWith("us:"))) noter(id, `${TYPES_ATTEINTS[e.type]} « ${e.titre} »`);
    return [...raisons].map(([id, raison]) => ({ id: id.slice(3), titre: this.inventaire.get(id).titre, raison })).sort((a, b) => a.id.localeCompare(b.id));
  }

  juger(lu, absents, nonSuivis) {
    const { code, perimetre } = this.inventaire.meta;
    // Le module du pack en échec (le lecteur commun a lu à sa place) : la raison le dit.
    const echec = perimetre.illisibles.find((x) => x.startsWith("code de l'application"));
    const manques = [...lu.inconnues, ...absents.map((f) => `${f} (absent du projet)`), ...nonSuivis.map((f) => `${f} (rien ne montre ce qui l'utilise)`), ...(code && echec ? [echec] : [])];
    if (!code) {
      return { bilan: "inconnu", raison: `${echec || "le code de ce projet n'a pas pu être lu"} : chercher les usages avec Grep, sur le nom du fichier et de ce qu'il exporte` };
    }
    if (!lu.tables.length && lu.fichiers.length === absents.length + nonSuivis.length) return { bilan: "inconnu", raison: `${manques.join(" ; ")} : chercher les usages avec Grep` };
    const nonLus = perimetre.illisibles.filter((x) => CODE.test(x.split(" (")[0]) || /^code au-delà/.test(x));
    if (manques.length || nonLus.length) return { bilan: "partiel", raison: [...manques, ...nonLus.map((x) => `non lu : ${x}`)].slice(0, LISTE_MAX).join(" ; ") };
    return { bilan: "calculé", raison: "" };
  }
}

/** Les écrans qui dépendent du changement sans avoir changé eux-mêmes, sans ceux de l'US demandée. */
const aReessayer = (r, us = "") => r.atteints.filter((e) => e.sorte === "écran" && e.pas > 0 && !(us && e.us.includes(us)));

/** « Ce changement touche aussi la page « X » (/x) : réessayez-la. » ; vide sans écran. */
function phrase(ecrans) {
  if (!ecrans.length) return "";
  const nom = (e) => `« ${e.titre} »${e.adresse && !/[:[*]/.test(e.adresse) ? ` (${e.adresse})` : ""}`;
  if (ecrans.length === 1) return `Ce changement touche aussi la page ${nom(ecrans[0])} : réessayez-la.`;
  const vus = ecrans.slice(0, REESSAYER_MAX).map(nom);
  const reste = ecrans.length - vus.length;
  const fin = reste ? `${reste} autre${reste > 1 ? "s" : ""}` : vus.pop();
  return `Ce changement touche aussi les pages ${vus.join(", ")} et ${fin} : réessayez-les.`;
}

/** L'impact de fichiers changés : le code seul compte ; un fichier que rien n'utilise encore ne touche rien d'autre. */
function impactDesChangements(impact, fichiers, { us = "" } = {}) {
  const absent = (f) => !fs.existsSync(path.join(impact.racine, f));
  const code = fichiers.filter((f) => CODE.test(f) && !FICHIER_DE_TEST.test(f));
  // Code non lu, rien n'est connu : toutes les cibles restent, pour que le bilan dise « inconnu ».
  const cibles = impact.connus.size ? code.filter((f) => impact.connus.has(f) || absent(f)) : code;
  const r = cibles.length ? impact.analyser(cibles) : { ...impact.analyser([]), bilan: "aucun", raison: "aucun fichier de l'application n'a changé" };
  return { ...r, reessayer: aReessayer(r, us), testsModifies: r.tests.filter((t) => fichiers.includes(t)) };
}

const analyser = (racine, cibles, options) => new Impact(racine, options).analyser(cibles);

const ligneReessayer = (r) => `a-reessayer: ${phrase(r.reessayer || aReessayer(r)) || "aucune autre page repérée"}`;

/** La forme courte (--phrase) : « inconnu » et « aucun » ne disent jamais que rien d'autre n'est touché. */
const formaterCourt = (r) => [...(["inconnu", "aucun"].includes(r.bilan) ? [] : [ligneReessayer(r)]), `bilan: ${r.bilan}`, ...(r.raison ? [`raison: ${r.raison}`] : [])].join("\n");

function formater(r) {
  const lignes = [`cible: ${r.cibles.join(", ") || "aucune"}`];
  const liste = (cle, elements, dire, max = LISTE_MAX) => {
    lignes.push(`${cle}: ${elements.length}`);
    for (const e of elements.slice(0, max)) lignes.push(`- ${dire(e)}`);
    if (elements.length > max) lignes.push(`- et ${elements.length - max} autres`);
  };
  // Sans calcul possible, un « 0 » se lirait « rien n'est touché » : seules les listes qui ont un contenu s'affichent.
  const montrer = (cle, elements, ...reste) => (r.bilan !== "inconnu" || elements.length) && liste(cle, elements, ...reste);
  montrer("direct", r.directs, (f) => f);
  montrer("atteint", r.atteints, (e) => `${e.sorte} « ${e.titre} » · ${e.chemin}${e.pas ? ` · à ${e.pas} pas` : ""}`);
  if (r.memeTable.length) liste("meme-table", r.memeTable, (e) => `${e.chemin} · table ${e.table}`);
  montrer("us", r.us, (u) => `${u.id} – ${u.titre} · ${u.raison}`);
  montrer("test", r.tests, (f) => `${f}${r.testsModifies ? (r.testsModifies.includes(f) ? " · modifié aussi" : " · inchangé") : ""}`);
  if (r.bilan !== "inconnu" && r.aCote.length) liste("a-cote", r.aCote, (f) => f, A_COTE_MAX);
  if (r.bilan !== "inconnu") lignes.push(ligneReessayer(r));
  lignes.push(`bilan: ${r.bilan}`);
  if (r.raison) lignes.push(`raison: ${r.raison}`);
  lignes.push(`limite: ${LIMITE}`);
  return lignes.join("\n");
}

function principal(args, racine = process.cwd()) {
  const valeur = (option) => (args.includes(option) ? args[args.indexOf(option) + 1] || "" : "");
  const pack = valeur("--pack");
  const us = valeur("--us") ? normaliserUs(valeur("--us")) : "";
  const cibles = args.filter((a, k) => !a.startsWith("--") && !["--pack", "--us", "--depuis"].includes(args[k - 1]));
  const dire = args.includes("--phrase") ? formaterCourt : formater;
  if (args.includes("--changements")) {
    try {
      const depuis = valeur("--depuis");
      if (args.includes("--depuis") && !depuis) return "bilan: inconnu\nraison: indiquez le commit de départ après --depuis";
      const changes = travailEnCours(racine, depuis);
      if (!changes) return `bilan: inconnu\nraison: ${depuis ? `le commit « ${depuis} » est introuvable dans ce projet` : "ce dossier n'est pas un dépôt Git"}`;
      return dire(impactDesChangements(new Impact(racine, { pack }), changes.fichiers, { us }));
    } catch (e) {
      return `bilan: inconnu\nraison: le projet n'a pas pu être lu (${e.message})`;
    }
  }
  if (!cibles.length) return "erreur: indiquez ce qui change, par exemple : pulse-aidd impact src/core/factures/total.ts, pulse-aidd impact table:factures ou pulse-aidd impact US-003";
  try {
    const r = analyser(racine, cibles, { pack });
    return dire({ ...r, reessayer: aReessayer(r, us) });
  } catch (e) {
    return `bilan: inconnu\nraison: le projet n'a pas pu être lu (${e.message}) : chercher les usages avec Grep`;
  }
}

if (require.main === module) console.log(principal(process.argv.slice(2)));

module.exports = { Impact, analyser, impactDesChangements, phrase, formater, principal };
