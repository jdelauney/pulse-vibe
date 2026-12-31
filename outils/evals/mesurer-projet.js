#!/usr/bin/env node
// Mesure où partent les tokens d'un vrai projet réalisé avec Pulse, d'après les transcriptions que Claude Code garde
// sur le poste (~/.claude/projects/<projet>/) : conversation principale (le parent), commandes, sous-agents, outils.
//
//   node outils/evals/mesurer-projet.js <dossier du projet | dossier des transcriptions> [--json]
//
// Le dossier d'un projet se traduit comme Claude Code le fait (chaque caractère hors lettres et chiffres devient « - »),
// sous $CLAUDE_CONFIG_DIR/projects, sinon ~/.claude/projects. Rien n'est envoyé ailleurs : la sortie reste sur le poste ;
// elle ne cite aucun contenu, seulement des comptes, des noms d'outils et la nature des fichiers lus.
//
// Ce que la sortie donne, en tableaux Markdown :
// - par session : messages du parent, contexte médian et maximal, entrée cumulée, sortie, compactions, sous-agents ;
// - le parent : modèles, contexte au premier message de chaque session (le plancher : prompt système, outils, CLAUDE.md) ;
// - par commande /pulse:* : les messages du parent qui la suivent, jusqu'à la commande suivante ;
// - le modèle de la conversation principale selon ce qui a ouvert le tour (commande, phrase, notification d'un sous-agent, résumé) :
//   le « model: » d'une commande ne vaut que pour son premier tour ;
// - par type de sous-agent : part de l'entrée totale, lancements, messages, contexte au premier message, taille du prompt de délégation, sortie ;
// - les résultats d'outils lus par le parent (en caractères), la nature des fichiers qu'il lit, les résultats de plus
//   de 15 000 caractères ;
// - les écritures de fichiers faites par le shell (heredoc, sed -i, script Python ou Node, Set-Content), que le relevé
//   des écritures de fin de tour (Write, Edit, MultiEdit) ne voit pas ;
// - les outils réellement appelés par chaque type de sous-agent.
//
// Chaque message de l'assistant s'écrit sur plusieurs lignes avec le même usage : il se compte une fois, par son
// identifiant (comme mesurer.js). L'entrée d'un message = hors cache + cache lu + cache écrit : c'est la taille du
// contexte relu à cet appel ; l'entrée cumulée additionne ces tailles.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");

const GRAND_RESULTAT = 15000;
const SOUS_COMMANDES_DETAILLEES = ["contexte", "etape", "reference", "qualite", "pile", "agent", "realisation", "preuve", "tests"];
const PROGRAMMES_DETAILLES = ["git", "npm", "npx", "cargo", "node", "pnpm"];
// Une écriture par le shell qui cite un de ces dossiers touche le code de l'application (le reste : fichiers temporaires, documents).
// Motifs partagés avec le rappel de sortie-courte.js (une seule liste).
const { ecritParShell, DOSSIERS_DE_CODE } = require("../../plugins/pulse-vibe/scripts/ecriture-shell");

function lireJsonl(fichier) {
  const objets = [];
  for (const ligne of fs.readFileSync(fichier, "utf8").split("\n")) {
    if (!ligne.trim()) continue;
    try {
      objets.push(JSON.parse(ligne));
    } catch (e) {
      // ligne tronquée (session interrompue) : ignorée
    }
  }
  return objets;
}

/** Valeur au rang p (0 à 1) d'une liste de nombres ; 0 pour une liste vide. */
function quantile(nombres, p) {
  if (!nombres.length) return 0;
  const tries = [...nombres].sort((a, b) => a - b);
  return tries[Math.min(tries.length - 1, Math.floor(p * tries.length))];
}

function texte(contenu) {
  if (typeof contenu === "string") return contenu;
  if (!Array.isArray(contenu)) return "";
  return contenu.map((x) => (typeof x === "string" ? x : x.text || (x.content ? texte(x.content) : ""))).join("\n");
}

/** Catégorie d'un appel d'outil : son nom, ou pour le shell la sous-commande pulse-aidd ou le programme lancé. */
function categorieOutil(nom, entree) {
  if (nom !== "Bash" && nom !== "PowerShell") return nom;
  const commande = String((entree && entree.command) || "").trim().replace(/^cd\s+[^;&]+(?:&&|;)\s*/, "");
  const pulse = commande.match(/pulse-aidd\s+([\w-]+)(?:\s+([\w-]+))?/);
  if (pulse) return `pulse-aidd ${pulse[1]}${SOUS_COMMANDES_DETAILLEES.includes(pulse[1]) && pulse[2] ? ` ${pulse[2]}` : ""}`;
  const m = commande.match(/^(\S+)(?:\s+(\S+))?/);
  if (!m) return nom;
  return `${nom}: ${m[1]}${PROGRAMMES_DETAILLES.includes(m[1]) && m[2] ? ` ${m[2]}` : ""}`;
}

/** Vrai quand une commande shell écrit un fichier du projet sans passer par Write ou Edit. */

/** Nature d'un fichier lu par le parent, sans son chemin. */
function natureLecture(chemin) {
  const p = String(chemin || "").replace(/\\/g, "/");
  if (/\/tool-results\//.test(p)) return "sortie d'outil enregistrée";
  if (/aidd_docs\/tasks\/.*\/revues\//.test(p)) return "rapport de relecture";
  if (/aidd_docs\/tasks\//.test(p)) return "spec, plan ou fiche";
  if (/aidd_docs\/memory\//.test(p)) return "mémoire";
  if (/\.(png|jpe?g|webp|gif)$/i.test(p)) return "image";
  if (/(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[jt]sx?$/.test(p)) return "test";
  if (/(^|\/)docs\//.test(p)) return "docs/";
  if (/(^|\/)(src|src-tauri|app|lib|components)\//.test(p)) return "code";
  if (/(^|\/)(tmp|temp)\/|\/Temp\//i.test(p)) return "fichier temporaire";
  return "autre";
}

/** Messages de l'assistant d'une transcription, un par identifiant (le dernier usage vu), dans l'ordre. */
function messages(objets) {
  const parId = new Map();
  for (const o of objets) {
    if (o.type !== "assistant" || !o.message || !o.message.usage || o.message.model === "<synthetic>") continue;
    const u = o.message.usage;
    const id = o.message.id || o.uuid;
    const m = {
      id,
      modele: o.message.model || "?",
      horsCache: u.input_tokens || 0,
      cacheLu: u.cache_read_input_tokens || 0,
      cacheEcrit: u.cache_creation_input_tokens || 0,
      sortie: u.output_tokens || 0,
    };
    m.contexte = m.horsCache + m.cacheLu + m.cacheEcrit;
    parId.set(id, m);
  }
  return [...parId.values()];
}

/** Appels d'outils d'une transcription, par identifiant. */
function appels(objets) {
  const parId = new Map();
  for (const o of objets) {
    if (o.type !== "assistant" || !o.message || !Array.isArray(o.message.content)) continue;
    for (const c of o.message.content) if (c.type === "tool_use") parId.set(c.id, c);
  }
  return parId;
}

const ajouter = (carte, cle, champs) => {
  const v = carte.get(cle) || {};
  for (const [k, n] of Object.entries(champs)) v[k] = (v[k] || 0) + n;
  carte.set(cle, v);
};

function compterShell(appelsOutils, total) {
  for (const a of appelsOutils.values()) {
    if (a.name !== "Bash" && a.name !== "PowerShell") continue;
    total.appels++;
    const commande = a.input && a.input.command;
    if (!ecritParShell(commande)) continue;
    total.ecritures++;
    if (DOSSIERS_DE_CODE.test(String(commande))) total.ecrituresCode++;
  }
  for (const a of appelsOutils.values()) if (["Write", "Edit", "MultiEdit"].includes(a.name)) total.outilsEcriture++;
}

/** Ce qui ouvre un tour, d'après un message d'utilisateur, ou null quand il n'en ouvre pas (résultat d'outil, texte ajouté par Claude Code). */
function ouverture(o) {
  if (o.type !== "user" || !o.message) return null;
  if (o.isCompactSummary) return "résumé";
  const t = texte(Array.isArray(o.message.content) ? o.message.content.filter((c) => c.type === "text") : o.message.content);
  if (!t.trim()) return null;
  if (/<command-name>/.test(t)) return "commande";
  if (/<task-notification>/.test(t)) return "notification";
  return o.isMeta ? null : "phrase";
}

function lireSession(fichier, rapport) {
  const objets = lireJsonl(fichier);
  const msgs = messages(objets);
  const outils = appels(objets);
  const bornes = objets.filter((o) => o.type === "system" && o.subtype === "compact_boundary").length;
  const compactions = bornes || objets.filter((o) => o.isCompactSummary).length;

  // Commande en cours : la dernière /commande tapée ; chaque message du parent lui revient une fois.
  let courante = "(avant toute commande)";
  let ouvert = "phrase";
  const vus = new Set();
  const commandeDe = new Map();
  for (const o of objets) {
    ouvert = ouverture(o) || ouvert;
    if (o.type === "assistant" && o.message && o.message.usage && o.message.model !== "<synthetic>" && !vus.has(o.message.id)) {
      vus.add(o.message.id);
      ajouter(rapport.ouvertures, `${ouvert}\0${o.message.model}`, { messages: 1 });
    }
    if (o.type === "user") {
      const m = texte(o.message && o.message.content).match(/<command-name>\/?([\w:-]+)<\/command-name>/);
      if (m) courante = m[1];
    }
    if (o.type === "assistant" && o.message && o.message.id && !commandeDe.has(o.message.id)) commandeDe.set(o.message.id, courante);
  }
  for (const m of msgs) ajouter(rapport.commandes, commandeDe.get(m.id) || courante, { messages: 1, contexte: m.contexte, cacheEcrit: m.cacheEcrit, sortie: m.sortie });

  for (const o of objets) {
    if (o.type !== "user" || !o.message || !Array.isArray(o.message.content)) continue;
    for (const c of o.message.content) {
      if (c.type !== "tool_result") continue;
      const a = outils.get(c.tool_use_id);
      const n = texte(c.content).length;
      ajouter(rapport.outilsParent, a ? categorieOutil(a.name, a.input) : "?", { n: 1, caracteres: n });
      if (a && a.name === "Read") ajouter(rapport.lectures, natureLecture(a.input && a.input.file_path), { n: 1, caracteres: n });
      if (n > GRAND_RESULTAT) rapport.grandsResultats.push({ outil: a ? categorieOutil(a.name, a.input) : "?", nature: a && a.name === "Read" ? natureLecture(a.input.file_path) : "", caracteres: n });
    }
  }
  compterShell(outils, rapport.ecrituresParent);

  rapport.parent.push(...msgs);
  if (msgs.length) rapport.planchers.push(msgs[0].contexte);
  const contextes = msgs.map((m) => m.contexte);
  const session = {
    session: path.basename(fichier, ".jsonl").slice(0, 8),
    debut: (objets.find((o) => o.timestamp) || {}).timestamp?.slice(0, 10) || "",
    messages: msgs.length,
    contexteMedian: quantile(contextes, 0.5),
    contexteMax: quantile(contextes, 1),
    entreeCumulee: contextes.reduce((a, b) => a + b, 0),
    sortie: msgs.reduce((a, m) => a + m.sortie, 0),
    compactions,
    sousAgents: 0,
  };
  const dossierAgents = path.join(path.dirname(fichier), path.basename(fichier, ".jsonl"), "subagents");
  if (fs.existsSync(dossierAgents)) {
    for (const f of fs.readdirSync(dossierAgents).filter((x) => x.endsWith(".jsonl"))) {
      session.sousAgents++;
      lireAgent(path.join(dossierAgents, f), rapport);
    }
  }
  rapport.sessions.push(session);
}

function lireAgent(fichier, rapport) {
  let type = "?";
  try {
    type = JSON.parse(fs.readFileSync(fichier.replace(/\.jsonl$/, ".meta.json"), "utf8")).agentType || "?";
  } catch (e) {
    // sous-agent sans fiche : type inconnu
  }
  const objets = lireJsonl(fichier);
  const msgs = messages(objets);
  const outils = appels(objets);
  const premierUtilisateur = objets.find((o) => o.type === "user" && o.message && !o.isMeta);
  const a = rapport.agents.get(type) || { lancements: 0, messages: 0, contexte: 0, cacheEcrit: 0, sortie: 0, premiers: [], prompts: [], modeles: new Set(), outils: new Map(), shell: { appels: 0, ecritures: 0, ecrituresCode: 0, outilsEcriture: 0 } };
  a.lancements++;
  a.messages += msgs.length;
  for (const m of msgs) {
    a.contexte += m.contexte;
    a.cacheEcrit += m.cacheEcrit;
    a.sortie += m.sortie;
    a.modeles.add(m.modele.replace(/^claude-/, ""));
  }
  if (msgs.length) a.premiers.push(msgs[0].contexte);
  if (premierUtilisateur) a.prompts.push(texte(premierUtilisateur.message.content).length);
  for (const o of outils.values()) a.outils.set(o.name, (a.outils.get(o.name) || 0) + 1);
  compterShell(outils, a.shell);
  rapport.agents.set(type, a);
}

/** Dossier des transcriptions d'un projet : le dossier donné s'il contient des .jsonl, sinon sa traduction sous projects/. */
function dossierTranscriptions(cible, configuration = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude")) {
  const absolu = path.resolve(cible);
  if (fs.existsSync(absolu) && fs.readdirSync(absolu).some((f) => f.endsWith(".jsonl"))) return absolu;
  const projets = path.join(configuration, "projects");
  const nom = absolu.replace(/[^a-zA-Z0-9]/g, "-").toLowerCase();
  const trouve = fs.existsSync(projets) && fs.readdirSync(projets).find((d) => d.toLowerCase() === nom);
  if (!trouve) throw new Error(`Aucune transcription pour ${absolu} (cherché : ${path.join(projets, nom)}).`);
  return path.join(projets, trouve);
}

/** Lit toutes les sessions d'un dossier de transcriptions et rend les comptes. */
function analyser(dossier) {
  const rapport = {
    sessions: [], parent: [], planchers: [], ouvertures: new Map(), commandes: new Map(), agents: new Map(), outilsParent: new Map(),
    lectures: new Map(), grandsResultats: [], ecrituresParent: { appels: 0, ecritures: 0, ecrituresCode: 0, outilsEcriture: 0 },
  };
  for (const f of fs.readdirSync(dossier).filter((x) => x.endsWith(".jsonl")).sort()) lireSession(path.join(dossier, f), rapport);
  return rapport;
}

const M = (n) => `${(n / 1e6).toFixed(2)} M`;
const K = (n) => `${Math.round(n / 1000)} k`;
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)} %` : "—");

function tableau(lignes) {
  if (!lignes.length) return "(rien)\n";
  const colonnes = Object.keys(lignes[0]);
  return [`| ${colonnes.join(" | ")} |`, `|${colonnes.map(() => "---").join("|")}|`, ...lignes.map((l) => `| ${colonnes.map((c) => l[c]).join(" | ")} |`)].join("\n") + "\n";
}

/** Résumé chiffré, prêt à être collé dans une revue (JSON avec --json). */
function resume(r) {
  const contextes = r.parent.map((m) => m.contexte);
  const somme = (liste, champ) => liste.reduce((a, x) => a + x[champ], 0);
  const modeles = {};
  for (const m of r.parent) {
    const v = (modeles[m.modele] = modeles[m.modele] || { messages: 0, contexte: 0, sortie: 0 });
    v.messages++;
    v.contexte += m.contexte;
    v.sortie += m.sortie;
  }
  const agents = [...r.agents].sort((a, b) => b[1].contexte - a[1].contexte).map(([type, a]) => ({
    type, lancements: a.lancements, messages: a.messages, contexte: a.contexte, cacheEcrit: a.cacheEcrit, sortie: a.sortie,
    premierContexteMedian: quantile(a.premiers, 0.5), promptMedian: quantile(a.prompts, 0.5), modeles: [...a.modeles],
    shell: a.shell, outils: Object.fromEntries([...a.outils].sort((x, y) => y[1] - x[1])),
  }));
  const entree = somme(r.parent, "contexte") + agents.reduce((a, x) => a + x.contexte, 0);
  const part = (n) => (entree ? Number(((100 * n) / entree).toFixed(1)) : 0);
  for (const a of agents) a.part = part(a.contexte);
  return {
    sessions: r.sessions,
    ouvertures: [...r.ouvertures].map(([k, v]) => ({ ouverture: k.split("\0")[0], modele: k.split("\0")[1], messages: v.messages })).sort((a, b) => a.ouverture.localeCompare(b.ouverture) || b.messages - a.messages),
    parent: {
      part: part(somme(r.parent, "contexte")),
      messages: r.parent.length, contexteMedian: quantile(contextes, 0.5), contexteP90: quantile(contextes, 0.9), contexteMax: quantile(contextes, 1),
      entreeCumulee: somme(r.parent, "contexte"), cacheLu: somme(r.parent, "cacheLu"), cacheEcrit: somme(r.parent, "cacheEcrit"), sortie: somme(r.parent, "sortie"),
      compactions: r.sessions.reduce((a, s) => a + s.compactions, 0), planchers: r.planchers, modeles, shell: r.ecrituresParent,
    },
    commandes: Object.fromEntries([...r.commandes].sort((a, b) => b[1].contexte - a[1].contexte)),
    agents,
    outilsParent: Object.fromEntries([...r.outilsParent].sort((a, b) => b[1].caracteres - a[1].caracteres)),
    lectures: Object.fromEntries([...r.lectures].sort((a, b) => b[1].caracteres - a[1].caracteres)),
    grandsResultats: [...r.grandsResultats].sort((a, b) => b.caracteres - a.caracteres),
  };
}

function afficher(s) {
  const p = s.parent;
  const entreeAgents = s.agents.reduce((a, x) => a + x.contexte, 0);
  const sortieAgents = s.agents.reduce((a, x) => a + x.sortie, 0);
  const shellAgents = s.agents.reduce((a, x) => ({ appels: a.appels + x.shell.appels, ecritures: a.ecritures + x.shell.ecritures, ecrituresCode: a.ecrituresCode + x.shell.ecrituresCode, outilsEcriture: a.outilsEcriture + x.shell.outilsEcriture }), { appels: 0, ecritures: 0, ecrituresCode: 0, outilsEcriture: 0 });
  let t = "## Sessions\n\n" + tableau(s.sessions.map((x) => ({ session: x.session, début: x.debut, messages: x.messages, "contexte médian": K(x.contexteMedian), "contexte max": K(x.contexteMax), "entrée cumulée": M(x.entreeCumulee), sortie: K(x.sortie), compactions: x.compactions, "sous-agents": x.sousAgents })));
  t += `\n## Parent\n\n${p.messages} messages · contexte médian ${K(p.contexteMedian)}, P90 ${K(p.contexteP90)}, max ${K(p.contexteMax)} · entrée cumulée ${M(p.entreeCumulee)} (cache lu ${pct(p.cacheLu, p.entreeCumulee)}, cache écrit ${M(p.cacheEcrit)}) · sortie ${M(p.sortie)} · compactions ${p.compactions}\n`;
  t += `Plancher (contexte au 1er message de chaque session) : ${p.planchers.map(K).join(", ") || "—"}\n`;
  t += `Parent / sous-agents : entrée ${M(p.entreeCumulee)} / ${M(entreeAgents)} · sortie ${M(p.sortie)} / ${M(sortieAgents)} (sous-agents : ${pct(sortieAgents, p.sortie + sortieAgents)} de la sortie)\n\n`;
  t += tableau(Object.entries(p.modeles).map(([m, v]) => ({ modèle: m, messages: v.messages, "entrée cumulée": M(v.contexte), sortie: K(v.sortie) })));
  t += `\nPart de l'entrée totale : conversation principale ${p.part} %, sous-agents ${(100 - p.part).toFixed(1)} %\n`;
  t += "\n## Modèle du parent selon ce qui a ouvert le tour\n\n" + tableau(s.ouvertures.map((o) => ({ ouverture: o.ouverture, modèle: o.modele, messages: o.messages })));
  t += "\n## Par commande (messages du parent)\n\n" + tableau(Object.entries(s.commandes).map(([c, v]) => ({ commande: c, messages: v.messages, "entrée cumulée": M(v.contexte), "contexte moyen": K(v.contexte / v.messages), "cache écrit": M(v.cacheEcrit), sortie: K(v.sortie) })));
  t += "\n## Sous-agents par type\n\n" + tableau(s.agents.map((a) => ({ type: a.type, part: `${a.part} %`, lancements: a.lancements, "messages/lancement": (a.messages / a.lancements).toFixed(1), "entrée cumulée": M(a.contexte), "1er contexte (médiane)": K(a.premierContexteMedian), "prompt de délégation (car.)": a.promptMedian, "cache écrit": M(a.cacheEcrit), sortie: K(a.sortie), modèles: a.modeles.join(" ") })));
  t += "\n## Écritures de fichiers par le shell (hors relevé de fin de tour)\n\n" + tableau([
    { qui: "parent", "appels shell": p.shell.appels, "dont écritures": `${p.shell.ecritures} (${pct(p.shell.ecritures, p.shell.appels)})`, "dans le code": p.shell.ecrituresCode, "Write/Edit": p.shell.outilsEcriture },
    ...s.agents.filter((a) => a.shell.appels).map((a) => ({ qui: a.type, "appels shell": a.shell.appels, "dont écritures": `${a.shell.ecritures} (${pct(a.shell.ecritures, a.shell.appels)})`, "dans le code": a.shell.ecrituresCode, "Write/Edit": a.shell.outilsEcriture })),
    { qui: "**sous-agents**", "appels shell": shellAgents.appels, "dont écritures": `${shellAgents.ecritures} (${pct(shellAgents.ecritures, shellAgents.appels)})`, "dans le code": shellAgents.ecrituresCode, "Write/Edit": shellAgents.outilsEcriture },
  ]);
  t += "\n## Résultats d'outils lus par le parent (25 premiers, en caractères)\n\n" + tableau(Object.entries(s.outilsParent).slice(0, 25).map(([o, v]) => ({ outil: o, n: v.n, caractères: v.caracteres, moyenne: Math.round(v.caracteres / v.n) })));
  t += "\n## Fichiers lus par le parent, par nature\n\n" + tableau(Object.entries(s.lectures).map(([nature, v]) => ({ nature, n: v.n, caractères: v.caracteres })));
  t += `\n## Résultats de plus de ${GRAND_RESULTAT} caractères dans le parent\n\n` + tableau(s.grandsResultats.slice(0, 15).map((g) => ({ outil: g.outil, nature: g.nature, caractères: g.caracteres })));
  t += "\n## Outils appelés par chaque type de sous-agent\n\n" + tableau(s.agents.map((a) => ({ type: a.type, outils: Object.entries(a.outils).map(([o, n]) => `${o} ${n}`).join(", ") })));
  return t;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const cible = args.find((a) => !a.startsWith("--"));
  if (!cible) {
    console.error("Usage : node outils/evals/mesurer-projet.js <dossier du projet | dossier des transcriptions> [--json]");
    process.exit(2);
  }
  try {
    const s = resume(analyser(dossierTranscriptions(cible)));
    process.stdout.write(args.includes("--json") ? JSON.stringify(s, null, 2) + "\n" : afficher(s));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}

module.exports = { analyser, resume, afficher, dossierTranscriptions, ecritParShell, categorieOutil, natureLecture, quantile };
