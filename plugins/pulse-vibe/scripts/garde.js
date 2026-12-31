#!/usr/bin/env node
// Pulse – point d'entrée unique des garde-fous (hook PreToolUse) : un seul processus Node par appel d'outil.
//
// Lit l'entrée une fois et la passe au garde-fou des commandes (garde-commandes.js, Bash et PowerShell seulement),
// au verrou des tests figés (tests-figes.js), au garde-fou des specs validées (garde-spec.js : accord demandé), à
// celui de la preuve avant le commit d'une tâche (garde-preuve.js : accord demandé), au
// garde-fou anti-secrets (garde-secrets.js), puis au contrôle des paquets installés (paquets.js : le seul qui interroge
// le réseau, et seulement pour une commande d'installation) ; enfin documents.js relève, sans rien décider, les constats
// d'une spec ou d'un plan avant leur écriture, pour que fin-de-tour.js signale seulement les nouveaux. Retient la décision la plus stricte :
// refus, puis demande d'accord ; les raisons d'un même niveau s'additionnent. Sans refus ni demande, une commande
// réécrite par le garde-fou des commandes (sortie de règles coupée par un tube) passe, tube retiré (updatedInput).
// Les garde-fous servent les projets Pulse seulement : ailleurs (un CLAUDE.md sans bloc « <!-- pulse_ » du modèle,
// du dossier courant jusqu'à la racine du dépôt), l'outil passe sans contrôle.
// Garde-fou en panne (panne.js) : jamais de refus ; accord demandé si les secrets ou les commandes n'ont pas pu être vérifiés sur
// un appel à risque, sinon un message, une fois par session. Désactivation de chaque garde-fou : voir son en-tête.
// Niveaux (doctrine des hooks, CLAUDE.md du dépôt) : refuser l'irréversible (envoi forcé, secret écrit ou lu, suppression
// totale, test figé) ; exiger l'accord de la personne (spec validée, tâche enregistrée sans preuve verte, commande qui supprime, envoie ou publie, paquet
// douteux) ; silencieux pour documents.js. Chaque règle a ses exemples dans tests/regles/ (chaque-regle.test.js).
"use strict";

const fs = require("fs");
const path = require("path");
const { panne, reponse, projetPulse } = require("./panne");

const RANG = { deny: 2, ask: 1 };

/** Décision la plus stricte d'une liste ({ decision, raison } ou null). */
function combiner(decisions) {
  const presentes = decisions.filter((d) => d && RANG[d.decision]);
  if (!presentes.length) return null;
  const rang = Math.max(...presentes.map((d) => RANG[d.decision]));
  const retenues = presentes.filter((d) => RANG[d.decision] === rang);
  return { decision: retenues[0].decision, raison: [...new Set(retenues.map((d) => d.raison))].join("\n\n") };
}

/** Le dossier le plus proche qui contient `.git` (dossier ou fichier), ou null. */
function racineProche(dossier) {
  for (let d = path.resolve(dossier); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, ".git"))) return d;
    if (path.dirname(d) === d) return null;
  }
}

/**
 * L'instantané du début du tour (instantane.js), pris au premier appel d'outil quand il manque : sous-agent qui écrit
 * (son propre tour), ou session d'un outil sans événement de début de tour. Silencieux.
 */
function instantaneAuPremierAppel(entree, cwd) {
  try {
    const { AGENTS_QUI_ECRIVENT, typeAgent } = require("./fin-de-tour");
    if (entree.agent_id && !AGENTS_QUI_ECRIVENT.includes(typeAgent(entree.agent_type))) return;
    const instantane = require("./instantane");
    // Le plus souvent l'instantané existe déjà : vu par la racine trouvée sans lancer git, l'appel coûte un accès disque.
    const proche = racineProche(cwd);
    if (proche && instantane.existe(entree, proche)) return;
    const racine = require("./tour").racineGit(cwd);
    if (racine) instantane.ouvrir(entree, racine);
  } catch (e) {
    // l'instantané ne retient jamais l'appel
  }
}

const GARDES = ["./garde-commandes", "./tests-figes", "./garde-spec", "./garde-preuve", "./garde-secrets", "./paquets", "./documents"];

const demande = (d) => ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d.decision, permissionDecisionReason: d.raison } });
const annonce = (r) => ({ systemMessage: r.message, hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: r.contexte } });

/** La sortie du hook pour une entrée, ou null : la décision la plus stricte, sinon ce qu'il faut dire d'une panne, sinon une commande réécrite. */
function decider(entree, cwd, gardes = GARDES.map((m) => [m.slice(2), () => require(m).evaluer(entree)])) {
  const decisions = [];
  const pannes = [];
  // Les commandes d'abord (rapide) : un refus est la décision la plus stricte, on s'arrête là.
  // documents.noterAvant ne décide rien : il relève les constats d'une spec ou d'un plan avant leur écriture (fin-de-tour.js).
  for (const [nom, evaluer] of gardes) {
    let d;
    try {
      d = evaluer();
    } catch (e) {
      d = panne(nom, e); // module illisible : les autres garde-fous décident quand même
    }
    if (d && d.panne) pannes.push(d.panne);
    else decisions.push(d);
    if (d && d.decision === "deny") break;
  }
  const dite = reponse(entree, pannes, cwd);
  const d = combiner([...decisions, dite]);
  if (d) return demande(d);
  // Aucun refus ni demande d'accord : une commande réécrite (accord limité à elle) est transmise telle quelle.
  const reecrite = decisions.find((x) => x && x.decision === "allow");
  if (!reecrite) return dite && annonce(dite);
  const sortie = JSON.parse(require("./garde-commandes").sortieHook(reecrite, entree));
  if (!dite) return sortie;
  sortie.hookSpecificOutput.additionalContext += `\n\n${dite.contexte}`;
  return { systemMessage: dite.message, ...sortie };
}

function principal() {
  let entree = null;
  try {
    entree = JSON.parse(fs.readFileSync(0, "utf8"));
    const cwd = entree && entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    if (!projetPulse(cwd)) return;
    const sortie = decider(entree, cwd);
    instantaneAuPremierAppel(entree, cwd);
    if (sortie) fs.writeSync(1, JSON.stringify(sortie));
  } catch (e) {
    // Entrée illisible, ou panne hors d'un garde-fou : même règle, dans un projet Pulse seulement.
    const r = reponse(entree, [panne("garde", e).panne], process.cwd());
    if (r) fs.writeSync(1, JSON.stringify(r.decision ? demande(r) : annonce(r)));
  }
}

module.exports = { combiner, projetPulse, decider, GARDES };

if (require.main === module) {
  try {
    principal();
  } catch (e) {
    // Dire la panne a échoué aussi : l'outil passe.
  }
  process.exit(0);
}
