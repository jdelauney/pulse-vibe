#!/usr/bin/env node
// Pulse – contrôle des documents écrits pendant le tour : la spec (verifier-spec.js), le plan (verifier-plan.js) et
// les fichiers de mémoire chargés à chaque session (memoire-controle.js), relancés en fin de tour (fin-de-tour.js)
// même quand la commande qui les écrit ne le fait pas (reprise, réalisation, correction à la main).
//
// Seuls les constats « à corriger » comptent, et seulement les nouveaux : avant la première écriture d'un document,
// noterAvant (appelé par garde.js, hook PreToolUse) relève ses constats déjà présents ; en fin de tour, nouveaux()
// rend ceux qui manquaient à ce relevé, puis les y ajoute. Un même constat est donc signalé une fois : un point laissé
// exprès pour la décision de la personne (« Commencer quand même ») ne relance pas le tour.
// Relevés rangés dans un dossier temporaire de la machine (PULSE_DOCUMENTS_DIR, sinon <tmp>/pulse-documents), un
// fichier par document ; un relevé sans mouvement depuis PERIME_H heures est ignoré, puis remplacé.
// Pour la mémoire, un constat se reconnaît sans son numéro de ligne.
// Le brief et le PRD n'ont que des avertissements (verifier-brief.js ne bloque jamais) : ils restent hors de ce contrôle.
//
// Module : document(rel), constats(racine, rel), noterAvant(entree), nouveaux(racine, fichiers), evaluer(entree).
// En panne, l'écriture passe et la personne est prévenue (panne.js).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");

const PERIME_H = 6;
const OUTILS = new Set(["Write", "Edit", "MultiEdit"]);
const SORTES = [
  { sorte: "spec", re: /(?:^|\/)aidd_docs\/tasks\/[^/]+\/SPEC-(US-\d+)-[^/]*\.md$/i, controle: "verifier-spec" },
  { sorte: "plan", re: /(?:^|\/)aidd_docs\/tasks\/[^/]+\/PLAN-SPEC-(US-\d+)-[^/]*\.md$/i, controle: "verifier-plan" },
  { sorte: "memoire", re: /(?:^|\/)aidd_docs\/memory\/(?!README\.md$)([^/]+)\.md$/i, controle: "memoire --controle" },
];

const posix = (p) => String(p).replace(/\\/g, "/");
const cleDe = (abs) => {
  const p = posix(path.resolve(abs));
  return process.platform === "win32" ? p.toLowerCase() : p;
};

/** La sorte et l'US d'un chemin de document ({ sorte, us, controle }), ou null. */
function document(chemin) {
  const p = posix(chemin);
  for (const s of SORTES) {
    const m = s.re.exec(p);
    if (m) return { sorte: s.sorte, us: s.sorte === "memoire" ? "" : m[1].toUpperCase(), controle: s.controle };
  }
  return null;
}

/**
 * Les constats « à corriger » du document `rel` (relatif à `racine`) : [{ cle, texte }] ; [] s'il n'en a pas.
 * La clé sert à reconnaître un constat déjà connu : sans numéro de ligne pour la mémoire (une ligne ajoutée plus haut
 * ne rend pas nouveau un constat ancien).
 */
function constats(racine, rel) {
  const doc = document(rel);
  if (!doc) return [];
  if (doc.sorte === "memoire") {
    return require("./memoire-controle")
      .constatsFichier(racine, rel)
      .filter((c) => c.gravite === "à corriger")
      .map((c) => ({ cle: c.message, texte: `${c.ou} · ${c.message}` }));
  }
  const r =
    doc.sorte === "spec" ? require("./verifier-spec").verifierSpec(racine, doc.us) : require("./verifier-plan").verifierPlan(racine, doc.us);
  // Le contrôle trouve le document par le numéro de l'US : un autre fichier du même numéro n'est pas celui écrit.
  const trouve = r && (doc.sorte === "spec" ? r.spec : r.plan);
  if (!trouve || cleDe(path.join(racine, trouve)) !== cleDe(path.join(racine, rel))) return [];
  return r.constats.filter((c) => c.gravite === "à corriger").map((c) => ({ cle: `${c.ou} · ${c.message}`, texte: `${c.ou} · ${c.message}` }));
}

function dossier() {
  return process.env.PULSE_DOCUMENTS_DIR || path.join(os.tmpdir(), "pulse-documents");
}
const fichierReleve = (abs) => path.join(dossier(), `${crypto.createHash("sha1").update(cleDe(abs)).digest("hex").slice(0, 16)}.json`);

/** Les constats connus d'un document (tableau), ou null : pas de relevé, illisible ou périmé. */
function lireReleve(abs, maintenant = Date.now()) {
  try {
    const r = JSON.parse(fs.readFileSync(fichierReleve(abs), "utf8"));
    const t = Date.parse(r && r.maj);
    if (!Array.isArray(r.connus) || Number.isNaN(t) || maintenant - t > PERIME_H * 3600 * 1000) return null;
    return r.connus.map(String);
  } catch (e) {
    return null;
  }
}

function ecrireReleve(abs, connus) {
  fs.mkdirSync(dossier(), { recursive: true });
  const cible = fichierReleve(abs);
  const temporaire = `${cible}.${process.pid}.tmp`;
  fs.writeFileSync(temporaire, JSON.stringify({ document: cleDe(abs), connus, maj: new Date().toISOString() }) + "\n", "utf8");
  fs.renameSync(temporaire, cible);
}

/** La racine du projet d'un document : le dossier qui contient son aidd_docs/. */
function racineDe(abs) {
  const p = posix(abs);
  const i = p.toLowerCase().lastIndexOf("/aidd_docs/");
  return i === -1 ? null : { racine: p.slice(0, i), rel: p.slice(i + 1) };
}

/** Hook PreToolUse (par garde.js) : avant la première écriture d'un document, relève ses constats déjà présents. */
function noterAvant(entree) {
  try {
    if (!entree || !OUTILS.has(entree.tool_name) || !entree.tool_input) return;
    const fichier = entree.tool_input.file_path;
    if (typeof fichier !== "string" || !document(fichier)) return;
    const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    const abs = path.resolve(cwd, fichier);
    if (lireReleve(abs)) return;
    const p = racineDe(abs);
    if (!p) return;
    ecrireReleve(abs, fs.existsSync(abs) ? constats(p.racine, p.rel).map((c) => c.cle) : []);
  } catch (e) {
    return require("./panne").panne("documents", e); // le relevé n'empêche jamais l'écriture
  }
}

/** Ne décide rien (garde.js lit une décision) : relève seulement, avant l'écriture ; rend une panne du relevé (panne.js). */
function evaluer(entree) {
  return noterAvant(entree) || null;
}

/**
 * Fin de tour : pour chaque document parmi `fichiers` (relatifs à `racine`), les constats « à corriger » absents du
 * relevé, en lignes prêtes à montrer ; le relevé devient les constats actuels. Sans relevé, tout constat est nouveau.
 */
function nouveaux(racine, fichiers) {
  const lignes = [];
  for (const rel of fichiers) {
    const doc = document(rel);
    if (!doc) continue;
    try {
      const abs = path.join(racine, rel);
      if (!fs.existsSync(abs)) continue;
      const actuels = constats(racine, rel);
      const connus = new Set(lireReleve(abs) || []);
      const relance = `pulse-aidd ${doc.controle}${doc.us ? ` ${doc.us}` : ""}`;
      for (const c of actuels.filter((x) => !connus.has(x.cle)))
        lignes.push(`${rel} : ${c.texte} (contrôle : ${relance} ; un point qui attend la décision de la personne se dit en une phrase, tel quel).`);
      ecrireReleve(abs, actuels.map((c) => c.cle));
    } catch (e) {
      // un document illisible n'empêche pas les autres
    }
  }
  return lignes;
}

module.exports = { document, constats, noterAvant, nouveaux, evaluer, dossier, PERIME_H };
