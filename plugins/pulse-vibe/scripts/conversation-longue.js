#!/usr/bin/env node
// Pulse – signale une conversation devenue longue, au moment où repartir à neuf ne perd rien (niveau : informer).
//
// Chaque appel au modèle relit toute la conversation : sur de vrais projets, elle dépassait en moyenne 270 000 jetons.
// Appelé par sortie-courte.js (hook PostToolUse) après une commande qui marque la fin d'une tâche ou d'une US
// (`pulse-aidd realisation etape <Tn> commit`, `pulse-aidd bilan <US-XXX>`) : à partir de SEUIL jetons, Claude reçoit une ligne
// « conversation-longue », que /pulse:spirc traduit en proposition de conversation neuve (/clear). La taille est celle du
// dernier appel, lue à la fin de la transcription. Rien en mode autonome entre deux tâches : personne n'est là pour taper /clear.
// Module : jetons(chemin) → nombre | null ; avis(entree, autonome) → texte | null.
"use strict";

const { finDeFichier } = require("./relais");

const SEUIL = 150000;
const FIN_OCTETS = 1024 * 1024;
const FIN_DE_TACHE = /(?:^|&&|;)\s*pulse-aidd\s+realisation\s+etape\s+T\d+\s+commit\b/m;
const FIN_D_US = /(?:^|&&|;)\s*pulse-aidd\s+bilan\s+US-\d+/m;

/** Les jetons relus par le dernier appel de la conversation principale, ou null si la transcription n'en dit rien. */
function jetons(chemin) {
  for (const ligne of finDeFichier(chemin, FIN_OCTETS).split("\n").reverse()) {
    if (!ligne.includes('"usage"')) continue;
    try {
      const o = JSON.parse(ligne);
      const u = o.type === "assistant" && !o.isSidechain && o.message && o.message.usage;
      if (u) return (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
    } catch {
      // Ligne incomplète : la précédente suffit.
    }
  }
  return null;
}

/** La ligne à donner à Claude après cette commande, ou null. */
function avis(entree, autonome = false) {
  const commande = String((entree.tool_input && entree.tool_input.command) || "");
  if (!FIN_D_US.test(commande) && (autonome || !FIN_DE_TACHE.test(commande))) return null;
  if (!entree.transcript_path) return null;
  const n = jetons(entree.transcript_path);
  return n >= SEUIL ? `conversation-longue: ${Math.round(n / 1000)} 000 jetons relus à chaque réponse. À la prochaine question à la personne, recommander une conversation neuve (/clear, puis la commande à reprendre).` : null;
}

module.exports = { SEUIL, jetons, avis };
