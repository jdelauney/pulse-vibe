#!/usr/bin/env node
// Pulse – garde-fou des specs validées (hook PreToolUse, appelé par garde.js).
//
// Une spec validée porte « **Statut** : verrouillée le AAAA-MM-JJ » (skills/spec/assets/spec.md) : elle fixe ce qui a
// été convenu pour l'US et se lit sans se réécrire. Avant une écriture par Write, Edit ou MultiEdit d'un fichier
// aidd_docs/tasks/<groupe>/SPEC-US-XXX-<nom>.md dont le contenu sur le disque est verrouillé, le garde-fou demande
// l'accord de la personne (« ask ») : elle accepte un changement qu'elle a demandé, refuse sinon.
// Passe sans question : une écriture qui change seulement la ligne Statut pour « remplacée par US-YYY le … »
// (un nouveau besoin passe par une nouvelle US, qui remplace l'ancienne), une spec en brouillon, un fichier absent.
// Les écritures par une commande du shell ne sont pas lues : leur effet est inconnu avant qu'elles tournent.
// Verrouillage (niveau : exiger) : une écriture qui fait passer une spec à « verrouillée » alors que le contrôle de
// verifier-spec.js y trouve encore un constat « à corriger » (critère sans scénario, scénario sans niveau, section
// manquante, champ du modèle, TBD:) demande aussi l'accord : la spec reste en brouillon tant qu'un de ces points reste
// (décision de l'auteur, 2026-12-21). Le contrôle est celui de `pulse-aidd verifier-spec`, sur le texte après l'écriture.
//
// Module : evaluer(entree) → { decision: "ask", raison } ou null ; apres(entree, texte) ; seulStatutRemplace(avant, apres).
// Désactivation ponctuelle : PULSE_GARDE_SPEC_OFF=1. En panne, l'outil passe et la personne est prévenue (panne.js).
"use strict";

const fs = require("fs");
const path = require("path");
const { controler } = require("./verifier-spec");

const OUTILS = new Set(["Write", "Edit", "MultiEdit"]);
const SPEC = /(^|\/)aidd_docs\/tasks\/[^/]+\/SPEC-US-\d+[^/]*\.md$/i;
const STATUT = /^\*\*Statut\*\*\s*:.*$/gm;
const VERROUILLEE = /^\*\*Statut\*\*\s*:\s*verrouill/im;
const REMPLACEE = /^\*\*Statut\*\*\s*:\s*remplac/im;

const normaliser = (t) => String(t).replace(/\r\n/g, "\n");
const sansStatut = (t) => normaliser(t).replace(STATUT, "");

/** Une modification (old_string → new_string) appliquée au texte ; null quand old_string est introuvable. */
function remplacer(texte, e) {
  const avant = normaliser(e.old_string || "");
  const apres = normaliser(e.new_string || "");
  if (!avant || !texte.includes(avant)) return null;
  return e.replace_all ? texte.split(avant).join(apres) : texte.replace(avant, () => apres);
}

/** Le contenu du fichier après l'écriture demandée, ou null quand l'outil échouera de lui-même. */
function apres(entree, texte) {
  const ti = entree.tool_input || {};
  const t = normaliser(texte);
  if (entree.tool_name === "Write") return typeof ti.content === "string" ? normaliser(ti.content) : null;
  if (entree.tool_name === "Edit") return remplacer(t, ti);
  if (entree.tool_name === "MultiEdit") {
    let courant = t;
    for (const e of Array.isArray(ti.edits) ? ti.edits : []) {
      courant = remplacer(courant, e);
      if (courant === null) return null;
    }
    return courant;
  }
  return null;
}

/** Vrai quand seule la ligne Statut change, et qu'elle passe à « remplacée par … ». */
const seulStatutRemplace = (avant, apres) => sansStatut(avant) === sansStatut(apres) && REMPLACEE.test(apres);

function message(nom) {
  return (
    `🔒 Pulse : « ${nom} » est une spec validée. La modifier change ce qui a été convenu pour cette US.\n` +
    "Acceptez si vous avez demandé ce changement. Sinon, refusez : un nouveau besoin passe par une nouvelle US (/pulse:spec), qui complète ou remplace celle-ci."
  );
}

/** Le texte de l'US rangée à côté de la spec (même numéro), ou null. */
function texteUs(fichierSpec) {
  const n = (/SPEC-US-(\d+)/i.exec(path.basename(fichierSpec)) || [])[1];
  if (!n) return null;
  const dossier = path.dirname(fichierSpec);
  const nom = fs.readdirSync(dossier).find((f) => Number((/^US-(\d+)-.+\.md$/i.exec(f) || [])[1]) === Number(n));
  return nom ? fs.readFileSync(path.join(dossier, nom), "utf8") : null;
}

function messageVerrou(nom, constats) {
  const liste = constats.slice(0, 3).map((c) => `- ${c.message}`).join("\n");
  return (
    `🔒 Pulse : « ${nom} » garde ${constats.length} point(s) à corriger ; une spec reste en brouillon tant qu'il en reste :\n${liste}\n` +
    "Refusez, puis corrigez ces points (/pulse:spec reprend la spec) ; acceptez seulement si vous voulez la valider malgré eux."
  );
}

/** Le passage au verrou d'une spec qui garde des constats « à corriger » : { decision: "ask", raison }, ou null. */
function verrouPremature(absolu, ancien, nouveau) {
  if (!VERROUILLEE.test(nouveau) || (ancien !== null && VERROUILLEE.test(ancien))) return null;
  const n = (/SPEC-(US-\d+)/i.exec(path.basename(absolu)) || [])[1] || "US";
  const restes = controler(nouveau, texteUs(absolu), n).constats.filter((c) => c.gravite === "à corriger");
  return restes.length ? { decision: "ask", raison: messageVerrou(path.basename(absolu), restes) } : null;
}

/** Décision pour une entrée de hook : { decision: "ask", raison }, ou null pour laisser passer. */
function evaluer(entree) {
  if (process.env.PULSE_GARDE_SPEC_OFF === "1") return null;
  try {
    if (!entree || !OUTILS.has(entree.tool_name) || !entree.tool_input) return null;
    const fichier = entree.tool_input.file_path;
    if (typeof fichier !== "string" || !fichier) return null;
    const cwd = entree.cwd && fs.existsSync(entree.cwd) ? entree.cwd : process.cwd();
    const absolu = path.resolve(cwd, fichier);
    if (!SPEC.test(absolu.split(path.sep).join("/"))) return null;
    let texte;
    try {
      texte = fs.readFileSync(absolu, "utf8").replace(/^﻿/, "");
    } catch (e) {
      // nouvelle spec : rien à protéger, sauf un verrou posé d'emblée sur des points à corriger
      return entree.tool_name === "Write" && typeof entree.tool_input.content === "string" ? verrouPremature(absolu, null, normaliser(entree.tool_input.content)) : null;
    }
    if (!VERROUILLEE.test(texte)) {
      const nouveau = apres(entree, texte);
      return nouveau === null ? null : verrouPremature(absolu, normaliser(texte), nouveau);
    }
    const nouveau = apres(entree, texte);
    if (nouveau === null || nouveau === normaliser(texte) || seulStatutRemplace(texte, nouveau)) return null;
    return { decision: "ask", raison: message(path.basename(absolu)) };
  } catch (e) {
    return require("./panne").panne("garde-spec", e);
  }
}

module.exports = { evaluer, apres, seulStatutRemplace, verrouPremature };
