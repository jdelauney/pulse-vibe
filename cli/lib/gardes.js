// Garde-fous de Pulse hors de Claude Code : `pulseia hook <outil> <événement>`, appelé par les hooks de chaque outil.
// L'entrée de l'outil est traduite au format Claude Code (classe de l'outil, entreeHook), passée sans modification
// aux scripts du cœur (garde.js avant un appel d'outil, apres-ecriture.js après une écriture, fin-de-tour.js
// quand l'agent rend la main) et, avant un appel d'outil, au garde-fou de chaque pack qui en a un (scripts/garde.js du pack,
// qui ne s'active que dans un projet qui le déclare), puis leur réponse, la plus stricte, est traduite pour l'outil (sortieHook).
// Un script du cœur ou d'un pack qui plante ou dépasse son délai est une panne (panne.js du cœur) : notée au journal, dite au début de
// la session suivante, et accord demandé avant un appel à risque. Une erreur de ce module laisse passer l'appel.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { racineContenu, COEUR, PACKS } = require("./chemins");
const { reecrire } = require("./textes");

// debut : synchronisation de la mémoire au début d'une session (son texte, brut, rejoint le contexte de l'agent).
// sortie : après une commande du terminal, la sortie courte d'un test ou d'une construction réussis et le rappel d'écrire
// avec Write ou Edit (sortie-courte.js), pour un outil qui laisse remplacer la sortie de la commande (OpenCode).
const SCRIPTS = { avant: "garde.js", apres: "apres-ecriture.js", fin: "fin-de-tour.js", debut: "memoire.js", sortie: "sortie-courte.js" };
/** Délai d'un script du cœur : fin-de-tour lance les contrôles du projet (60 s au plus). */
const DELAI_MS = { avant: 20000, apres: 20000, fin: 85000, debut: 20000, sortie: 20000 };

/** Un identifiant de session sûr pour les relevés du cœur (lettres, chiffres, - et _), ou undefined. */
function idSur(valeur) {
  if (valeur === undefined || valeur === null) return undefined;
  const id = String(valeur).replace(/[^\w-]/g, "-").slice(0, 100);
  return id || undefined;
}

/**
 * La réponse d'un script du cœur (format Claude Code), ramenée à une forme commune :
 * { decision: "deny"|"ask"|"allow"|null, raison, commande, contexte, bloquer }.
 */
function lireResultat(texte) {
  const vide = { decision: null, raison: "", commande: null, contexte: "", bloquer: null, sortie: null };
  let o;
  try {
    o = JSON.parse(texte);
  } catch {
    return vide;
  }
  const h = (o && o.hookSpecificOutput) || {};
  return {
    decision: ["deny", "ask", "allow"].includes(h.permissionDecision) ? h.permissionDecision : null,
    raison: reecrire(h.permissionDecisionReason || ""),
    commande: (h.updatedInput && typeof h.updatedInput.command === "string" && h.updatedInput.command) || null,
    contexte: reecrire(h.additionalContext || ""),
    bloquer: o.decision === "block" ? reecrire(o.reason || "") : null,
    // La sortie de commande remplacée (sortie-courte.js) : un chemin du dossier Git, jamais réécrit.
    sortie: (h.updatedToolOutput && typeof h.updatedToolOutput.stdout === "string" && h.updatedToolOutput.stdout) || null,
  };
}

const modulePanne = () => require(path.join(racineContenu(), COEUR, "scripts", "panne.js"));

/** La sortie d'un script lancé ; s'il a planté ou dépassé son délai, la demande d'accord au format Claude Code (appel à risque), ou rien. */
function sortieOuPanne(r, garde, entree) {
  if (!r.error && !r.signal && r.status === 0) return r.stdout || "";
  const { reponse } = modulePanne();
  const erreur = (r.error && r.error.code) || r.signal || `code ${r.status}`;
  const dite = reponse(entree, [{ garde, erreur, lieu: "script arrêté" }], entree.cwd || process.cwd());
  return dite && dite.decision ? JSON.stringify({ hookSpecificOutput: { permissionDecision: dite.decision, permissionDecisionReason: dite.raison } }) : "";
}

/** Les pannes récentes, en une phrase pour le contexte d'une nouvelle session ; "" sans panne. */
function rappelPannes(cwd) {
  let liste = [];
  try {
    liste = modulePanne().recentes(cwd || process.cwd());
  } catch {
    // le rappel ne retient jamais la mémoire du projet, qui part avec lui
  }
  return liste.length ? `Pulse – ${liste.length} panne(s) de ses contrôles ces 7 derniers jours (\`pulse-aidd pannes\`). Dites-le à la personne en une phrase et proposez /pulse:get-help.` : "";
}

/** Lance un script du cœur avec une entrée au format Claude Code ; rend sa sortie (texte). */
function lancerScript(etape, entree, outil) {
  const script = path.join(racineContenu(), COEUR, "scripts", SCRIPTS[etape]);
  const env = { ...process.env, PULSE_OUTIL: outil };
  if (entree.cwd) env.CLAUDE_PROJECT_DIR = entree.cwd;
  const r = spawnSync(process.execPath, [script], { input: JSON.stringify(entree), encoding: "utf8", env, cwd: entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : undefined, timeout: DELAI_MS[etape], windowsHide: true });
  return sortieOuPanne(r, etape === "avant" ? "garde" : etape === "fin" ? "fin-de-tour" : SCRIPTS[etape].replace(/\.js$/, ""), entree);
}

/** Avant un appel d'outil : la sortie du garde-fou de chaque pack embarqué qui en a un (scripts/garde.js). */
function lancerPacks(entree, outil) {
  const sorties = [];
  for (const dossier of Object.values(PACKS)) {
    const script = path.join(racineContenu(), dossier, "scripts", "garde.js");
    if (!fs.existsSync(script)) continue;
    const env = { ...process.env, PULSE_OUTIL: outil };
    const r = spawnSync(process.execPath, [script], { input: JSON.stringify(entree), encoding: "utf8", env, cwd: entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : undefined, timeout: DELAI_MS.avant, windowsHide: true });
    sorties.push(sortieOuPanne(r, `garde-${path.basename(dossier).replace(/^pulse-(vibe-)?/, "")}`, entree));
  }
  return sorties;
}

/**
 * Pour une commande réécrite par le garde-fou (tube retiré) dans un outil qui ne sait pas remplacer la commande :
 * un refus qui donne la commande à relancer.
 */
function refusReecriture(resultat) {
  return {
    ...resultat,
    decision: "deny",
    raison: `🔒 Pulse : relancez cette commande telle quelle, sans le tube final, pour lire toute sa sortie :\n${resultat.commande}${resultat.contexte ? `\n\n${resultat.contexte}` : ""}`,
  };
}

/**
 * Pour une demande d'accord dans un outil qui ne sait pas la poser (Codex, Cursor) : un refus qui demande
 * à l'agent d'obtenir l'accord explicite de la personne et de la laisser lancer la commande elle-même.
 */
function refusAccord(resultat) {
  return {
    ...resultat,
    decision: "deny",
    raison:
      `${resultat.raison}\n\nCet outil ne sait pas demander l'accord de la personne au moment de la commande : ` +
      "expliquez-lui ce que fait cette commande et ses conséquences, puis proposez-lui de la lancer elle-même dans son terminal si elle est d'accord.",
  };
}

const RANG = { deny: 3, ask: 2, allow: 1 };

/** Le résultat le plus strict de plusieurs (un patch qui touche plusieurs fichiers) ; les raisons d'un même rang s'additionnent. */
function combiner(resultats) {
  const vide = lireResultat("");
  if (!resultats.length) return vide;
  const rang = (r) => (r.bloquer ? 4 : RANG[r.decision] || 0);
  const max = Math.max(...resultats.map(rang));
  const retenus = resultats.filter((r) => rang(r) === max);
  if (max === 0) return { ...vide, contexte: retenus.map((r) => r.contexte).filter(Boolean).join("\n\n"), sortie: (retenus.find((r) => r.sortie) || vide).sortie };
  return { ...retenus[0], raison: [...new Set(retenus.map((r) => r.raison).filter(Boolean))].join("\n\n") };
}

/** Lit un patch au format apply_patch (Codex, OpenCode) : [{ chemin, sorte: "ajout"|"modif"|"suppression", ajoute }], « ajoute » = les lignes ajoutées. */
function lirePatch(texte) {
  const fichiers = [];
  let courant = null;
  for (const ligne of String(texte || "").split(/\r?\n/)) {
    const m = /^\*\*\* (Add|Update|Delete) File: (.+)$/.exec(ligne);
    const deplace = /^\*\*\* Move to: (.+)$/.exec(ligne);
    if (m) {
      courant = { chemin: m[2].trim(), sorte: { Add: "ajout", Update: "modif", Delete: "suppression" }[m[1]], ajoute: [] };
      fichiers.push(courant);
    } else if (deplace && courant) courant.chemin = deplace[1].trim();
    else if (courant && ligne.startsWith("+")) courant.ajoute.push(ligne.slice(1));
  }
  return fichiers.map((f) => ({ ...f, ajoute: f.ajoute.join("\n") }));
}

/** Entrées Claude Code (Write ou Edit) pour chaque fichier d'un patch. */
function entreesPatch(texte, base) {
  return lirePatch(texte)
    .filter((f) => f.sorte !== "suppression")
    .map((f) => ({
      ...base,
      tool_name: f.sorte === "ajout" ? "Write" : "Edit",
      tool_input: { file_path: path.resolve(base.cwd || process.cwd(), f.chemin), ...(f.sorte === "ajout" ? { content: f.ajoute } : { old_string: "", new_string: f.ajoute }) },
    }));
}

/** `pulseia hook <outil> <événement>` : lit l'entrée de l'outil, écrit sa réponse, rend le code de sortie. */
/**
 * PULSEIA_ENREGISTRER=<dossier> : garde l'entrée brute de chaque hook dans <dossier>/<outil>/<événement>-<n>.json,
 * au format des entrées rejouées par cli/tests/hotes.test.js. Le dossier du projet devient {projet} et le dossier
 * personnel {maison} : aucun chemin du poste dans le fichier. Jamais d'erreur : l'appel continue.
 */
function enregistrer(dossier, outil, evenement, brut) {
  try {
    const projet = brut.cwd || (Array.isArray(brut.workspace_roots) && brut.workspace_roots[0]) || null;
    let texte = JSON.stringify(brut, null, 2);
    for (const [chemin, marque] of [[projet, "{projet}"], [require("os").homedir(), "{maison}"]]) {
      if (!chemin) continue;
      for (const forme of new Set([chemin, chemin.replace(/\\/g, "/")])) texte = texte.split(JSON.stringify(forme).slice(1, -1)).join(marque);
    }
    const cible = path.join(dossier, outil);
    fs.mkdirSync(cible, { recursive: true });
    const nom = (n) => path.join(cible, `${evenement}-${n}.json`);
    let n = 1;
    while (fs.existsSync(nom(n))) n++;
    fs.writeFileSync(nom(n), `${JSON.stringify({ source: "enregistré", appels: [{ evenement, entree: JSON.parse(texte), attendu: "à compléter" }] }, null, 2)}\n`);
  } catch {
    // L'enregistrement sert aux essais : il ne gêne jamais l'outil.
  }
}

function hook(outil, evenement, texte) {
  const c = require("./cibles").cible(outil); // chargé ici : les classes des outils utilisent ce module
  if (!c || typeof c.entreeHook !== "function") return { sortie: "", code: 0 };
  let brut;
  try {
    brut = JSON.parse(texte || "{}");
  } catch {
    return { sortie: "", code: 0 };
  }
  if (process.env.PULSEIA_ENREGISTRER) enregistrer(process.env.PULSEIA_ENREGISTRER, outil, evenement, brut);
  try {
    // entreeHook : { etape, entrees: [entrée Claude Code…] }, ou null quand l'événement ne concerne pas Pulse.
    const traduite = c.entreeHook(evenement, brut);
    if (!traduite || !traduite.entrees.length) return c.sortieHook(evenement, lireResultat(""), brut);
    // Début de session : memoire.js écrit du texte (et non du JSON), à ajouter au contexte de l'agent.
    if (traduite.etape === "debut") return c.sortieHook(evenement, { ...lireResultat(""), contexte: reecrire([lancerScript("debut", traduite.entrees[0], outil).trim(), rappelPannes(traduite.entrees[0].cwd)].filter(Boolean).join("\n\n")) }, brut);
    const resultats = traduite.entrees.flatMap((e) => [lancerScript(traduite.etape, e, outil), ...(traduite.etape === "avant" ? lancerPacks(e, outil) : [])].map(lireResultat));
    return c.sortieHook(evenement, combiner(resultats), brut);
  } catch {
    return { sortie: "", code: 0 };
  }
}

module.exports = { hook, lireResultat, sortieOuPanne, rappelPannes, lancerScript, lancerPacks, refusReecriture, refusAccord, idSur, combiner, lirePatch, entreesPatch, SCRIPTS };
