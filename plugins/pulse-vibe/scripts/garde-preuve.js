#!/usr/bin/env node
// Pulse – garde-fou de la preuve avant le commit d'une tâche (hook PreToolUse, appelé par garde.js).
//
// En rythme complet, une tâche s'enregistre seulement quand la preuve des tests et contrôles (preuve.js) est à jour et
// verte : c'est elle qui dit « terminé », pas la parole de l'assistant. Avant un `git commit` dont le message porte
// l'identifiant d'une tâche (`feat(T3): …`), une preuve absente, périmée, rouge ou de portée insuffisante demande l'accord
// de la personne (« ask », niveau : exiger). Le garde-fou lit la preuve, il ne lance aucun test.
// Rythme : celui de la réalisation en cours (realisation.js) ; sans elle, la ligne « Rythme » du profil de CLAUDE.md, si
// elle vaut « complet ». Filet limité (« filet limité » au journal du plan de l'US) : une preuve de portée tâche suffit.
// Passe sans question : rythme rapide ou à choisir, commit sans tâche, `docs(T3)` et `test(T3)` (aucun code de
// production), projet sans « Commandes du projet » (rien à prouver), --dry-run.
//
// Module : evaluer(entree) → { decision: "ask", raison } ou null.
// Désactivation ponctuelle : PULSE_GARDE_PREUVE_OFF=1. En panne, l'outil passe et la personne est prévenue (panne.js).
"use strict";

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const SUJET = /(?:^|[\s"'=])(?!(?:docs|test)\()[a-z]+\((T\d+[a-z]?)\)!?:/m;

/** Le texte où chercher le sujet : la commande, et le fichier de message donné par -F ou --file. */
function texteMessage(commande, args, cwd) {
  const k = args.findIndex((a) => a === "-F" || a === "--file" || a.startsWith("--file="));
  if (k < 0) return commande;
  const fichier = args[k].startsWith("--file=") ? args[k].slice(7) : args[k + 1];
  try {
    return fs.readFileSync(path.resolve(cwd, fichier), "utf8");
  } catch (e) {
    return commande;
  }
}

/** Le `git commit` d'une tâche lu dans la commande : { tache, texte, prefixe }, ou null. */
function commitDeTache(entree, cwd) {
  const commande = entree.tool_input.command;
  if (!/\bcommit\b/.test(commande)) return null; // le plus souvent : rien à lire
  const { commandesSimples, optionsGlobalesGit } = require("./lecture-commande");
  for (const c of commandesSimples(commande, entree.tool_name === "PowerShell" ? "powershell" : "bash")) {
    if (c.cmd !== "git") continue;
    const { k, prefixe } = optionsGlobalesGit(c.args);
    if (c.args[k] !== "commit" || c.args.includes("--dry-run")) continue;
    const texte = texteMessage(commande, c.args.slice(k + 1), cwd);
    const m = SUJET.exec(texte);
    if (m) return { tache: m[1], texte, prefixe };
  }
  return null;
}

/** Le rythme « complet » vaut-il ici ? { us } (us : "" quand elle est inconnue), ou null. */
function rythmeComplet(racine, texte) {
  const etat = require("./realisation").lire(racine);
  if (etat) return etat.rythme === "complet" ? { us: etat.us || "" } : null;
  const bloc = /<!-- pulse_profil:debut -->([\s\S]*?)<!-- pulse_profil:fin -->/.exec(fs.readFileSync(path.join(racine, "CLAUDE.md"), "utf8"));
  if (!bloc || !/\*\*Rythme\*\*\s*:\s*complet/i.test(bloc[1])) return null;
  return { us: (/US-\d{3,}/.exec(texte) || [""])[0] };
}

/** Vrai quand le plan de l'US note « filet limité ». */
function filetLimite(racine, us) {
  const base = path.join(racine, "aidd_docs", "tasks");
  for (const groupe of fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()))
    for (const f of fs.readdirSync(path.join(base, groupe.name)))
      if (f.startsWith(`PLAN-SPEC-${us}-`) && f.endsWith(".md") && /filet limité/i.test(fs.readFileSync(path.join(base, groupe.name, f), "utf8"))) return true;
  return false;
}

/** « --exiger us » : les tests de l'US (toute la suite à la dernière US, preuve.js), pour une US connue, sans filet limité. */
function exigencesDe(racine, us) {
  if (!us) return [];
  try {
    return filetLimite(racine, us) ? [] : [`us:${us}`];
  } catch (e) {
    return [];
  }
}

const message = (tache, texte) =>
  `🧪 Pulse : rien ne prouve encore que ${tache} fonctionne sur le code à enregistrer.\n${texte.split(/\r?\n/).slice(0, 12).join("\n")}\n` +
  "Refusez : l'assistant relance les tests, ou corrige ce qui échoue, puis enregistre. Acceptez seulement si vous voulez enregistrer sans cette preuve.";

/** Décision pour une entrée de hook : { decision: "ask", raison }, ou null pour laisser passer. */
function evaluer(entree) {
  if (process.env.PULSE_GARDE_PREUVE_OFF === "1") return null;
  try {
    if (!entree || !["Bash", "PowerShell"].includes(entree.tool_name) || !entree.tool_input || typeof entree.tool_input.command !== "string") return null;
    const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    const commit = commitDeTache(entree, cwd);
    if (!commit) return null;
    const racine = execFileSync("git", [...commit.prefixe, "rev-parse", "--show-toplevel"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 5000, windowsHide: true }).trim();
    const rythme = rythmeComplet(racine, commit.texte);
    if (!rythme) return null;
    const { juger, aDesCommandes } = require("./preuve");
    if (!aDesCommandes(racine)) return null;
    const { code, texte } = juger(racine, exigencesDe(racine, rythme.us));
    return code === 0 ? null : { decision: "ask", raison: message(commit.tache, texte) };
  } catch (e) {
    return require("./panne").panne("garde-preuve", e);
  }
}

module.exports = { evaluer, exigencesDe };
