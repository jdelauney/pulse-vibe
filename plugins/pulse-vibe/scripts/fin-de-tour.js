#!/usr/bin/env node
// Pulse – point d'entrée des hooks Stop et SubagentStop, actif seulement dans un projet Pulse :
// quand l'agent rend la main, contrôle les seuls fichiers écrits pendant le tour (relevé de tour.js : Write, Edit, MultiEdit ;
// et instantane.js : fichiers changés depuis le début du tour, terminal, générateurs et commits compris) :
// règles contrôlées du projet, clés secrètes, défauts « IA » graves, contrôles 🔴 du pack de pile (controles-pack.js), nouveaux constats « à corriger » d'une spec ou
// d'un plan (documents.js), et contrôles automatiques de « Commandes du projet »
// pendant une réalisation (pendantUneTache) ; un contrôle en échec bloque seulement si sa sortie nomme
// un fichier du tour ; composant né pendant la tâche hors du dossier de son niveau (structure.js). Chaque fichier suit les règles de sa propre racine Git (tour.parRacine).
// Bloque au plus deux fois de suite, puis demande de dire à la personne ce qui reste à corriger.
// Niveaux (doctrine des hooks, CLAUDE.md du dépôt) : exiger pour un constat sur un fichier du tour (fin bloquée,
// deux fois au plus) ; informer ensuite, et pour le rappel d'une erreur corrigée.
// Un contrôle en panne n'arrête ni les autres ni la fin du tour : la personne est prévenue, une fois par session (panne.js).
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { panne, reponse } = require("./panne");

// Agents qui écrivent (avec ou sans préfixe « pulse: ») ; test-writer écrit des tests d'abord, qui
// échouent par conception : ses fichiers passent les règles et les secrets, pas les contrôles rapides.
const AGENTS_QUI_ECRIVENT = ["implementer", "fixer", "test-writer"];
const AGENTS_CONTROLES_RAPIDES = ["implementer", "fixer"];
const typeAgent = (t) => (typeof t === "string" ? t.split(":").pop() : "");
const RELANCES_MAX = 2;
const DELAI_S = 60;
const TAILLE_MAX = 512 * 1024;
const CONSTATS_MAX = 10; // doctrine des hooks (CLAUDE.md du dépôt)
const LIGNES_SORTIE = 40;
const DEPASSE = 124; // code du lanceur quand le délai est dépassé
const INTROUVABLE = /Missing script|command not found|n'est pas reconnu|not recognized as an internal or external command/i;

// Pannes des contrôles de ce tour, dites avec la réponse du hook.
const pannes = [];
/** Le résultat d'un contrôle, ou `defaut` s'il plante (panne relevée). */
function essayer(controle, defaut = []) {
  try {
    return controle();
  } catch (e) {
    pannes.push(panne("fin-de-tour", e).panne);
    return defaut;
  }
}

/** Contenu texte d'un fichier relevé, ou null : disparu, dossier, trop gros ou binaire. */
function lireTexte(racine, fichier) {
  try {
    const chemin = path.join(racine, fichier);
    const st = fs.statSync(chemin);
    if (!st.isFile() || st.size > TAILLE_MAX) return null;
    const brut = fs.readFileSync(chemin);
    if (brut.subarray(0, 8192).includes(0)) return null;
    return brut.toString("utf8");
  } catch (e) {
    return null;
  }
}

/** Le numéro de la première ligne qui contient le motif d'une règle « interdit », ou 0. */
function ligneDe(regle, contenu) {
  if (regle.sorte !== "interdit") return 0;
  const lignes = contenu.split(/\r?\n/);
  const i = lignes.findIndex((l) => (regle.motif ? regle.motif.test(l) : l.includes(regle.brut)));
  return i + 1;
}

/** Vrai pour un fichier absent du dernier commit : né pendant la tâche en cours. */
const nouveauFichier = (racine, fichier) =>
  spawnSync("git", ["cat-file", "-e", `HEAD:./${fichier.replace(/\\/g, "/")}`], { cwd: racine, windowsHide: true }).status !== 0;

function constatsFichiers(racine, fichiers) {
  const { lireRegles, enfreintes } = require("./regles");
  const { trouverSecrets, estFichierEnv } = require("./motifs");
  const regles = essayer(() => lireRegles(racine));
  const structure = require("./structure");
  const lrs = essayer(() => structure.lrsAttendue(racine), null);
  const constats = [];
  for (const fichier of fichiers) {
    const contenu = lireTexte(racine, fichier);
    if (contenu === null) continue;
    // Nouveau composant hors du dossier de son niveau (structure.js) ; l'existant garde sa place.
    if (lrs && essayer(() => structure.sansNiveau(fichier), false) && nouveauFichier(racine, fichier)) constats.push(structure.message(fichier));
    for (const r of regles)
      for (const m of essayer(() => enfreintes([r], [{ fichier, contenu }]))) {
        const ligne = ligneDe(r, contenu);
        constats.push(ligne ? m.replace(`${fichier} : `, `${fichier}, ligne ${ligne} : `) : m);
      }
    if (!estFichierEnv(fichier)) {
      const secrets = essayer(() => trouverSecrets(contenu));
      if (secrets.length) constats.push(`${fichier} : contient une ${secrets.join(", ")} (une clé secrète se range dans .env, jamais dans le code).`);
    }
    // Défauts « IA » sûrs (defauts.js) : les 🔴 seulement ; les 🟠 vont au reviewer.
    for (const d of essayer(() => require("./defauts").constats(racine, fichier, contenu, { graves: true }))) constats.push(d.message);
    // Contrôles du pack de pile déclaré (controles-pack.js) : ses 🔴, seulement ceux que le tour a apportés.
    for (const d of require("./controles-pack").constatsDuPack(racine, fichier, contenu, { graves: true, nouveaux: true, enPanne: (e) => pannes.push(panne("fin-de-tour", e).panne) })) constats.push(d.message);
  }
  return constats;
}

/**
 * Vrai quand un plan de aidd_docs/tasks/ a une tâche en cours (« - [~] **T… ») dans « ## Tâches » (ou « ## Taches »)
 * qui ne porte pas la sous-ligne « En pause : Q<n> » (elle attend une décision : personne n'y travaille).
 */
function tacheEnCours(racine) {
  const taches = path.join(racine, "aidd_docs", "tasks");
  let dossiers = [];
  try {
    dossiers = fs.readdirSync(taches, { withFileTypes: true }).filter((x) => x.isDirectory());
  } catch (e) {
    return false;
  }
  for (const d of dossiers) {
    let plans = [];
    try {
      plans = fs.readdirSync(path.join(taches, d.name)).filter((f) => /^PLAN-.*\.md$/.test(f));
    } catch (e) {
      continue;
    }
    for (const p of plans) {
      let dans = false;
      let texte = "";
      try {
        texte = fs.readFileSync(path.join(taches, d.name, p), "utf8");
      } catch (e) {
        continue; // plan illisible : les autres comptent
      }
      let enCours = false; // la tâche [~] lue en dernier, tant qu'aucune sous-ligne « En pause » ne la suit
      for (const ligne of texte.split(/\r?\n/)) {
        if (/^##\s/.test(ligne)) {
          if (enCours) return true;
          dans = /^##\s+T[âa]ches\s*$/i.test(ligne);
        } else if (dans && /^- \[.\]\s+\*\*T\d+/.test(ligne)) {
          if (enCours) return true;
          enCours = /^- \[~\]/.test(ligne);
        } else if (enCours && /^\s+- En pause\s*:/i.test(ligne)) enCours = false;
      }
      if (enCours) return true;
    }
  }
  return false;
}

/**
 * Les contrôles rapides se lancent seulement pendant une réalisation : marqueur vivant (realisation.js, sous la racine
 * du groupe ou celle de la session), tâche [~] hors pause, et au moins un fichier relevé hors de docs/ et aidd_docs/.
 */
function pendantUneTache(groupe, racineSession) {
  if (!groupe.fichiers.some((f) => !/^(docs|aidd_docs)\//.test(f))) return false;
  const { lire } = require("./realisation");
  const racines = [...new Set([groupe.racine, racineSession])];
  return racines.some((r) => lire(r)) && racines.some((r) => tacheEnCours(r));
}

/** Les commandes entre accents graves d'une cellule, hors parenthèses (« (corriger le format : `…`) »). */
function commandesDe(cellule) {
  const commandes = [];
  let profondeur = 0;
  let courante = null;
  for (const c of cellule) {
    if (courante !== null) {
      if (c === "`") {
        if (profondeur === 0 && courante.trim()) commandes.push(courante.trim());
        courante = null;
      } else courante += c;
    } else if (c === "`") courante = "";
    else if (c === "(") profondeur++;
    else if (c === ")") profondeur = Math.max(0, profondeur - 1);
    else if (c === "|") break;
  }
  return commandes;
}

/**
 * Les contrôles automatiques de « Commandes du projet » (docs/technical.md), ou [] : même lecture que la preuve
 * (lignesCommandes et celluleNue d'autorisations.js) ; une commande hors des autorisations du projet (raisonRefus,
 * plusieurs commandes dans une cellule) n'est jamais lancée.
 */
function controlesRapides(racine) {
  const { lignesCommandes, celluleNue, raisonRefus } = require("./autorisations");
  const ligne = (lignesCommandes(racine) || []).find((l) => /^contr[ôo]les automatiques\b/i.test(l.libelle));
  if (!ligne) return [];
  const nue = celluleNue(ligne.cellule);
  const commandes = nue ? (nue.commande && !nue.refus ? [nue.commande] : []) : commandesDe(ligne.cellule);
  return commandes.filter((c) => !raisonRefus(c));
}

const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Vrai quand la sortie d'un contrôle nomme un des fichiers relevés : chemin relatif à la racine (`src/a.ts`,
 * `./src/a.ts`, ou à la fin d'un chemin absolu), `\` lus comme `/`. Un échec qui ne nomme aucun fichier du
 * tour (erreur ailleurs dans le projet, configuration) ne bloque pas : ce tour ne l'a pas causé.
 */
function nommeUnFichier(texte, racine, fichiers) {
  const sortie = texte.replace(/\\/g, "/");
  const minuscules = process.platform === "win32" || /^[a-z]:\//i.test(sortie);
  const base = String(racine).replace(/\\/g, "/").replace(/\/+$/, "");
  return fichiers.some((rel) => {
    const absolu = `${base}/${rel}`;
    if (minuscules ? sortie.toLowerCase().includes(absolu.toLowerCase()) : sortie.includes(absolu)) return true;
    return new RegExp(`(^|[^\\w.-])${echapper(rel)}(?![\\w/-]|\\.\\w)`, minuscules ? "mi" : "m").test(sortie);
  });
}

// Un contrôle qui réécrit les fichiers (`prettier --write`, `eslint --fix`, `ruff format`, `npm run format`,
// `cargo fmt`, `lint:fix`) n'a pas sa place en fin de tour : il modifierait le travail sans que l'agent le voie.
// Il est sauté ; seules les commandes qui vérifient sans modifier sont lancées.
const REECRIT = /(^|\s)--(write|fix)(?![\w-])|(^|\s)(format|fmt)(\s|$)|:(fix|format)(?![\w:-])/i;

/** Lance les contrôles l'un après l'autre dans le délai ; renvoie les constats des échecs qui nomment un fichier du tour. */
function lancerControles(racine, commandes, fichiers) {
  const delai = (Number(process.env.PULSE_FIN_DE_TOUR_DELAI) > 0 ? Number(process.env.PULSE_FIN_DE_TOUR_DELAI) : DELAI_S) * 1000;
  const fin = Date.now() + delai;
  const constats = [];
  for (const commande of commandes) {
    if (REECRIT.test(commande)) continue;
    const reste = fin - Date.now();
    if (reste <= 0) break;
    // Par le lanceur (arrêt de toute la commande au délai), sortie dans un fichier : rien ne retient le hook.
    const sortie = path.join(os.tmpdir(), `pulse-fin-${process.pid}-${Date.now()}.txt`);
    const fd = fs.openSync(sortie, "w");
    let r;
    try {
      r = spawnSync(process.execPath, [__filename, "--lancer", commande, String(reste)], { cwd: racine, timeout: reste + 10000, stdio: ["ignore", fd, fd], windowsHide: true });
    } finally {
      fs.closeSync(fd);
    }
    let texte = "";
    try {
      texte = fs.readFileSync(sortie, "utf8");
      fs.unlinkSync(sortie);
    } catch (e) {
      // sortie illisible
    }
    if (r.error || r.signal || r.status === null || r.status === DEPASSE) continue; // délai dépassé ou lancement impossible
    const lignesSortie = texte.replace(/\s+$/, "").split(/\r?\n/);
    if (r.status === 0 || r.status === 127 || r.status === 9009 || INTROUVABLE.test(lignesSortie.slice(-5).join("\n"))) continue;
    if (!nommeUnFichier(texte, racine, fichiers)) continue;
    let lignes = lignesSortie.slice(-LIGNES_SORTIE).join("\n");
    // Des lignes très longues : la fin seulement, où se trouvent les erreurs (CONSTAT_MAX pour tout le constat).
    if (lignes.length > CONSTAT_MAX - 300) {
      const debut = lignes.length - (CONSTAT_MAX - 300);
      const i = lignes.indexOf("\n", debut);
      lignes = "…" + lignes.slice(i >= 0 ? i : debut);
    }
    constats.push(`Le contrôle automatique \`${commande}\` échoue :\n\`\`\`\n${lignes}\n\`\`\``);
  }
  return constats;
}

// La liste reste sous la place d'un hook (texte-hook.js), avec les phrases qui l'entourent : un texte plus long serait
// rangé dans un fichier par Claude Code, à relire en une étape de plus.
const { TEXTE_HOOK_MAX, borner } = require("./texte-hook");
const PLACE_LISTE = TEXTE_HOOK_MAX - 600;
const CONSTAT_MAX = 2500;

const liste = (constats) => {
  const vus = [];
  let taille = 0;
  for (const c of constats.slice(0, CONSTATS_MAX)) {
    const ligne = `- ${borner(c, CONSTAT_MAX, c.includes("```") ? "\n…\n```" : "\n…")}`;
    if (taille + ligne.length + 1 > PLACE_LISTE - 4) break;
    vus.push(ligne);
    taille += ligne.length + 1;
  }
  if (vus.length < constats.length) vus.push("- …");
  return vus.join("\n");
};

let sortie = null;
/** Ajoute un texte au contexte de l'agent, sans bloquer la fin du tour. */
function informer(evenement, texte) {
  sortie = { hookSpecificOutput: { hookEventName: evenement, additionalContext: texte } };
}

/**
 * Le rappel d'inscrire une erreur corrigée, ou null : pendant une réalisation (marqueur vivant), un contrôle passé
 * d'un échec à une réussite depuis le dernier rappel, et pas encore de rappel pour cette tâche.
 */
function rappelCorrection(cleEntree, racine) {
  const tour = require("./tour");
  const corrigees = tour.erreursCorrigees(cleEntree, racine);
  if (!corrigees.length) return null;
  tour.effacerControles(cleEntree, racine);
  const m = require("./realisation").lire(racine);
  if (!m || tour.rappelFait(cleEntree, racine, `${m.us || ""}-${m.tache || ""}`)) return null;
  const commande = corrigees[0].length > 80 ? `${corrigees[0].slice(0, 79)}…` : corrigees[0];
  return (
    `Pulse – une erreur vient d'être corrigée (« ${commande} » échouait, puis a réussi). ` +
    "Si elle peut revenir, proposez à la personne de l'inscrire dans « Pièges et leçons » de la mémoire, à l'étape Mémoire de la tâche (en mode autonome, avec les questions regroupées)."
  );
}

function principal(entree) {
  if (!entree || typeof entree !== "object") return;
  const evenement = entree.hook_event_name === "SubagentStop" ? "SubagentStop" : "Stop";
  const agent = typeAgent(entree.agent_type);
  if (evenement === "SubagentStop" && (!AGENTS_QUI_ECRIVENT.includes(agent) || !entree.agent_id)) return;
  // Le relevé de la session sert au seul hook Stop ; un sous-agent ne touche que le sien.
  const cleEntree = evenement === "Stop" ? { session_id: entree.session_id } : entree;
  const tour = require("./tour");
  const k = tour.cle(cleEntree);
  if (!k || (evenement === "SubagentStop" && k === tour.cle({ session_id: entree.session_id }))) return;
  const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
  if (!require("./garde").projetPulse(cwd)) return;
  const racine = tour.racineGit(cwd);
  if (!racine) return;

  // Erreur corrigée pendant une réalisation (relevé des contrôles de sortie-courte.js) : un rappel, une fois par tâche.
  const rappel = evenement === "Stop" ? rappelCorrection(cleEntree, racine) : null;
  const etat = tour.lireTour(cleEntree, racine);
  const instantane = require("./instantane");
  // Fichiers écrits sans Write ni Edit (terminal, générateur) : changés depuis l'instantané du début du tour.
  let parTerminal = [];
  try {
    parTerminal = instantane.ecritsDepuis(cleEntree, racine);
  } catch (e) {
    // sans instantané lisible : le relevé de tour.js seul
  }
  const fichiers = [...new Set([...etat.fichiers, ...parTerminal])];
  const fini = () => {
    tour.marquerLus(cleEntree, racine, etat.lu);
    instantane.fermer(cleEntree, racine);
  };
  if (!fichiers.length) {
    instantane.fermer(cleEntree, racine);
    return rappel && informer(evenement, rappel);
  }
  const rapides = evenement === "Stop" || AGENTS_CONTROLES_RAPIDES.includes(agent);
  const constats = [];
  // Chaque fichier se contrôle avec les règles de sa propre racine Git (dépôt principal ou dossier à part).
  for (const groupe of tour.parRacine(racine, fichiers)) {
    constats.push(...constatsFichiers(groupe.racine, groupe.fichiers));
    // Spec et plan écrits pendant le tour : leurs nouveaux constats « à corriger » (documents.js).
    constats.push(...essayer(() => require("./documents").nouveaux(groupe.racine, groupe.fichiers)));
    if (rapides && pendantUneTache(groupe, racine)) constats.push(...essayer(() => lancerControles(groupe.racine, controlesRapides(groupe.racine), groupe.fichiers)));
  }
  // Le relevé n'est jamais réécrit (des écritures en parallèle s'y ajoutent) : seule la part lue est marquée contrôlée.
  if (!constats.length) {
    fini();
    return rappel && informer(evenement, rappel);
  }

  // stop_hook_active : seulement un indice, quand le compteur a été perdu.
  const relances = Math.max(etat.relances, entree.stop_hook_active === true ? 1 : 0);
  if (relances >= RELANCES_MAX) {
    fini();
    const contexte =
      `Pulse a déjà bloqué ${RELANCES_MAX} fois la fin de ce tour. Ces points restent à corriger :\n${liste(constats)}\n` +
      "Dites simplement à la personne ce qui reste à corriger, sans annoncer que le travail est terminé.";
    return informer(evenement, contexte);
  }
  tour.ecrireRelances(cleEntree, racine, relances + 1);
  const raison =
    `Pulse a contrôlé les fichiers écrits pendant ce tour et trouvé des points à corriger :\n${liste(constats)}\n` +
    "Corrigez ces points, puis relancez le contrôle cité (ou `pulse-aidd verifier` pour une clé). Expliquez ensuite le blocage à la personne en une phrase simple." +
    (rappel ? `\n${rappel}` : "");
  sortie = { decision: "block", reason: raison };
}

/** Lanceur d'un contrôle (`--lancer <commande> <délai ms>`) : au délai, arrête la commande et tout ce qu'elle a lancé. */
function lanceur(commande, delai) {
  const { spawn } = require("child_process");
  const enfant = spawn(commande, { shell: true, stdio: "inherit", detached: process.platform !== "win32", windowsHide: true });
  const minuterie = setTimeout(() => {
    try {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(enfant.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
      else process.kill(-enfant.pid, "SIGKILL");
    } catch (e) {
      // déjà arrêtée
    }
    process.exit(DEPASSE);
  }, delai);
  enfant.on("error", () => process.exit(127));
  enfant.on("exit", (code) => {
    clearTimeout(minuterie);
    process.exit(code === null ? 1 : code === DEPASSE ? 1 : code);
  });
}

// Lu aussi par preuve.js (pulse-aidd preuve) : mêmes commandes, même contrôle qui réécrit sauté, même lanceur.
module.exports = { commandesDe, REECRIT, DEPASSE, AGENTS_QUI_ECRIVENT, typeAgent };

if (require.main === module) {
  if (process.argv[2] === "--lancer") lanceur(process.argv[3], Number(process.argv[4]) || DELAI_S * 1000);
  else {
    let entree = null;
    try {
      try {
        entree = JSON.parse(fs.readFileSync(0, "utf8"));
      } catch (e) {
        return; // entrée illisible : aucun tour à contrôler
      }
      principal(entree);
    } catch (e) {
      pannes.push(panne("fin-de-tour", e).panne);
    }
    try {
      const cwd = entree && entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
      // Au message seul : un texte pour Claude relancerait un tour. reponse() ne demande rien ici (aucun appel d'outil).
      const dite = reponse(entree, pannes, cwd);
      if (dite) sortie = { ...sortie, systemMessage: dite.message };
    } catch (e) {
      // dire la panne a échoué aussi
    }
    if (sortie) fs.writeSync(1, JSON.stringify(sortie));
  }
}
