// Une cible = un outil d'IA à équiper. Chaque outil a sa classe (codex.js, cursor.js, opencode.js, copilot.js).
"use strict";

const fs = require("fs");
const path = require("path");
const { maison } = require("../chemins");

/** Vrai si une commande est trouvée dans le PATH (avec ses extensions sous Windows). */
function surPath(nom) {
  const extensions = process.platform === "win32" ? ["", ".exe", ".cmd", ".bat", ".ps1"] : [""];
  for (const dossier of (process.env.PATH || "").split(path.delimiter)) {
    if (!dossier) continue;
    for (const ext of extensions) {
      try {
        if (fs.statSync(path.join(dossier, nom + ext)).isFile()) return true;
      } catch {
        // absente de ce dossier
      }
    }
  }
  return false;
}

class Cible {
  /** Identifiant (option --outil). */
  get id() {
    throw new Error("id à définir");
  }

  /** Nom affiché à la personne. */
  get libelle() {
    throw new Error("libelle à définir");
  }

  /** Comment la personne lance une commande Pulse dans cet outil. */
  appel(commande) {
    return `/pulse-${commande}`;
  }

  /** Commandes et dossiers qui signalent l'outil sur cette machine. */
  get indices() {
    return { commandes: [], dossiers: [] };
  }

  detecter() {
    const { commandes, dossiers } = this.indices;
    return commandes.some(surPath) || dossiers.some((d) => fs.existsSync(path.join(maison(), d)));
  }

  /** Un dossier de configuration de l'outil : la variable d'environnement qui le déplace, sinon sous le dossier personnel. */
  dossier(variable, ...parDefaut) {
    if (!process.env.PULSEIA_MAISON && variable && process.env[variable]) return process.env[variable];
    return path.join(maison(), ...parDefaut);
  }

  /** Fichiers d'un sous-agent : [{ chemin, contenu }]. */
  fichiersAgent(_agent) {
    return [];
  }

  /** Fichiers des hooks des garde-fous : [{ chemin, contenu }] ou [{ chemin, fusion }] (fichier partagé, fusions.js). */
  fichiersHooks() {
    return [];
  }

  /**
   * Ce que Pulse couvre dans l'outil, pour pulseia etat et le wiki (outils/wiki/synchroniser.js) : { avant, fin, debut,
   * sousAgents, pages }, une phrase chacun (avant un appel d'outil, fin de tour, début de session, sous-agents, pages
   * ouvertes dans le navigateur : visite de l'application, choix d'interface).
   */
  get couverture() {
    return null;
  }

  /** Date du dernier essai de Pulse dans l'outil lui-même (AAAA-MM-JJ), ou null : couverture lue dans sa documentation. */
  get essaye() {
    return null;
  }

  /** Fichiers propres à l'outil pour une commande, en plus du skill commun : [{ chemin, contenu }]. */
  fichiersCommande(_commande) {
    return [];
  }
}

/** Le nom Claude Code de l'outil shell : PowerShell sous Windows (shell des outils d'IA), Bash ailleurs. */
/** Les pages de Pulse (visite de /pulse-overview, choix de /pulse-ui) : même ouverture dans chaque outil. */
const PAGES = "la visite de l'application et le choix d'interface s'ouvrent dans votre navigateur ; sinon le chemin du fichier s'affiche, à ouvrir d'un double-clic";

const shellClaude = () => (process.platform === "win32" ? "PowerShell" : "Bash");

/** Réponse vide d'un hook : l'appel passe. */
const PASSE = Object.freeze({ sortie: "", code: 0 });

/** Un objet d'arguments d'outil : tel quel, ou lu dans une chaîne JSON. */
function args(valeur) {
  if (valeur && typeof valeur === "object") return valeur;
  if (typeof valeur === "string") {
    try {
      const o = JSON.parse(valeur);
      return o && typeof o === "object" ? o : {};
    } catch {
      return {};
    }
  }
  return {};
}

module.exports = { Cible, surPath, shellClaude, PASSE, PAGES, args };
