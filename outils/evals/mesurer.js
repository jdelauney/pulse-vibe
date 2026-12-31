#!/usr/bin/env node
// Mesure ce qu'a consommé chaque essai des évaluations : tokens (entrée, sortie, cache lu, cache écrit), appels d'outils
// (dont les questions à choix posées à la personne) et sous-agents lancés, sous-agents compris, avec la durée et le score de claude plugin eval.
//
//   node outils/evals/mesurer.js <dossier de résultats>…                       un tableau par essai
//   node outils/evals/mesurer.js --comparer <avant>… -- <après>…               médianes par cas, avant, après, écart
//   node outils/evals/mesurer.js --agents <dossier de résultats>…              part de chaque agent dans les jetons d'entrée
//
// Source : la trace de chaque essai (stream-json de claude -p), que lancer.js garde dans <dossier de résultats>/traces/
// sous le nom <cas>-<bras>-<n>.jsonl : sa ligne finale « result » donne l'usage de chaque modèle, sous-agents compris
// (modelUsage), et le nombre de sous-agents lancés. Une transcription de session (sans ligne « result ») se lit aussi :
// chaque message de l'assistant s'écrit sur plusieurs lignes, avec le même usage, et se compte une fois par son
// identifiant ; ses sous-agents sont dans <session>/subagents/agent-*.jsonl.
// Coût : `total_cost_usd` de la ligne « result » (coutUSD, vide pour une transcription), au tarif public : avec un
// forfait, il sert à comparer deux séries, pas à lire une facture. Un essai réussi = état « termine » (direct.js) et
// toutes ses vérifications notées réussies ; `--comparer` donne, par cas, les réussites et le coût total divisé par
// le nombre de réussites (échecs compris dans le coût). Une série jugée (juger.js) a deux colonnes de plus : « juge » (tenus / refusés /
// sans pièce) et « jetonsJuge », hors du total de l'essai. Un refus du juge compte comme un échec dans --comparer seulement si les deux
// séries sont jugées par le même modèle.
"use strict";

const fs = require("fs");
const path = require("path");

const CHAMPS = ["entree", "sortie", "cacheLu", "cacheEcrit", "outils", "questions", "sousAgents"];

function mediane(nombres) {
  const tries = [...nombres].sort((a, b) => a - b);
  const m = Math.floor(tries.length / 2);
  return tries.length % 2 ? tries[m] : (tries[m - 1] + tries[m]) / 2;
}

/** Ajoute à `total` les tokens et les appels d'outils d'une transcription. */
function compter(fichier, total) {
  const messages = new Set();
  const outils = new Set();
  const questions = new Set();
  for (const ligne of fs.readFileSync(fichier, "utf8").split("\n")) {
    if (!ligne.trim()) continue;
    let o;
    try {
      o = JSON.parse(ligne);
    } catch (e) {
      continue;
    }
    const m = o.message;
    if (!m || o.type !== "assistant") continue;
    for (const bloc of Array.isArray(m.content) ? m.content : []) {
      if (bloc.type !== "tool_use") continue;
      outils.add(bloc.id);
      if (bloc.name === "AskUserQuestion") questions.add(bloc.id);
    }
    if (!m.usage || messages.has(m.id)) continue;
    messages.add(m.id);
    total.entree += m.usage.input_tokens || 0;
    total.sortie += m.usage.output_tokens || 0;
    total.cacheLu += m.usage.cache_read_input_tokens || 0;
    total.cacheEcrit += m.usage.cache_creation_input_tokens || 0;
  }
  total.outils += outils.size;
  total.questions += questions.size;
}

/**
 * Les jetons d'entrée (cache compris) de la conversation principale et de chaque type de sous-agent, second niveau compris :
 * { total, attendu, parts: [{ agent, messages, plusGros, entree, part }] }. `attendu` vient de la ligne « result » : un écart avec
 * `total` dit que la trace ne montre pas tout. La sortie n'y figure pas : la trace n'en garde qu'un début par message.
 */
function parAgent(trace) {
  const types = new Map();
  const messages = new Map();
  for (const ligne of fs.readFileSync(trace, "utf8").split("\n")) {
    let o;
    try {
      o = JSON.parse(ligne);
    } catch {
      continue;
    }
    const m = o.message;
    if (o.type !== "assistant" || !m) continue;
    for (const b of Array.isArray(m.content) ? m.content : []) if (b.type === "tool_use" && b.name === "Agent") types.set(b.id, String((b.input || {}).subagent_type || "?").split(":").pop());
    if (!m.usage) continue;
    const entree = (m.usage.input_tokens || 0) + (m.usage.cache_read_input_tokens || 0) + (m.usage.cache_creation_input_tokens || 0);
    messages.set(m.id, { parent: o.parent_tool_use_id, entree });
  }
  const parts = new Map();
  for (const { parent, entree } of messages.values()) {
    const agent = parent ? types.get(parent) || "?" : "conversation";
    const p = parts.get(agent) || { agent, messages: 0, plusGros: 0, entree: 0 };
    parts.set(agent, { agent, messages: p.messages + 1, plusGros: Math.max(p.plusGros, entree), entree: p.entree + entree });
  }
  const total = [...parts.values()].reduce((n, p) => n + p.entree, 0);
  const resultat = ligneResultat(trace);
  const attendu = resultat && resultat.modelUsage ? Object.values(resultat.modelUsage).reduce((n, u) => n + (u.inputTokens || 0) + (u.cacheReadInputTokens || 0) + (u.cacheCreationInputTokens || 0), 0) : null;
  return { total, attendu, parts: [...parts.values()].sort((a, b) => b.entree - a.entree).map((p) => ({ ...p, part: total ? p.entree / total : 0 })) };
}

function tableauAgents(dossier) {
  const traces = path.join(dossier, "traces");
  return fs.readdirSync(traces).filter((f) => f.endsWith(".jsonl")).sort().map((f) => {
    const { total, attendu, parts } = parAgent(path.join(traces, f));
    const manque = attendu ? ((attendu - total) / attendu) * 100 : 0;
    return [
      `${f} : ${total} jetons d'entrée${Math.abs(manque) >= 1 ? ` · la trace en montre ${(100 - manque).toFixed(0)} % (${attendu} facturés)` : ""}`,
      "",
      "| agent | part | jetons d'entrée | messages | plus gros message |",
      "|---|---|---|---|---|",
      ...parts.map((p) => `| ${p.agent} | ${(p.part * 100).toFixed(1)} % | ${p.entree} | ${p.messages} | ${p.plusGros} |`),
    ].join("\n");
  }).join("\n\n");
}

/** La ligne finale « result » d'une trace stream-json, ou null. */
function ligneResultat(fichier) {
  for (const ligne of fs.readFileSync(fichier, "utf8").split("\n").reverse()) {
    if (!ligne.includes('"type":"result"')) continue;
    try {
      return JSON.parse(ligne);
    } catch (e) {
      return null;
    }
  }
  return null;
}

/** Ce qu'a consommé un essai : sa trace, ou sa transcription et celles de ses sous-agents. */
function lireEssai(transcription) {
  const codex = require("./codex");
  const texte = fs.readFileSync(transcription, "utf8");
  if (codex.estTrace(texte)) {
    let trace;
    try {
      trace = codex.analyser(texte);
    } catch {
      // Une interruption peut laisser la dernière ligne incomplète.
      return Object.fromEntries([...CHAMPS, "coutUSD"].map((cle) => [cle, null]));
    }
    const { appels, usage, outils } = trace;
    const inconnu = { entree: null, sortie: null, cacheLu: null, cacheEcrit: null };
    return { ...(usage || inconnu), outils, questions: null, sousAgents: appels.filter((a) => a.outil === "Agent").length, coutUSD: null };
  }
  const total = Object.fromEntries(CHAMPS.map((c) => [c, 0]));
  const resultat = ligneResultat(transcription);
  if (resultat && resultat.modelUsage) {
    for (const u of Object.values(resultat.modelUsage)) {
      total.entree += u.inputTokens || 0;
      total.sortie += u.outputTokens || 0;
      total.cacheLu += u.cacheReadInputTokens || 0;
      total.cacheEcrit += u.cacheCreationInputTokens || 0;
    }
    // La trace contient aussi les messages des sous-agents : seuls ses appels d'outils s'y comptent.
    const lignes = { entree: 0, sortie: 0, cacheLu: 0, cacheEcrit: 0, outils: 0, questions: 0 };
    compter(transcription, lignes);
    total.outils = lignes.outils;
    total.questions = lignes.questions;
    total.sousAgents = (resultat.subagent_stats && resultat.subagent_stats.spawned) || 0;
    total.coutUSD = typeof resultat.total_cost_usd === "number" ? resultat.total_cost_usd : null;
    return total;
  }
  compter(transcription, total);
  const sous = path.join(transcription.replace(/\.jsonl$/, ""), "subagents");
  const agents = fs.existsSync(sous) ? fs.readdirSync(sous).filter((n) => /^agent-.*\.jsonl$/.test(n)) : [];
  for (const a of agents) compter(path.join(sous, a), total);
  total.sousAgents = agents.length;
  total.coutUSD = null;
  return total;
}

/** Les essais d'un dossier de résultats (aggregate-result.json et traces/ gardées par lancer.js). */
function lireResultats(dossier) {
  const agregat = JSON.parse(fs.readFileSync(path.join(dossier, "aggregate-result.json"), "utf8"));
  const essais = [];
  for (const c of agregat.cases || []) {
    for (const [i, r] of ((c.arms && c.arms.with) || []).entries()) {
      const trace = path.join(dossier, "traces", nomTrace(c.name, "with", i));
      const conso = fs.existsSync(trace) ? lireEssai(trace) : Object.fromEntries([...CHAMPS, "coutUSD"].map((k) => [k, null]));
      if (r.prechargements && conso.outils != null) conso.outils += r.prechargements;
      essais.push({ cas: c.name, score: r.score, etat: r.etat || "termine", duree: r.durationSeconds, ...conso, ...((r.graders || []).some((g) => g.type === "llm") ? { aJuger: true } : {}), ...(r.juge ? { juge: r.juge } : {}) });
    }
  }
  return essais;
}

/** Nom sous lequel lancer.js garde la trace d'un essai : <cas>-<bras>-<n>.jsonl. */
const nomTrace = (cas, bras, i) => `${cas}-${bras}-${i + 1}.jsonl`;

const NUMERIQUES = ["score", "duree", ...CHAMPS, "coutUSD"];
const COLONNES = ["score", "etat", "duree", ...CHAMPS, "coutUSD"];

/** Un essai réussi : terminé, et toutes ses vérifications notées réussies ; `avecJuge` : aucun refus du juge non plus. */
const reussi = (e, avecJuge = false) => {
  const juge = avecJuge && e.juge;
  return e.etat === "termine" && (e.score === 1 || Boolean(juge && e.score === null && juge.tenus)) && !(juge && juge.refuses);
};

/** Le modèle qui a jugé tous les essais à juger de ces listes, ou null (série non jugée, ou jugée par plusieurs modèles). */
function jugeCommun(...listes) {
  const modeles = new Set(listes.flat().filter((e) => e.aJuger && e.etat === "termine").map((e) => (e.juge ? e.juge.modele : null)));
  return modeles.size === 1 ? [...modeles][0] : null;
}

/** Réussites et coût par réussite d'une liste d'essais (coût total, échecs compris, divisé par les réussites). */
function coutParReussite(essais, avecJuge = false) {
  const n = essais.filter((e) => reussi(e, avecJuge)).length;
  const couts = essais.map((e) => e.coutUSD).filter((c) => typeof c === "number");
  const total = couts.reduce((a, b) => a + b, 0);
  return { reussites: n, essais: essais.length, coutTotal: couts.length ? Number(total.toFixed(4)) : null, parReussite: couts.length && n ? Number((total / n).toFixed(4)) : null };
}

function tableau(essais) {
  const juges = essais.some((e) => e.juge);
  const juge = (e) => (!juges ? "" : e.juge ? ` ${e.juge.tenus}/${e.juge.refuses}/${e.juge.manquants} | ${e.juge.jetons} |` : " — | — |");
  const lignes = [`| cas | ${COLONNES.join(" | ")} |${juges ? " juge | jetonsJuge |" : ""}`, `|---|${COLONNES.map(() => "---").join("|")}|${juges ? "---|---|" : ""}`];
  for (const e of essais) lignes.push(`| ${e.cas} | ${COLONNES.map((k) => (e[k] === null ? "—" : e[k])).join(" | ")} |${juge(e)}`);
  return lignes.join("\n");
}

function comparer(avant, apres) {
  const lignes = ["| cas | mesure | avant (médiane) | après (médiane) | écart |", "|---|---|---|---|---|"];
  const avecJuge = Boolean(jugeCommun(avant, apres));
  if (!avecJuge && [...avant, ...apres].some((e) => e.juge)) lignes.unshift("Juge non compté : les deux séries ne sont pas jugées par le même modèle.", "");
  for (const cas of [...new Set([...avant, ...apres].map((e) => e.cas))]) {
    for (const k of NUMERIQUES) {
      const valeurs = (liste) => liste.filter((e) => e.cas === cas && e[k] !== null).map((e) => e[k]);
      const a = valeurs(avant);
      const b = valeurs(apres);
      if (!a.length || !b.length) continue;
      const ma = mediane(a);
      const mb = mediane(b);
      const ecart = ma ? `${(((mb - ma) / ma) * 100).toFixed(1)} %` : "—";
      lignes.push(`| ${cas} | ${k} | ${ma} | ${mb} | ${ecart} |`);
    }
    const ca = coutParReussite(avant.filter((e) => e.cas === cas), avecJuge);
    const cb = coutParReussite(apres.filter((e) => e.cas === cas), avecJuge);
    lignes.push(`| ${cas} | réussites | ${ca.reussites}/${ca.essais} | ${cb.reussites}/${cb.essais} | — |`);
    if (ca.parReussite !== null || cb.parReussite !== null) {
      const ecart = ca.parReussite && cb.parReussite !== null ? `${(((cb.parReussite - ca.parReussite) / ca.parReussite) * 100).toFixed(1)} %` : "—";
      lignes.push(`| ${cas} | coût par réussite (USD) | ${ca.parReussite === null ? "—" : ca.parReussite} | ${cb.parReussite === null ? "—" : cb.parReussite} | ${ecart} |`);
    }
  }
  return lignes.join("\n");
}

function principal(args) {
  if (args[0] === "--comparer") {
    const sep = args.indexOf("--");
    if (sep < 0) {
      console.error("Usage : mesurer.js --comparer <avant>… -- <après>…");
      return 1;
    }
    const lire = (dossiers) => dossiers.flatMap(lireResultats);
    console.log(comparer(lire(args.slice(1, sep)), lire(args.slice(sep + 1))));
    return 0;
  }
  if (args[0] === "--agents" && args.length > 1) {
    console.log(args.slice(1).map(tableauAgents).join("\n\n"));
    return 0;
  }
  if (!args.length) {
    console.error("Usage : mesurer.js <dossier de résultats>… | --agents <dossier>… | --comparer <avant>… -- <après>…");
    return 1;
  }
  console.log(tableau(args.flatMap(lireResultats)));
  return 0;
}

if (require.main === module) process.exitCode = principal(process.argv.slice(2));

module.exports = { nomTrace, mediane, reussi, jugeCommun, coutParReussite, parAgent, lireEssai, lireResultats, comparer, tableau };
