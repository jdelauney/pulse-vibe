#!/usr/bin/env node
// Pulse Next.js – garde-fou du pack (hook PreToolUse du pack ; lancé aussi par `pulseia hook` dans les autres outils).
//
// Une migration de drizzle/ déjà enregistrée dans Git a peut-être été appliquée, en local ou en ligne. La modifier
// ne la rejoue pas : la base et le code divergent sans erreur visible. Ce garde-fou refuse donc de modifier,
// déplacer ou supprimer un fichier suivi par Git sous drizzle/ (migrations .sql et dossier meta/) :
//  - par Write, Edit, MultiEdit ;
//  - par une commande qui nomme ce fichier et l'écrit, le déplace ou le supprime (redirection, tee, sed -i, perl -i,
//    rm, mv, cp vers lui, Set-Content, Add-Content, Out-File, Clear-Content, Remove-Item, Move-Item, Rename-Item).
// Une migration qui vient d'être générée (absente du dernier commit, même préparée par git add) reste modifiable ;
// `npm run db:generate` passe. Pour l'annuler, le registre drizzle/meta/_journal.json, toujours enregistré, revient à sa
// version de Git : `git checkout -- drizzle/meta/_journal.json` passe, seul ou avec la suppression des fichiers générés.
// Il refuse aussi une écriture (Write, Edit, MultiEdit) de docs/technical.md qui pose une valeur inconnue sur la ligne
// « **Hébergement** » ou « **Base** » (scripts/lignes-technique.js : liste fermée), avec les valeurs possibles ; une
// valeur inconnue déjà présente avant l'écriture ne bloque pas les autres modifications du fichier.
// Contrôles de sécurité d'une écriture (scripts/garde-securite.js, niveaux dans son en-tête) : `npm install` à la place
// de `npm ci` dans la mise en ligne, HSTS élargi, 'unsafe-eval' en ligne (accord demandé) ; secret en NEXT_PUBLIC_ (refusé).
// Actif seulement dans un projet Pulse (CLAUDE.md du modèle) qui déclare ce pack (« **Pack de pile Pulse** : next »
// dans docs/technical.md) ; ailleurs, l'outil passe sans contrôle.
// Désactivation ponctuelle : PULSE_GARDE_MIGRATIONS_OFF=1, PULSE_GARDE_TECHNIQUE_OFF=1, PULSE_GARDE_SECURITE_OFF=1.
// En panne, l'outil passe, et la personne est prévenue une fois par session (panne.js, copie de celui du cœur).
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const OUTILS_ECRITURE = new Set(["Write", "Edit", "MultiEdit"]);
const MIGRATION = /(^|\/)drizzle\/(meta\/[^/]+\.json|[^/]+\.sql)$/i;
// Verbes d'écriture, de déplacement ou de suppression, pour une commande qui nomme une migration.
const ECRIT = /(>>?|\btee\b|\bsed\b[^|;&]*\s-[a-z]*i|\bperl\b[^|;&]*\s-[a-z]*i|\brm\b|\bunlink\b|\bmv\b|\bcp\b|\bset-content\b|\badd-content\b|\bout-file\b|\bclear-content\b|\bremove-item\b|\bmove-item\b|\brename-item\b|\bcopy-item\b|\bdel\b|\btruncate\b)/i;

const REGISTRE = "drizzle/meta/_journal.json";
// Ce qui n'écrit aucune migration, retiré avant de juger : sorties jetées ou réunies, registre remis à sa version de Git.
const SANS_EFFET = [/\d?>&\d|&?\d?>>?\s*(?:\/dev\/null|\$null)(?![\w./\\-])/gi, /\bgit\s+(?:checkout|restore)\s+(?:--\s+)?(?:\.\/)?drizzle\/meta\/_journal\.json(?=\s*(?:$|&&|;|\n))/g];

/** La racine du projet Pulse qui déclare le pack next, en remontant depuis `cwd` jusqu'à la racine du dépôt ; ou null. */
function projetNext(cwd) {
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    let claude = "";
    try {
      claude = fs.readFileSync(path.join(d, "CLAUDE.md"), "utf8");
    } catch (e) {
      // pas de CLAUDE.md ici
    }
    if (claude.includes("<!-- pulse_")) {
      try {
        const technique = fs.readFileSync(path.join(d, "docs", "technical.md"), "utf8");
        return /^\*\*Pack de pile Pulse\*\*\s*:\s*next\b/m.test(technique) ? d : null;
      } catch (e) {
        return null;
      }
    }
    if (fs.existsSync(path.join(d, ".git")) || path.dirname(d) === d) return null;
  }
}

/** Le chemin relatif à la racine, en barres obliques, ou null hors de la racine. */
function relatif(racine, chemin, cwd) {
  const r = path.relative(racine, path.resolve(cwd, String(chemin || "")));
  return !r || r.startsWith("..") || path.isAbsolute(r) ? null : r.split(path.sep).join("/");
}

/** Vrai si le dernier commit contient ce fichier. */
function enregistre(racine, rel) {
  const r = spawnSync("git", ["cat-file", "-e", `HEAD:./${rel}`], { cwd: racine, windowsHide: true, timeout: 5000 });
  return r.status === 0;
}

function message(rel) {
  if (rel === REGISTRE)
    return (
      `🔒 Pulse a bloqué la modification de « ${rel} » : ce registre dit quelles migrations la base a reçues, il se change seulement par Drizzle ou par Git.\n` +
      `À faire, pour annuler des migrations générées depuis le dernier commit : \`git checkout -- ${REGISTRE}\`, supprimez leurs fichiers ` +
      `(\`drizzle/<numéro>_*.sql\` et \`drizzle/meta/<numéro>_snapshot.json\`), toutes, puis lancez \`npm run db:generate\` : une seule migration propre les remplace. ` +
      `Une migration déjà enregistrée dans Git, ou déjà appliquée à une base (\`npm run db:migrate\`), reste telle quelle : une nouvelle migration la corrige.`
    );
  return (
    `🔒 Pulse a bloqué la modification de « ${rel} » : cette migration est déjà enregistrée, elle a peut-être été appliquée à la base, en local ou en ligne. ` +
    `La modifier ne la rejouerait pas : la base et le code ne correspondraient plus, sans erreur visible.\n` +
    `À faire : laissez ce fichier tel quel. Changez la table dans src/db/<domaine>/<sujet>.table.ts, puis lancez \`npm run db:generate\` : ` +
    `une nouvelle migration décrit le changement. Expliquez-le simplement à la personne.`
  );
}

/** Les migrations enregistrées qu'une entrée de hook modifierait (chemins relatifs à la racine). */
function migrationsTouchees(entree, racine, cwd) {
  const ti = entree.tool_input || {};
  const candidats = [];
  if (OUTILS_ECRITURE.has(entree.tool_name)) candidats.push(ti.file_path);
  const commande = typeof ti.command === "string" ? SANS_EFFET.reduce((c, re) => c.replace(re, " "), ti.command) : "";
  if ((entree.tool_name === "Bash" || entree.tool_name === "PowerShell") && ECRIT.test(commande)) {
    // PowerShell prend « \ » pour séparateur sous Linux et macOS aussi : le chemin se relit en « / ».
    const ps = entree.tool_name === "PowerShell";
    for (const mot of commande.split(/[\s;&|()<>"'`]+/))
      if (/drizzle[\\/]/i.test(mot)) candidats.push((ps ? mot.replace(/\\/g, "/") : mot).replace(/^[^\w.\\/~-]+/, ""));
  }
  return candidats
    .map((c) => relatif(racine, c, cwd))
    .filter((rel) => rel && MIGRATION.test(rel) && enregistre(racine, rel));
}

/** Le contenu de `fichier` après l'écriture décrite par l'entrée (Write, Edit, MultiEdit), ou null si on ne sait pas. */
function contenuApres(entree, avant) {
  const ti = entree.tool_input || {};
  if (entree.tool_name === "Write") return typeof ti.content === "string" ? ti.content : null;
  const edits = entree.tool_name === "MultiEdit" ? ti.edits : [ti];
  if (!Array.isArray(edits)) return null;
  let texte = avant;
  for (const e of edits) {
    if (!e || typeof e.old_string !== "string" || typeof e.new_string !== "string" || !texte.includes(e.old_string)) return null;
    texte = e.replace_all ? texte.split(e.old_string).join(e.new_string) : texte.replace(e.old_string, () => e.new_string);
  }
  return texte;
}

/** Le refus d'une écriture de docs/technical.md qui pose une valeur inconnue, ou null. */
function valeurInconnue(entree, racine, cwd) {
  if (process.env.PULSE_GARDE_TECHNIQUE_OFF === "1" || !OUTILS_ECRITURE.has(entree.tool_name)) return null;
  if (relatif(racine, entree.tool_input.file_path, cwd) !== "docs/technical.md") return null;
  let avant = "";
  try {
    avant = fs.readFileSync(path.join(racine, "docs", "technical.md"), "utf8");
  } catch (e) {
    // fichier créé par cette écriture
  }
  const apres = contenuApres(entree, avant);
  if (apres === null) return null;
  const { alertes } = require("./lignes-technique");
  const deja = new Set(alertes(avant));
  const nouvelles = alertes(apres).filter((a) => !deja.has(a));
  if (!nouvelles.length) return null;
  return (
    `🔒 Pulse a bloqué cette écriture de docs/technical.md. ${nouvelles.join(" ")} ` +
    `Une autre valeur donnerait des consignes de mise en ligne ou de base fausses. À faire : écrivez l'une des valeurs possibles, ` +
    `en minuscules, ou demandez à la personne laquelle correspond à son projet.`
  );
}

/** Les contrôles de sécurité d'une écriture (garde-securite.js) : { decision, raison }, ou null. */
function securiteEcriture(entree, racine, cwd) {
  if (!OUTILS_ECRITURE.has(entree.tool_name)) return null;
  const rel = relatif(racine, entree.tool_input.file_path, cwd);
  if (!rel) return null;
  let avant = "";
  try {
    avant = fs.readFileSync(path.join(racine, rel), "utf8");
  } catch (e) {
    // fichier créé par cette écriture
  }
  const d = require("./garde-securite").controler(rel, avant, contenuApres(entree, avant));
  return d ? { decision: d.decision, raison: d.raison } : null;
}

/** La racine d'un projet Pulse dont docs/technical.md déclarera le pack next après cette écriture, ou null. */
function projetNextApres(entree, cwd) {
  const racine = projetNext(cwd);
  if (racine) return racine;
  if (entree.tool_name !== "Write" || !/^\*\*Pack de pile Pulse\*\*\s*:\s*next\b/m.test(String(entree.tool_input.content || ""))) return null;
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    try {
      if (fs.readFileSync(path.join(d, "CLAUDE.md"), "utf8").includes("<!-- pulse_")) return d;
    } catch (e) {
      // pas de CLAUDE.md ici
    }
    if (fs.existsSync(path.join(d, ".git")) || path.dirname(d) === d) return null;
  }
}

/** Décision pour une entrée de hook : { decision: "deny" | "ask", raison }, ou null. */
function evaluer(entree) {
  try {
    if (!entree || !entree.tool_input) return null;
    if (!OUTILS_ECRITURE.has(entree.tool_name) && entree.tool_name !== "Bash" && entree.tool_name !== "PowerShell") return null;
    const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    const racine = projetNextApres(entree, cwd);
    if (!racine) return null;
    const inconnue = valeurInconnue(entree, racine, cwd);
    if (inconnue) return { decision: "deny", raison: inconnue };
    const securite = securiteEcriture(entree, racine, cwd);
    if (securite) return securite;
    if (process.env.PULSE_GARDE_MIGRATIONS_OFF === "1") return null;
    const touchees = migrationsTouchees(entree, racine, cwd);
    return touchees.length ? { decision: "deny", raison: message(touchees[0]) } : null;
  } catch (e) {
    return require("./panne").panne("garde-next", e);
  }
}

module.exports = { evaluer, projetNext };

if (require.main === module) {
  try {
    const entree = JSON.parse(fs.readFileSync(0, "utf8"));
    const d = evaluer(entree);
    const dite = d && d.panne ? require("./panne").reponse(entree, [d.panne], entree.cwd || process.cwd()) : null;
    if (dite) fs.writeSync(1, JSON.stringify({ systemMessage: dite.message, hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: dite.contexte } }));
    else if (d && d.decision) fs.writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d.decision, permissionDecisionReason: d.raison } }));
  } catch (e) {
    // Entrée illisible : garde.js du cœur le dit déjà.
  }
  process.exit(0);
}
