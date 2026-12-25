// Pulse – le résumé des faits relevés, pour que Claude rédige les vues de la visite (`pulse-aidd overview collecter
// --pour-claude [US-XXX]`). Une ligne par fait : « id | titre | sources courtes », puis ses liens typés. Les
// identifiants sont ceux que Claude cite comme sources dans le brouillon.
//
// Tout se rédige, par lots : 3 fonctionnalités, 6 séquences et 4 trajets au plus par résumé, dans l'ordre du parcours
// utilisateur, puis les indispensables (Must), puis les autres. Une vue à jour, ou déjà demandée pendant ce lancement
// (« tentees », option --suite), est laissée de côté : une vue refusée ou vide ne bloque pas les lots suivants.
// Avec US-XXX : cette fonctionnalité et les séquences de ses actions. Le résumé se termine par les vues attendues et
// ce qui reste pour les lots suivants.
// Plafond : 48 000 caractères (environ 12 000 jetons) ; au-delà, les faits transversaux sont raccourcis.
//
// Module : lot(inventaire, { us, vues, tentees }) → { texte, demandees } ; resume(…) → le texte seul ;
// choisirUs(inventaire, { us, vues, tentees }) → { retenues, autres }.
"use strict";

const PLAFOND = 48000;
const US_MAX = 3;
const SEQUENCES_MAX = 6;
const TRAJETS_MAX = 4;
const TRAJETS_MIN = 2;
const CLASSES_MAX = 40;
const NATURES = { appelle: "appelle", lit: "lit", ecrit: "écrit dans", contient: "demande", reference: "renvoie à", importe: "utilise", implemente: "réalise", herite: "hérite de", utilise: "reçoit" };
const SENSIBLES = /e-?mail|courriel|telephone|téléphone|adresse|iban|naissance|mot.?de.?passe|password|carte/i;

const court = (s) => (s ? `${s.chemin}${s.ligne ? `:${s.ligne}` : ""}` : "");
const ligne = (e) => `${e.id} | ${e.titre || ""}${e.niveau === "a-confirmer" ? " (à confirmer)" : ""} | ${(e.sources || []).slice(0, 2).map(court).join(", ")}`;
const relations = (e) => ((e.relations || []).length ? `    → ${e.relations.map((r) => `${NATURES[r.nature] || r.nature} ${r.vers}`).join(" ; ")}` : null);

function choisirUs(inv, { us = "", vues = [], tentees = new Set() } = {}) {
  const par = new Map(inv.elements.map((e) => [e.id, e]));
  const toutes = inv.elements.filter((e) => e.type === "us");
  // Un processus sans enchaînement n'est pas gardé : la fiche suffit à dire la fonctionnalité rédigée.
  const aJour = new Set(vues.filter((v) => (v.type === "processus" || v.type === "fiche") && !v.aRevoir).map((v) => (v.type === "fiche" ? v.element : `us:${v.us}`)));
  const faite = (id) => tentees.has(`processus:${id.slice(3)}`);
  if (us) return { retenues: toutes.filter((e) => e.id === `us:${us}` && !faite(e.id)), autres: [] };
  const ordre = [...(inv.meta.parcours || []), ...(inv.meta.ordre || [])].map((x) => `us:${x}`);
  const rang = (e) => {
    const i = ordre.indexOf(e.id);
    if (i >= 0) return i;
    return /must|indispensable/i.test((e.details || {}).priorite || "") ? 1000 : 2000;
  };
  const candidates = toutes.filter((e) => !aJour.has(e.id) && !faite(e.id) && par.has(e.id)).sort((a, b) => rang(a) - rang(b) || a.id.localeCompare(b.id, "fr", { numeric: true }));
  return { retenues: candidates.slice(0, US_MAX), autres: candidates.slice(US_MAX) };
}

function blocUs(us, par, lies) {
  const l = [`## ${us.id.slice(3)} – ${us.titre}`, ligne(us)];
  const d = us.details || {};
  if (d.action) l.push(`  récit : en tant que ${(lies(us.id, "acteur")[0] || {}).titre || "utilisateur"}, je souhaite ${d.action}${d.objectif ? ` afin de ${d.objectif}` : ""}`);
  for (const r of lies(us.id, "regle")) l.push(ligne(r));
  for (const c of lies(us.id, "critere").sort((a, b) => ((a.details || {}).n || 0) - ((b.details || {}).n || 0))) {
    const x = c.details || {};
    l.push(ligne(c));
    if (x.contexte || x.action || x.resultat) l.push(`    étant donné ${x.contexte || "…"} ; lorsque ${x.action || "…"} ; alors ${x.resultat || "…"}`);
  }
  for (const s of lies(us.id, "scenario")) {
    l.push(ligne(s) + ((s.details || {}).niveauTest ? ` | test ${s.details.niveauTest}` : ""));
    for (const e of (s.details || {}).etapes || []) l.push(`    ${e.mot} ${e.texte} (ligne ${e.ligne})`);
    const tests = lies(s.id, "test");
    if (tests.length) l.push(`    testé par : ${tests.map((t) => court(t.sources[0])).join(", ")}`);
  }
  const code = lies(us.id).filter((e) => ["ecran", "entree", "action", "lecture", "cas", "stockage", "adaptateur"].includes(e.type));
  if (code.length) {
    l.push("  dans le code :");
    for (const e of code) {
      l.push("  " + ligne(e));
      const r = relations(e);
      if (r) l.push("  " + r);
    }
  }
  return l;
}

function lot(inv, { us = "", vues = [], tentees = new Set() } = {}) {
  const par = new Map(inv.elements.map((e) => [e.id, e]));
  const entrants = new Map();
  for (const e of inv.elements) for (const id of e.liens || []) entrants.set(id, [...(entrants.get(id) || []), e.id]);
  const lies = (id, type) => {
    const e = par.get(id);
    const ids = new Set([...((e && e.liens) || []), ...(entrants.get(id) || [])]);
    return [...ids].map((x) => par.get(x)).filter((x) => x && (!type || x.type === type));
  };
  const parType = (t) => inv.elements.filter((e) => e.type === t);
  const { retenues, autres } = choisirUs(inv, { us, vues, tentees });

  const tete = [
    "# Faits relevés pour la visite",
    "Format : identifiant | titre | sources (chemin:ligne). Citez ces identifiants, ou un { chemin, ligne } du projet, comme sources.",
    "",
  ];
  const app = par.get("application:application");
  if (app) tete.push(ligne(app), ...((app.details || {}).resume ? [`  ${app.details.resume}`] : []), "");

  const parUs = retenues.flatMap((u) => [...blocUs(u, par, lies), ""]);

  const transversal = ["# Faits communs"];
  for (const t of ["acteur", "groupe", "objet", "service"]) for (const e of parType(t)) transversal.push(ligne(e));
  for (const t of parType("table")) {
    const d = t.details || {};
    transversal.push(ligne(t) + (d.technique ? " | technique" : ""));
    if (d.technique) continue;
    const cols = (d.colonnes || []).filter((c) => !c.technique).map((c) => `${c.nom} (${c.choix ? `choix : ${c.choix.join(", ")}` : c.type})`);
    if (cols.length) transversal.push(`    colonnes : ${cols.join(", ")}`);
    for (const lt of d.liensTables || []) transversal.push(`    ${lt.multiplicite} vers ${lt.vers}`);
  }
  for (const e of parType("enumeration")) transversal.push(ligne(e) + ` | valeurs : ${((e.details || {}).valeurs || []).join(", ")}`);
  for (const t of ["ecran", "entree", "action", "stockage", "adaptateur", "cas"]) {
    for (const e of parType(t)) {
      transversal.push(ligne(e) + ((e.details || {}).adresse ? ` | ${e.details.adresse}` : "") + ((e.details || {}).acces ? ` | ${e.details.acces}` : ""));
      const r = relations(e);
      if (r) transversal.push(r);
    }
  }
  const aJour = (id) => vues.some((v) => v.id === id && !v.aRevoir);
  const demandees = [];
  const reste = [];
  const attendues = ["", "# Vues attendues dans le brouillon"];
  const attendre = (id, texte) => {
    demandees.push(id);
    attendues.push(texte);
  };
  const aFaire = (id) => !aJour(id) && !tentees.has(id);

  // Classes propres à l'application (le code fourni par Pulse garde son nom), à nommer en mots du métier.
  const vueNoms = vues.find((v) => v.id === "noms" && !v.aRevoir);
  const nommees = new Set(((vueNoms && vueNoms.noms) || []).map((n) => n.element));
  const aNommer = inv.elements.filter((e) => ["cas", "port", "stockage", "adaptateur", "entite", "regles", "classe"].includes(e.type) && !(e.details || {}).fourni && !nommees.has(e.id) && !tentees.has(`classe:${e.id}`));
  const classes = aNommer.slice(0, CLASSES_MAX);
  if (classes.length) transversal.push("# Classes à nommer (vue noms)", ...classes.map(ligne));
  // Les champs propres à l'application d'abord : ceux du code fourni par Pulse (connexion…) passent après.
  const fourniC = (c) => ((c.details || {}).fourni ? 1 : 0);
  const champs = parType("champ").filter((c) => SENSIBLES.test(`${c.titre} ${(c.details || {}).cle}`)).sort((a, b) => fourniC(a) - fourniC(b));
  if (champs.length) transversal.push("# Champs qui sortent de l'application ou sont sensibles (trajet à proposer en premier)", ...champs.map(ligne));

  if (aFaire("carte")) attendre("carte", "- carte : une seule, id « carte »");
  for (const u of retenues) {
    const n = u.id.slice(3);
    attendre(`processus:${n}`, `- ${n} : processus (id processus:${n}), fiche (id fiche:${n}), une visite (id visite:${n})`);
  }
  if (autres.length) reste.push(`${autres.length} fonctionnalité(s)`);
  const cycles = parType("table").filter((t) => ((t.details || {}).colonnes || []).some((c) => c.choix && /statut|etat|état|status|state/i.test(c.nom)));
  for (const t of cycles) if (aFaire(`cycle:${t.titre}`)) attendre(`cycle:${t.titre}`, `- cycle de vie de ${t.id} (id cycle:${t.titre})`);
  // Séquences : toutes les actions. D'abord celles des fonctionnalités du lot (celles qui écrivent une information à
  // statut en premier, puis la création), puis les autres. Avec US-XXX : les siennes seulement.
  // Écrit dans la table, directement ou par ce qu'elle appelle (le stockage), deux pas au plus.
  const ecritCycle = (a, pas = 2) => (a.relations || []).some((r) => (r.nature === "ecrit" && cycles.some((t) => t.id === r.vers)) || (pas > 1 && r.nature === "appelle" && par.has(r.vers) && ecritCycle(par.get(r.vers), pas - 1)));
  const rangAction = (a) => Number(ecritCycle(a)) * 2 + Number(/^action:creer/.test(a.id));
  const duLot = retenues.flatMap((u) => lies(u.id, "action").sort((a, b) => rangAction(b) - rangAction(a)));
  const toutesActions = us ? lies(`us:${us}`, "action") : [...parType("action")].sort((a, b) => fourniC(a) - fourniC(b) || rangAction(b) - rangAction(a));
  const sequences = [...new Set([...duLot, ...toutesActions])].filter((a) => aFaire(`sequence:${a.id.slice(7)}`));
  const actions = sequences.slice(0, SEQUENCES_MAX);
  for (const a of actions) attendre(`sequence:${a.id.slice(7)}`, `- séquence de ${a.id} (id sequence:${a.id.slice(7)})`);
  if (sequences.length > actions.length) reste.push(`${sequences.length - actions.length} séquence(s)`);
  if (classes.length) {
    demandees.push(...classes.map((c) => `classe:${c.id}`));
    attendues.push(`- noms des classes : une seule, id « noms », un nom du métier par classe de « Classes à nommer »`);
  }
  if (aNommer.length > classes.length) reste.push(`${aNommer.length - classes.length} classe(s) à nommer`);
  // Trajets : chaque champ sensible propre à l'application ; s'il y en a moins de deux, les champs des fonctionnalités
  // du lot, puis les champs sensibles du code fourni par Pulse, complètent.
  const idTrajet = (c) => `trajet:${(c.details || {}).cle}`;
  const propres = champs.filter((c) => !fourniC(c));
  const sensibles = propres.filter((c) => aFaire(idTrajet(c)));
  const dejaTraces = new Set([...vues.filter((v) => v.type === "trajet" && !v.aRevoir).map((v) => v.id), ...[...tentees].filter((x) => x.startsWith("trajet:"))]).size;
  const desRetenues = parType("champ").filter((c) => !fourniC(c) && !champs.includes(c) && retenues.some((u) => lies(c.id, "us").some((x) => x.id === u.id)));
  const complement = [...desRetenues, ...champs.filter(fourniC)].filter((c) => aFaire(idTrajet(c))).slice(0, Math.max(0, TRAJETS_MIN - dejaTraces - sensibles.length));
  const trajets = [...sensibles, ...complement].slice(0, TRAJETS_MAX);
  for (const c of trajets) attendre(idTrajet(c), `- trajet de ${c.id} (id ${idTrajet(c)})`);
  if (sensibles.length > trajets.length) reste.push(`${sensibles.length - trajets.length} trajet(s)`);
  if (attendues.length === 2) attendues.push("- rien : tout est rédigé et à jour");
  attendues.push("", reste.length ? `# Lots suivants : il reste ${reste.join(", ")}` : "# Lots suivants : aucun, c'est le dernier lot");

  // Les actions des séquences du lot, avec ce qu'elles appellent : jamais raccourcies par le plafond.
  const detail = actions.length ? ["# Actions des séquences de ce lot", ...actions.flatMap((a) => [ligne(a), relations(a), ...(a.relations || []).map((r) => par.get(r.vers)).filter(Boolean).map(ligne)]).filter(Boolean), ""] : [];
  parUs.push(...detail);

  let texte = [...tete, ...parUs, ...transversal, ...attendues].join("\n");
  if (texte.length > PLAFOND) {
    // Les faits communs sont raccourcis en premier : ceux des fonctionnalités retenues restent entiers.
    const place = PLAFOND - [...tete, ...parUs, ...attendues].join("\n").length - 200;
    let coupe = transversal.join("\n").slice(0, Math.max(0, place));
    coupe = coupe.slice(0, coupe.lastIndexOf("\n"));
    texte = [...tete, ...parUs, coupe, "(faits communs raccourcis : plafond du résumé atteint)", ...attendues].join("\n");
  }
  return { texte, demandees };
}

const resume = (inv, options) => lot(inv, options).texte;

module.exports = { lot, resume, choisirUs, PLAFOND, US_MAX, SEQUENCES_MAX };
