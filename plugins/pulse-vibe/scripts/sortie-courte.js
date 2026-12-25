#!/usr/bin/env node
// Pulse – sortie courte des tests, contrôles et constructions lancés directement (hook PostToolUse, Bash et PowerShell).
//
// Une sortie longue reste dans le contexte et repasse par le modèle à chaque appel suivant. Après une commande de test, de
// contrôle ou de construction réussie dont la sortie dépasse LIGNES_ENTIERES lignes ou OCTETS_ENTIERS caractères, ce
// hook range la sortie complète dans le dossier Git (`git rev-parse --git-path pulse-sorties`, propre à chaque dossier
// de travail, jamais dans un commit ; les GARDEES dernières) et la remplace pour Claude (updatedToolOutput) par une
// vue courte : les lignes d'erreur et d'avertissement, les lignes de bilan, les dernières lignes, et le chemin du
// fichier complet. La commande elle-même tourne comme toujours, avec les accords de la personne.
// Laissées telles quelles : une commande en échec (Claude Code ne laisse pas remplacer sa sortie : les lancements
// officiels passent par `pulse-aidd preuve`, qui résume déjà), les sorties de pulse-aidd (les règles se lisent en
// entier), une sortie qui contient une clé secrète (motifs.js : rien n'est copié), et toute commande qui n'est ni un
// outil de test, de contrôle ou de construction connu (CONTROLE) ni une commande de « Commandes du projet ».
// Chaque lancement d'un contrôle, réussi (PostToolUse) ou en échec (PostToolUseFailure), est aussi noté dans le relevé
// de la session (tour.noterControle), `pulse-aidd preuve` compris : fin-de-tour.js y repère une erreur corrigée.
// En fin de tâche ou d'US, il signale aussi à Claude une conversation devenue longue (conversation-longue.js).
// Une commande qui écrit un fichier de code (ecriture-shell.js) reçoit le rappel d'écrire avec Write ou Edit, une fois
// par agent (niveau informer).
// Silencieux hors d'un projet Pulse et sur toute erreur.
// Module : estControle(commande, racine), vueCourte(texte, chemin) → texte | null.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const LIGNES_ENTIERES = 40;
const OCTETS_ENTIERS = 4000;
const PROBLEMES = 20;
const BILANS = 6;
const DERNIERES = 6;
const LIGNE_MAX = 200;
const GARDEES = 20;

const OUTIL = String.raw`(?:vitest|jest|mocha|playwright\s+test|tsc|eslint|prettier\s+--check|next\s+(?:build|lint)|biome\s+(?:check|lint|ci)|pytest|ruff\s+check|mypy|cargo\s+(?:test|build|check|clippy)|go\s+(?:test|build|vet))`;
const CONTROLE = new RegExp(
  String.raw`^(?:(?:npx|bunx)\s+(?:--yes\s+)?|pnpm\s+(?:exec\s+|dlx\s+)?|yarn\s+(?:dlx\s+)?|python3?\s+-m\s+)?${OUTIL}\b|^(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|build|lint|typecheck|type-check|check|e2e|test:[\w:-]+|lint:[\w:-]+)\b`,
  "i",
);
const PROBLEME = /\b(error|erreur|errors|fail(?:ed|ure|s)?|warn(?:ing)?s?|exception|panic|assertion|cannot|unable)\b|[✗✖×⚠]/i;
const BILAN = /\b(tests?|test files|suites?|passed|failed|skipped|pass|fail|compiled|route|first load|done in|duration|errors?|warnings?)\b.*\d|\d.*\b(passed|failed|errors?|warnings?)\b/i;

/** Vrai pour un outil de test, de contrôle ou de construction connu, ou une commande de « Commandes du projet ». */
function estControle(commande, racine) {
  const c = String(commande || "").trim();
  if (!c || /\bpulse-aidd\b/.test(c)) return false;
  if (CONTROLE.test(c)) return true;
  try {
    return require("./autorisations")
      .commandesDuProjet(racine)
      .some((p) => c === p || c.startsWith(`${p} `));
  } catch {
    return false;
  }
}

const couper = (ligne) => (ligne.length > LIGNE_MAX ? `${ligne.slice(0, LIGNE_MAX - 1)}…` : ligne);

/** La vue courte d'une sortie, ou null quand elle est assez courte pour être lue telle quelle. */
function vueCourte(texte, chemin) {
  const t = String(texte).replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").replace(/\s+$/, "");
  const lignes = t.split(/\r?\n/);
  if (lignes.length <= LIGNES_ENTIERES && t.length <= OCTETS_ENTIERS) return null;
  const fin = lignes.slice(-DERNIERES);
  const avant = lignes.slice(0, -DERNIERES);
  const problemes = [...new Set(avant.filter((l) => PROBLEME.test(l)).map((l) => couper(l.trim())))];
  const bilans = [...new Set(avant.filter((l) => !PROBLEME.test(l) && BILAN.test(l)).map((l) => couper(l.trim())))].slice(-BILANS);
  const parties = [`[Sortie raccourcie par Pulse : ${lignes.length} lignes. La sortie complète est dans ${chemin} : cherchez-y avec Grep, ou lisez une plage avec Read (offset, limit).]`];
  if (problemes.length) {
    parties.push("Erreurs et avertissements :", ...problemes.slice(0, PROBLEMES));
    if (problemes.length > PROBLEMES) parties.push(`… et ${problemes.length - PROBLEMES} autres lignes semblables`);
  }
  if (bilans.length) parties.push("Bilan :", ...bilans);
  parties.push("Fin de la sortie :", ...fin.map(couper));
  return parties.join("\n");
}

/** Range la sortie complète dans le dossier Git et rend son chemin ; garde les GARDEES dernières. */
function ranger(racine, texte) {
  const r = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-path", "pulse-sorties"], { cwd: racine, encoding: "utf8" });
  if (r.status !== 0 || !r.stdout.trim()) return null;
  const dossier = r.stdout.trim();
  fs.mkdirSync(dossier, { recursive: true });
  const fichier = path.join(dossier, `sortie-${Date.now()}-${process.pid}.txt`);
  fs.writeFileSync(fichier, texte);
  const anciennes = fs
    .readdirSync(dossier)
    .filter((f) => /^sortie-\d+-\d+\.txt$/.test(f))
    .sort((a, b) => Number(a.split("-")[1]) - Number(b.split("-")[1]));
  for (const f of anciennes.slice(0, Math.max(0, anciennes.length - GARDEES))) fs.rmSync(path.join(dossier, f), { force: true });
  return fichier.replace(/\\/g, "/");
}

/** Note le lancement d'un contrôle (ou de `pulse-aidd preuve`) dans le relevé de la session. */
function noterLancement(entree, racine) {
  const commande = String((entree.tool_input && entree.tool_input.command) || "").trim();
  // Seules les preuves qui lancent les tests ou la construction comptent : « preuve etat » contrôle la démarche, pas le projet.
  if (!/^pulse-aidd\s+preuve\s+(lancer|construire)\b/.test(commande) && !estControle(commande, racine)) return;
  // Une sortie interrompue, ou une commande partie en arrière-plan, ne dit rien de l'issue.
  if ((entree.tool_response && entree.tool_response.interrupted) || (entree.tool_input && entree.tool_input.run_in_background)) return;
  require("./tour").noterControle(entree, racine, entree.hook_event_name === "PostToolUseFailure" ? "echec" : "reussite", commande);
}

/** Le rappel d'écrire le code avec Write ou Edit (ecriture-shell.js), une fois par agent ou par session ; sinon null. */
function rappelEcriture(entree, racine) {
  const { ecritDuCode, RAPPEL } = require("./ecriture-shell");
  if (!ecritDuCode(entree.tool_input && entree.tool_input.command)) return null;
  const tour = require("./tour");
  const k = tour.cle(entree);
  if (!k) return null;
  const fait = path.join(tour.dossierEtat(racine), `${k}.rappel-ecriture`);
  if (fs.existsSync(fait)) return null;
  fs.mkdirSync(path.dirname(fait), { recursive: true });
  fs.writeFileSync(fait, "1");
  return RAPPEL;
}

/** En fin de tâche ou d'US : la ligne « conversation-longue » (conversation-longue.js), ou null. */
function avisConversation(entree, racine) {
  if (!/\bpulse-aidd\s+(realisation|bilan)\b/.test(String((entree.tool_input && entree.tool_input.command) || ""))) return null;
  const marqueur = require("./realisation").lire(racine);
  return require("./conversation-longue").avis(entree, Boolean(marqueur && marqueur.autonome));
}

function principal() {
  const entree = JSON.parse(fs.readFileSync(0, "utf8"));
  if (!entree || typeof entree !== "object") return;
  const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
  if (!require("./garde").projetPulse(cwd)) return;
  const racine = require("./tour").racineGit(cwd);
  if (!racine) return;
  noterLancement(entree, racine);
  const evenement = entree.hook_event_name === "PostToolUseFailure" ? "PostToolUseFailure" : "PostToolUse";
  const rappel = rappelEcriture(entree, racine);
  const longue = evenement === "PostToolUse" && avisConversation(entree, racine);
  const contexte = [rappel, longue].filter(Boolean).join("\n\n");
  const informer = () => contexte && fs.writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: evenement, additionalContext: contexte } }));
  if (longue || evenement === "PostToolUseFailure") return void informer(); // une sortie en échec reste telle quelle
  const reponse = entree.tool_response;
  if (!reponse || typeof reponse !== "object" || typeof reponse.stdout !== "string" || reponse.interrupted || reponse.isImage) return void informer();
  if (!estControle(entree.tool_input && entree.tool_input.command, racine)) return void informer();
  const complet = [reponse.stdout, typeof reponse.stderr === "string" ? reponse.stderr : ""].filter((s) => s.trim()).join("\n");
  if (vueCourte(complet, "") === null) return void informer();
  if (require("./motifs").trouverSecrets(complet).length) return void informer();
  const chemin = ranger(racine, complet);
  if (!chemin) return void informer();
  const court = vueCourte(complet, chemin);
  const sortie = { hookEventName: "PostToolUse", updatedToolOutput: { ...reponse, stdout: court, stderr: "" } };
  if (contexte) sortie.additionalContext = contexte;
  fs.writeSync(1, JSON.stringify({ hookSpecificOutput: sortie }));
}

if (require.main === module) {
  try {
    principal();
  } catch {
    // Une sortie qui ne se raccourcit pas reste telle quelle : la session continue comme sans ce hook.
  }
}

module.exports = { estControle, vueCourte, CONTROLE };
