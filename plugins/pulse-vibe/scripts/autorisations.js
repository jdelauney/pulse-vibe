#!/usr/bin/env node
// Pulse – les autorisations du projet (`pulse-aidd autorisations [--ecrire]`), pour /pulse:init, /pulse:tech et /pulse:spirc.
//
// Les autorisations d'un skill (allowed-tools) valent seulement pendant le tour qui l'appelle, et les sous-agents ne les
// reçoivent pas : sans règles dans le projet, Claude Code redemande l'accord à chaque contrôle, même pendant une
// réalisation autonome. Ce script calcule les règles utiles à un projet Pulse :
//   deny  : la lecture des fichiers de clés (.env…) ;
//   allow : les commandes Git de lecture et d'enregistrement (jamais l'envoi), les sous-commandes de pulse-aidd qui
//           lisent ou contrôlent (jamais celles qui touchent la production ou la configuration), et les contrôles de
//           « Commandes du projet » de docs/technical.md (lancer en local, tester, contrôler, auditer, construire ;
//           jamais installer, déployer ou migrer) ;
//   env   : trois réglages de sobriété (ENV), posés seulement si la variable n'est réglée nulle part dans le projet.
// Sans option : affiche le fichier, le nombre de règles manquantes et chacune (« - allow Bash(npm test) », « - env NOM=valeur »).
// --ecrire : ajoute les règles manquantes à .claude/settings.json (créé s'il manque ; règles existantes gardées).
// Les règles déjà présentes dans .claude/settings.local.json comptent comme présentes.
// --bac-a-sable [--ecrire] : le bac à sable de Claude Code (scripts/bac-a-sable.js) : état, puis réglage écrit.
// Affiche aussi « reprise-auto: active|desactivee|inconnue » : Claude Code reprend seul au retour de la limite des
// 5 heures (depuis la 2.1.234, réglage autoContinueAtUsageLimit de ~/.claude/settings.json, vrai par défaut).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const DENY = ["Read(./.env)", "Read(./.env.local)", "Read(./.env.*.local)", "Read(./.env.envoi)"];
const GIT = ["Bash(git status *)", "Bash(git diff *)", "Bash(git log *)", "Bash(git add *)", "Bash(git commit -m *)"];
// Sous-commandes de pulse-aidd qui lisent, contrôlent ou tiennent les documents de suivi. Les autres (secrets generer,
// envoyer, elaguer, redeployer, installer-ci, installer-hook, ligne-etat, nouveau…) passent par la demande d'accord.
// preuve lance seulement les contrôles de « Commandes du projet » déjà autorisés ici (raisonRefus).
const PULSE = [
  "qualite *", "tests *", "scenarios *", "verifier", "verifier --index", "preuve *", "verifier-spec *", "bilan", "memoire", "memoire --controle", "memoire --a-revoir", "guide", "travail-fini",
  "reference *", "modele *", "agent *", "contexte *", "etape *", "etat *", "revue *", "verifier-plan *", "impact *", "sessions *", "copier-env *",
  "pile contexte *", "pile reference *", "pile recette *", "pile migration *",
  "defauts", "defauts *", "maquettes verifier *", "maquettes capturer *", "ecran mesurer *", "textes verifier *", "contraste *", "brandkit *", "comparer *", "seo *", "sonder *",
  "secrets inventaire *", "secrets historique *", "secrets preparer *", "skill mesurer *", "skill verifier *", "paquets verifier *", "tests-figes *", "tache *", "realisation *",
].map((s) => `Bash(pulse-aidd ${s})`);
// Réglages qui retirent du texte relu à chaque étape, sans rien changer de ce que voit la personne (relevés par Fewer dans
// Claude Code 2.1.287, présents en 2.1.326) : la note sur les lignes de signature des commits sort du texte de l'outil Bash
// (environ 180 jetons par étape ; les lignes restent écrites), et le décompte de jetons après chaque étape disparaît.
// La conversation se résume vers 200 000 jetons (CLAUDE_CODE_AUTO_COMPACT_WINDOW, documenté par Claude Code) : sur deux
// projets réels réalisés en mode autonome, chaque réponse de /pulse:spirc relisait en moyenne 230 000 et 455 000 jetons,
// jusqu'à 968 000 ; Pulse reprend après un résumé (relais.js, marqueur de réalisation, plan et rapports).
const ENV = { CLAUDE_CODE_ATTRIBUTION_ANNOUNCEMENT: "0", CLAUDE_CODE_TOTAL_TOKENS_REMINDER: "off", CLAUDE_CODE_AUTO_COMPACT_WINDOW: "200000" };
// Lignes de « Commandes du projet » dont les commandes sont sans effet hors du projet.
const LIGNES = /^(lancer en local|tester|contr[ôo]les automatiques|auditer les d[ée]pendances|construire)\b/i;
const RISQUE = /\b(deploy|d[ée]ployer|migrat|migrer|push|install|publish|rm|del|reset|db:)\b/i;

const lireSi = (f) => {
  try {
    return fs.readFileSync(f, "utf8");
  } catch {
    return null;
  }
};

/**
 * Les lignes du tableau « Commandes du projet » de docs/technical.md : [{ libelle, cellule }], ou null sans section.
 * Espaces en tête et `|` final facultatifs. Lu aussi par preuve.js (pulse-aidd preuve) : une seule lecture du tableau.
 */
function lignesCommandes(racine) {
  const texte = lireSi(path.join(racine, "docs", "technical.md"));
  const morceaux = texte === null ? [] : texte.split(/^## Commandes du projet\s*$/m);
  if (morceaux.length < 2) return null;
  const lignes = [];
  for (const ligne of morceaux[1].split(/^## /m)[0].split(/\r?\n/)) {
    const m = /^\s*\|\s*([^|]+?)\s*\|(.*)$/.exec(ligne);
    if (m) lignes.push({ libelle: m[1], cellule: m[2].replace(/\|\s*$/, "") });
  }
  return lignes;
}

// Une cellule qui ne donne aucune commande : « aucune », ou un tiret (« — », « – », « - »).
const SANS_COMMANDE = /^(aucune|[—–-])$/i;
// Plusieurs commandes dans une cellule sans accents graves, hors guillemets : séparateurs du shell, virgule suivie d'une
// espace, « et », « puis », « ou ».
const PLUSIEURS = /[;&|]|,\s|\s(?:et|puis|ou|and|then)\s/i;
const horsGuillemets = (texte) => texte.replace(/"[^"]*"|'[^']*'/g, '""');

/**
 * Une cellule de « Commandes du projet » sans accents graves : « aucune » ou un tiret (choix du projet, parenthèses et
 * guillemets ignorés) → { aucune: true } ; vide → {} ; sinon la cellule elle-même, sans ses parenthèses (« $( » gardé, pour
 * le refus), est la commande → { commande }, avec { refus } quand elle en contient plusieurs. Avec des accents graves : null (les commandes sont
 * entre eux). Lu aussi par preuve.js et fin-de-tour.js.
 */
function celluleNue(cellule) {
  if (cellule.includes("`")) return null;
  const texte = cellule.replace(/(^|[^$])\([^)]*\)/g, "$1").replace(/[«»]/g, "").trim();
  if (!texte) return {};
  if (SANS_COMMANDE.test(texte)) return { aucune: true };
  if (PLUSIEURS.test(horsGuillemets(texte)))
    return { commande: texte, refus: "plusieurs commandes dans une cellule : écrivez une commande par cellule, entre accents graves, dans docs/technical.md" };
  return { commande: texte };
}

/** Pourquoi une commande du projet reste hors des autorisations, ou null quand elle est autorisée. */
function raisonRefus(commande) {
  if (/\$\(|`|[\r\n]/.test(commande)) return "contient une substitution de commande ($(…), accents graves ou retour à la ligne) : écrivez une seule commande simple entre accents graves dans docs/technical.md";
  if (/[;&|<>]/.test(commande)) return "enchaîne plusieurs commandes (&&, |, ;…) : écrivez une seule commande par paire d'accents graves dans docs/technical.md";
  if (RISQUE.test(commande)) return "installe, envoie, migre ou efface : elle reste hors des autorisations du projet, à lancer par la personne";
  if (/^https?:/i.test(commande)) return "est une adresse, pas une commande";
  return null;
}

/** Les commandes de contrôle de « Commandes du projet » (entre backticks, ou la cellule nue), sans celles qui installent ou déploient. */
function commandesDuProjet(racine) {
  const commandes = new Set();
  for (const { libelle, cellule } of lignesCommandes(racine) || []) {
    if (!LIGNES.test(libelle)) continue;
    const nue = celluleNue(cellule);
    if (nue) {
      if (nue.commande && !nue.refus && !raisonRefus(nue.commande)) commandes.add(nue.commande);
      continue;
    }
    for (const [, c] of cellule.matchAll(/`([^`]+)`/g)) {
      const commande = c.trim();
      if (commande && !raisonRefus(commande)) commandes.add(commande);
    }
  }
  return [...commandes];
}

/** Les règles attendues : { deny: [...], allow: [...] }. */
function attendues(racine) {
  const projet = commandesDuProjet(racine).flatMap((c) => [`Bash(${c})`, `Bash(${c} *)`]);
  return { deny: DENY, allow: [...GIT, ...PULSE, ...projet] };
}

function lireReglages(f) {
  const texte = lireSi(f);
  if (texte === null) return {};
  return JSON.parse(texte); // un fichier illisible arrête tout, sans l'écraser
}

const VERSION_REPRISE = [2, 1, 234];

/** La reprise automatique à la limite d'utilisation : "active", "desactivee" ou "inconnue" (version illisible). */
function repriseAuto(reglagesUtilisateur, versionClaude) {
  if (reglagesUtilisateur && reglagesUtilisateur.autoContinueAtUsageLimit === false) return "desactivee";
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(versionClaude || "");
  if (!m) return "inconnue";
  const v = [m[1], m[2], m[3]].map(Number);
  for (let i = 0; i < 3; i++) if (v[i] !== VERSION_REPRISE[i]) return v[i] < VERSION_REPRISE[i] ? "desactivee" : "active";
  return "active";
}

/** Les réglages de la personne (~/.claude/settings.json ; PULSE_REGLAGES_UTILISATEUR pour les tests), null s'ils ne se lisent pas. */
function lireReglagesUtilisateur() {
  try {
    return JSON.parse(lireSi(process.env.PULSE_REGLAGES_UTILISATEUR || path.join(os.homedir(), ".claude", "settings.json")));
  } catch {
    return null;
  }
}

/** La version de Claude Code (claude --version ; PULSE_VERSION_CLAUDE pour les tests), null si elle ne se lit pas. */
function lireVersionClaude() {
  try {
    if (process.env.PULSE_VERSION_CLAUDE !== undefined) return process.env.PULSE_VERSION_CLAUDE || null;
    const r = spawnSync("claude", ["--version"], { encoding: "utf8", timeout: 5000, shell: process.platform === "win32" });
    return r.error || r.status !== 0 ? null : (/\d+\.\d+\.\d+/.exec(r.stdout) || [null])[0];
  } catch {
    return null;
  }
}

/** Les règles manquantes : [{ sorte: "allow" | "deny" | "env", regle }] (env : « NOM=valeur »). */
function manquantes(racine) {
  const presentes = [path.join(racine, ".claude", "settings.json"), path.join(racine, ".claude", "settings.local.json")].map(lireReglages);
  const a = attendues(racine);
  const deja = (sorte, regle) => presentes.some((r) => ((r.permissions || {})[sorte] || []).includes(regle));
  const envDeja = (nom) => presentes.some((r) => r.env && Object.prototype.hasOwnProperty.call(r.env, nom));
  const env = Object.entries(ENV).filter(([nom]) => !envDeja(nom)).map(([nom, valeur]) => ({ sorte: "env", regle: `${nom}=${valeur}` }));
  return [...a.deny.map((regle) => ({ sorte: "deny", regle })), ...a.allow.map((regle) => ({ sorte: "allow", regle }))].filter((x) => !deja(x.sorte, x.regle)).concat(env);
}

function ecrire(racine) {
  const f = path.join(racine, ".claude", "settings.json");
  const r = lireReglages(f);
  const manque = manquantes(racine);
  if (!manque.length) return 0;
  r.permissions = r.permissions || {};
  for (const { sorte, regle } of manque) {
    if (sorte === "env") {
      const i = regle.indexOf("=");
      r.env = r.env || {};
      r.env[regle.slice(0, i)] = regle.slice(i + 1);
      continue;
    }
    r.permissions[sorte] = r.permissions[sorte] || [];
    if (!r.permissions[sorte].includes(regle)) r.permissions[sorte].push(regle);
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(r, null, 2) + "\n");
  return manque.length;
}

if (require.main === module) {
  const racine = process.cwd();
  try {
    const bac = require("./bac-a-sable");
    if (process.argv.includes("--bac-a-sable")) {
      const e = bac.etat(racine);
      if (process.argv.includes("--ecrire") && e.plateforme === "proposable") console.log(`fichier: .claude/settings.json\nbac-a-sable: actif\najoutes: ${bac.ecrire(racine)}`);
      else console.log(bac.formaterEtat(e));
    } else if (process.argv.includes("--ecrire")) console.log(`fichier: .claude/settings.json\necrites: ${ecrire(racine)}`);
    else {
      const manque = manquantes(racine);
      const reglagesUtilisateur = lireReglagesUtilisateur();
      // Réglage à faux : la réponse est déjà « desactivee », inutile de lancer `claude --version`.
      const version = reglagesUtilisateur && reglagesUtilisateur.autoContinueAtUsageLimit === false ? null : lireVersionClaude();
      console.log([`fichier: .claude/settings.json`, `reprise-auto: ${repriseAuto(reglagesUtilisateur, version)}`, `manquantes: ${manque.length}`, ...manque.map((x) => `- ${x.sorte} ${x.regle}`)].join("\n"));
    }
  } catch (e) {
    console.log(`erreur: ${e.message} (rien n'a été modifié dans .claude/settings.json)`);
  }
}

module.exports = { ENV, attendues, manquantes, ecrire, commandesDuProjet, lignesCommandes, celluleNue, raisonRefus, repriseAuto };
