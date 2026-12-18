// Pulse – le résumé des faits relevés, pour que Claude rédige les vues de la visite (`pulse-aidd overview collecter
// --pour-claude [US-XXX]`). Une ligne par fait : « id | titre | sources courtes », puis ses liens typés. Les
// identifiants sont ceux que Claude cite comme sources dans le brouillon.
//
// Choix des fonctionnalités (3 au plus) : celles du parcours utilisateur, puis les indispensables (Must), puis les
// autres ; une fonctionnalité dont les vues rédigées sont à jour est laissée de côté. Avec US-XXX : celle-là seule.
// Le résumé se termine par les vues attendues, et par les fonctionnalités non retenues avec la phrase à dire.
// Plafond : 48 000 caractères (environ 12 000 jetons) ; au-delà, les faits transversaux sont raccourcis.
//
// Module : resume(inventaire, { us, vues }) → texte ; choisirUs(inventaire, { us, vues }) → { retenues, autres }.
"use strict";

const PLAFOND = 48000;
const US_MAX = 3;
const CLASSES_MAX = 40;
const NATURES = { appelle: "appelle", lit: "lit", ecrit: "écrit dans", contient: "demande", reference: "renvoie à", importe: "utilise", implemente: "réalise", herite: "hérite de", utilise: "reçoit" };
const SENSIBLES = /e-?mail|courriel|telephone|téléphone|adresse|iban|naissance|mot.?de.?passe|password|carte/i;

const court = (s) => (s ? `${s.chemin}${s.ligne ? `:${s.ligne}` : ""}` : "");
const ligne = (e) => `${e.id} | ${e.titre || ""}${e.niveau === "a-confirmer" ? " (à confirmer)" : ""} | ${(e.sources || []).slice(0, 2).map(court).join(", ")}`;
const relations = (e) => ((e.relations || []).length ? `    → ${e.relations.map((r) => `${NATURES[r.nature] || r.nature} ${r.vers}`).join(" ; ")}` : null);

function choisirUs(inv, { us = "", vues = [] } = {}) {
  const par = new Map(inv.elements.map((e) => [e.id, e]));
  const toutes = inv.elements.filter((e) => e.type === "us");
  if (us) return { retenues: toutes.filter((e) => e.id === `us:${us}`), autres: [] };
  const aJour = new Set(vues.filter((v) => v.type === "processus" && !v.aRevoir).map((v) => `us:${v.us}`));
  const ordre = [...(inv.meta.parcours || []), ...(inv.meta.ordre || [])].map((x) => `us:${x}`);
  const rang = (e) => {
    const i = ordre.indexOf(e.id);
    if (i >= 0) return i;
    return /must|indispensable/i.test((e.details || {}).priorite || "") ? 1000 : 2000;
  };
  const candidates = toutes.filter((e) => !aJour.has(e.id) && par.has(e.id)).sort((a, b) => rang(a) - rang(b) || a.id.localeCompare(b.id, "fr", { numeric: true }));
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

function resume(inv, { us = "", vues = [] } = {}) {
  const par = new Map(inv.elements.map((e) => [e.id, e]));
  const entrants = new Map();
  for (const e of inv.elements) for (const id of e.liens || []) entrants.set(id, [...(entrants.get(id) || []), e.id]);
  const lies = (id, type) => {
    const e = par.get(id);
    const ids = new Set([...((e && e.liens) || []), ...(entrants.get(id) || [])]);
    return [...ids].map((x) => par.get(x)).filter((x) => x && (!type || x.type === type));
  };
  const parType = (t) => inv.elements.filter((e) => e.type === t);
  const { retenues, autres } = choisirUs(inv, { us, vues });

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
  // Classes propres à l'application (le code fourni par Pulse garde son nom), à nommer en mots du métier.
  const classes = inv.elements.filter((e) => ["cas", "port", "stockage", "adaptateur", "entite", "regles", "classe"].includes(e.type) && !(e.details || {}).fourni);
  if (classes.length) transversal.push("# Classes à nommer (vue noms)", ...classes.slice(0, CLASSES_MAX).map(ligne));
  // Les champs propres à l'application d'abord : ceux du code fourni par Pulse (connexion…) passent après.
  const fourniC = (c) => ((c.details || {}).fourni ? 1 : 0);
  const champs = parType("champ").filter((c) => SENSIBLES.test(`${c.titre} ${(c.details || {}).cle}`)).sort((a, b) => fourniC(a) - fourniC(b));
  if (champs.length) transversal.push("# Champs qui sortent de l'application ou sont sensibles (trajet à proposer en premier)", ...champs.map(ligne));

  const attendues = ["", "# Vues attendues dans le brouillon"];
  const aJour = (id) => vues.some((v) => v.id === id && !v.aRevoir);
  if (!aJour("carte")) attendues.push("- carte : une seule, id « carte »");
  for (const u of retenues) {
    const n = u.id.slice(3);
    attendues.push(`- ${n} : processus (id processus:${n}), fiche (id fiche:${n}), une visite (id visite:${n})`);
  }
  const cycles = parType("table").filter((t) => ((t.details || {}).colonnes || []).some((c) => c.choix && /statut|etat|état|status|state/i.test(c.nom)));
  for (const t of cycles) if (!aJour(`cycle:${t.titre}`)) attendues.push(`- cycle de vie de ${t.id} (id cycle:${t.titre})`);
  // Séquences : d'abord une action qui écrit une information à statut (celle du cycle de vie), puis une action par
  // fonctionnalité retenue (la création en premier), deux au plus.
  // Écrit dans la table, directement ou par ce qu'elle appelle (le stockage), deux pas au plus.
  const ecritCycle = (a, pas = 2) => (a.relations || []).some((r) => (r.nature === "ecrit" && cycles.some((t) => t.id === r.vers)) || (pas > 1 && r.nature === "appelle" && par.has(r.vers) && ecritCycle(par.get(r.vers), pas - 1)));
  const parUsActions = retenues.map((u) => lies(u.id, "action").sort((a, b) => Number(ecritCycle(b)) - Number(ecritCycle(a)) || Number(/^action:creer/.test(b.id)) - Number(/^action:creer/.test(a.id)))).filter((l) => l.length);
  const actions = [...new Set([...parUsActions.flat().filter((a) => ecritCycle(a)).slice(0, 1), ...parUsActions.map((l) => l[0])])].slice(0, 2);
  for (const a of actions) if (!aJour(`sequence:${a.id.slice(7)}`)) attendues.push(`- séquence de ${a.id} (id sequence:${a.id.slice(7)})`);
  if (classes.length && !aJour("noms")) attendues.push("- noms des classes : une seule, id « noms », un nom du métier par classe de « Classes à nommer »");
  // Trajets : les champs sensibles propres à l'application, puis ceux des fonctionnalités retenues, puis les champs
  // sensibles du code fourni par Pulse.
  const desRetenues = parType("champ").filter((c) => !fourniC(c) && !champs.includes(c) && retenues.some((u) => lies(c.id, "us").some((x) => x.id === u.id)));
  const trajets = [...champs.filter((c) => !fourniC(c)), ...desRetenues, ...champs.filter(fourniC)];
  for (const c of trajets.slice(0, 2)) attendues.push(`- trajet de ${c.id} (id trajet:${(c.details || {}).cle})`);
  if (autres.length) {
    attendues.push("", `# Non retenues cette fois : ${autres.map((u) => u.id.slice(3)).join(", ")}`, `À dire à la personne : « Les vues détaillées de ${autres.map((u) => u.id.slice(3)).join(", ")} viendront en relançant /pulse:overview avec leur numéro, par exemple /pulse:overview ${autres[0].id.slice(3)}. »`);
  }

  let texte = [...tete, ...parUs, ...transversal, ...attendues].join("\n");
  if (texte.length > PLAFOND) {
    // Les faits communs sont raccourcis en premier : ceux des fonctionnalités retenues restent entiers.
    const place = PLAFOND - [...tete, ...parUs, ...attendues].join("\n").length - 200;
    let coupe = transversal.join("\n").slice(0, Math.max(0, place));
    coupe = coupe.slice(0, coupe.lastIndexOf("\n"));
    texte = [...tete, ...parUs, coupe, "(faits communs raccourcis : plafond du résumé atteint)", ...attendues].join("\n");
  }
  return texte;
}

module.exports = { resume, choisirUs, PLAFOND, US_MAX };
