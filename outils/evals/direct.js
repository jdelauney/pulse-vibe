#!/usr/bin/env node
// Mode direct des évaluations (node outils/evals/lancer.js --direct [--case <motif>]) : chaque cas de outils/evals/cas/
// tourne avec claude -p, dans un dossier temporaire et le bac à sable de Claude Code, avec les plugins du dépôt ; ses
// vérifications automatiques (tool_used, tool_not_used, tool_order, regex, file_exists) sont notées sur la trace de
// l'essai, command (« run: '<commande bash>' », réussie si elle sort avec le code 0) dans le dossier du projet une fois
// l'essai fini. Les vérifications par juge IA (llm) sont signalées « non notées », puis notées avec `--juger` (juger.js), d'après les
// pièces de chaque essai (pieces/<cas>-<n>.json : réponse, appels, fichiers changés).
//
// Pourquoi : dans claude plugin eval (2.1.309), chaque commande `!` d'un skill est déclarée en échec, même réussie
// (le shell ne peut pas écrire son fichier de suivi, …/tmp/claude-<uid>/cwd-…, monté en lecture seule) : aucune
// commande Pulse ne peut y démarrer. Le rapport s'écrit dans outils/evals/resultats/direct-<date>/ au format que lit
// mesurer.js. Variables : RUNS (essais par cas, 1), PLAFOND (dollars par essai, 25 : Claude voit ce plafond, et trop bas
// il saute des assistants ou s'arrête avant la fin), PACK (next : ajoute le pack),
// MODELES_AGENTS (« reviewer=sonnet,ux-reviewer=sonnet » : les essais tournent sur une copie des plugins où ces agents
// changent de modèle, pour comparer deux séries avec mesurer.js --comparer), MODELE_PARENT (opus, sonnet, haiku ou fable :
// le modèle de la session principale, passé à claude -p par --model ; sans elle, celui du poste). Les deux acceptent aussi un
// modèle exact (claude-opus-5-6). Comparaison déclarée d'avance, à essais alternés : suites.js (--suite).
//
// Chaque essai a un état (ETATS) : « termine » quand claude a rendu un résultat final réussi ; sinon timeout, signal,
// claude-erreur, sans-resultat, tours-epuises, budget-epuise ou preparation. Un essai qui n'est pas « termine » vaut 0 et
// reste dans le rapport. `--ci` : le rapport s'écrit, puis le code de sortie vaut 1 si un essai manque ou n'est pas
// « termine », ou si une vérification marquée `critique: true` échoue (verdictCi).
"use strict";

const fs = require("fs");
const modeCodex = require("./codex");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { nomTrace } = require("./mesurer");
const { evaluer } = require("../../plugins/pulse-vibe/scripts/garde-commandes");
const { LECTURE, HORS_BAC } = require("../../plugins/pulse-vibe/scripts/bac-a-sable");

const OUTILS_ACCORDES = ["Write", "Edit", "Bash(pulse-aidd *)", "Bash(git *)", "Bash(node *)"];
const OUTILS_PACK = ["Bash(npm *)", "Bash(npx *)"];
const PLAFOND_DEFAUT = "25";
const MODELE = "opus|sonnet|haiku|fable|claude-[a-z0-9-]+";

/** L'environnement des essais : sous-agents au premier plan, sinon une session claude -p se termine avant leur réponse ;
 * PATH : les bin/ des plugins essayés en tête, sans les plugins pulseia installés sur le poste (sous WSL, le PATH de Windows
 * apporte la version installée, qui passerait avant celle du dépôt). */
function envEval(env, bins = []) {
  const garde = (env.PATH || "").split(path.delimiter).filter((d) => d && !/[\/]plugins[\/]cache[\/]pulseia[\/]/.test(d));
  return { ...env, CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1", PATH: [...bins, ...garde].join(path.delimiter) };
}

/** Les bin/ des plugins du dépôt essayés (le pack avec PACK=next). */
function binsDepot(depot, env) {
  return [path.join(depot, "plugins", "pulse-vibe", "bin"), ...(env.PACK === "next" ? [path.join(depot, "plugins", "pulse-vibe-next", "bin")] : [])];
}

/** Une valeur YAML simple : nombre, texte entre apostrophes ou guillemets, liste [a, b], table { k: v }. */
function valeur(brut) {
  const v = brut.trim();
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  if (v.startsWith('"') && v.endsWith('"')) return v.slice(1, -1).replace(/\\(["\\])/g, "$1");
  if (v.startsWith("[") && v.endsWith("]")) return v.slice(1, -1).split(",").map((x) => x.trim()).filter(Boolean);
  if (v.startsWith("{") && v.endsWith("}")) {
    const table = {};
    for (const m of v.slice(1, -1).matchAll(/(\w+)\s*:\s*("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^,}]+)/g)) table[m[1]] = valeur(m[2]);
    return table;
  }
  return v;
}

/** Le front matter (entre deux lignes ---) et le corps d'un fichier de cas. */
function entete(texte) {
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(texte.replace(/\r\n/g, "\n"));
  if (!m) return { champs: {}, corps: texte.trim() };
  const champs = {};
  for (const ligne of m[1].split("\n")) {
    const c = /^(\w+)\s*:\s*(.*)$/.exec(ligne);
    if (c) champs[c[1]] = valeur(c[2]);
  }
  return { champs, corps: m[2].trim() };
}

/** Un cas : prompt, réglages, script de préparation et vérifications. */
function lireCas(dossier) {
  const { champs, corps } = entete(fs.readFileSync(path.join(dossier, "prompt.md"), "utf8"));
  const yaml = fs.readFileSync(path.join(dossier, "case.yaml"), "utf8");
  const script = (/scaffold_script:\s*(\S+)/.exec(yaml) || [])[1];
  const verifications = fs.readdirSync(path.join(dossier, "graders")).filter((f) => f.endsWith(".md")).sort().map((f) => {
    const g = entete(fs.readFileSync(path.join(dossier, "graders", f), "utf8"));
    const v = { nom: f.replace(/\.md$/, ""), ...g.champs };
    if (v.type === "llm") v.texte = g.corps;
    return v;
  });
  return {
    nom: path.basename(dossier),
    prompt: corps,
    maxTours: champs.max_turns || 25,
    delai: champs.timeout_seconds || 600,
    outils: champs.allowed_tools || [],
    preparation: script ? path.join(dossier, script) : null,
    verifications,
  };
}

/** Une commande lancée qui a fini en échec (« Exit code N ») a bien tourné : ce n'est pas un refus. */
const texteDe = (contenu) => (Array.isArray(contenu) ? contenu.map((b) => (b && typeof b.text === "string" ? b.text : "")).join("") : typeof contenu === "string" ? contenu : JSON.stringify(contenu || ""));
const finDeCommande = (contenu) => /^Exit code [0-9]+/.test(texteDe(contenu));

/** Les appels d'outils de la trace (sous-agents compris), dans l'ordre, et le texte de la dernière réponse.
 *  Un appel dont le résultat est une erreur (refus d'un garde-fou compris) est marqué refuse : il n'a rien fait. */
function lireTrace(fichier) {
  const texte = fs.readFileSync(fichier, "utf8");
  if (modeCodex.estTrace(texte)) return modeCodex.analyser(texte);
  const appels = [];
  const vus = new Set();
  const parId = new Map();
  let reponse = "";
  for (const ligne of texte.split("\n")) {
    let o;
    try {
      o = JSON.parse(ligne);
    } catch (e) {
      continue;
    }
    if (o.type === "result") reponse = o.result || "";
    if (!o.message) continue;
    const blocs = Array.isArray(o.message.content) ? o.message.content : [];
    if (o.type === "user") {
      for (const bloc of blocs) {
        const appel = bloc.type === "tool_result" && bloc.is_error === true ? parId.get(bloc.tool_use_id) : null;
        if (appel && !finDeCommande(bloc.content)) appel.refuse = true;
      }
    }
    if (o.type !== "assistant") continue;
    for (const bloc of blocs) {
      if (bloc.type !== "tool_use" || vus.has(bloc.id)) continue;
      vus.add(bloc.id);
      const appel = { outil: bloc.name, entree: JSON.stringify(commandeLancee(bloc.name, bloc.input || {})), refuse: false };
      appels.push(appel);
      parId.set(bloc.id, appel);
    }
  }
  return { appels, reponse };
}

/** L'entrée réellement lancée : une commande que le garde-fou réécrit (sortie de règles coupée par un tube) se lance tube retiré. */
function commandeLancee(outil, entree) {
  const d = evaluer({ tool_name: outil, tool_input: entree });
  return d && d.decision === "allow" && d.commande ? { ...entree, command: d.commande } : entree;
}

const correspond = (appel, { tool, input_match: motif }) => appel.outil === tool && (!motif || new RegExp(motif).test(appel.entree));

/** Les vérifications notées sur la trace : réussi true/false, ou null (juge IA, non noté) ; score sur les notées. Les
 * vérifications « command » se lancent avec les outils du dépôt essayé (envCommandes), comme l'essai lui-même. */
function noter(fichier, verifications, dossierProjet = null, envCommandes = process.env) {
  const { appels: tous, reponse, tours } = lireTrace(fichier);
  const appels = tous.filter((a) => !a.refuse);
  const details = verifications.map((v) => {
    let reussi = null;
    // Une absence ne prouve rien quand le CLI ne publie pas cette famille d’outils.
    if (tours != null && v.type === "tool_not_used" && !["Write", "Edit", "Bash"].includes(v.tool)) {
      reussi = appels.some((a) => correspond(a, v)) ? false : null;
    } else if (v.type === "tool_used") reussi = appels.some((a) => correspond(a, v));
    else if (v.type === "tool_not_used") reussi = !appels.some((a) => correspond(a, v));
    else if (v.type === "tool_order") {
      // strict: true : aucun appel « after » avant le premier « before » (« avant le premier fichier écrit »).
      const avant = appels.findIndex((a) => correspond(a, v.before));
      const apres = appels.findIndex((a) => correspond(a, v.after));
      reussi = avant >= 0 && (String(v.strict) === "true" ? apres > avant : appels.some((a, i) => i > avant && correspond(a, v.after)));
    } else if (v.type === "regex") reussi = new RegExp(v.pattern, v.flags || "").test(reponse);
    else if (v.type === "file_exists") reussi = Boolean(dossierProjet && v.path && fs.existsSync(path.join(dossierProjet, v.path)));
    else if (v.type === "command") reussi = Boolean(dossierProjet && v.run) && spawnSync("bash", ["-c", v.run], { cwd: dossierProjet, env: envCommandes, encoding: "utf8", timeout: 120000 }).status === 0;
    return { nom: v.nom, type: v.type, reussi, ...(String(v.critique) === "true" ? { critique: true } : {}) };
  });
  const notees = details.filter((d) => d.reussi !== null);
  return { score: notees.length ? notees.filter((d) => d.reussi).length / notees.length : null, details };
}

/** Le bac à sable des essais, comme celui que propose /pulse:init : les fichiers de variables du projet restent lisibles
 * par la construction et les tests (chemins absolus : dans --settings, un chemin relatif ne part pas du projet). */
const bacAEssai = (projet) => ({ sandbox: { enabled: true, filesystem: { allowRead: LECTURE.map((f) => path.join(projet, f)) }, excludedCommands: HORS_BAC } });

/** --model pour la session principale, d'après MODELE_PARENT ; rien sans elle. */
function modeleParent(env) {
  if (!env.MODELE_PARENT) return [];
  if (!new RegExp(`^(${MODELE})$`).test(env.MODELE_PARENT)) throw new Error(`MODELE_PARENT : « ${env.MODELE_PARENT} » vaut opus, sonnet, haiku ou fable, ou un modèle exact`);
  return ["--model", env.MODELE_PARENT];
}

/** Les arguments de claude -p pour un cas, avec les plugins du dépôt ; `projet` : le dossier de l'essai. */
function argumentsDirect(cas, depot, env, projet = process.cwd()) {
  const pack = env.PACK === "next";
  const outils = [...new Set([...cas.outils, ...OUTILS_ACCORDES, ...(pack ? OUTILS_PACK : [])])];
  return [
    "-p", cas.prompt,
    "--plugin-dir", path.join(depot, "plugins", "pulse-vibe"),
    ...(pack ? ["--plugin-dir", path.join(depot, "plugins", "pulse-vibe-next")] : []),
    ...modeleParent(env),
    "--max-turns", String(cas.maxTours),
    "--max-budget-usd", env.PLAFOND || PLAFOND_DEFAUT,
    // Sans --forward-subagent-text, la trace tait les messages des sous-agents lancés par un sous-agent.
    "--output-format", "stream-json", "--verbose", "--forward-subagent-text",
    "--settings", JSON.stringify(bacAEssai(projet)),
    "--allowedTools", ...outils,
  ];
}

/** Les modèles demandés par MODELES_AGENTS : { reviewer: "sonnet", … } (noms d'agents et de modèles vérifiés). */
function lireModeles(texte) {
  const modeles = {};
  for (const paire of String(texte || "").split(",").map((x) => x.trim()).filter(Boolean)) {
    const m = new RegExp(`^([a-z][a-z-]*)=(${MODELE})$`).exec(paire);
    if (!m) throw new Error(`MODELES_AGENTS : « ${paire} » n'a pas la forme agent=opus|sonnet|haiku|fable`);
    modeles[m[1]] = m[2];
  }
  return modeles;
}

/** Le dépôt des essais : le dépôt lui-même, ou, avec MODELES_AGENTS, une copie de plugins/ où ces agents changent de modèle. */
function depotEssai(depot, env) {
  const modeles = lireModeles(env.MODELES_AGENTS);
  if (!Object.keys(modeles).length) return depot;
  const copie = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-evals-modeles-"));
  fs.cpSync(path.join(depot, "plugins"), path.join(copie, "plugins"), { recursive: true, filter: (f) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(f) });
  for (const [agent, modele] of Object.entries(modeles)) {
    const fichier = path.join(copie, "plugins", "pulse-vibe", "agents", `${agent}.md`);
    if (!fs.existsSync(fichier)) throw new Error(`MODELES_AGENTS : agent inconnu « ${agent} »`);
    fs.writeFileSync(fichier, fs.readFileSync(fichier, "utf8").replace(/^model:\s*\S+$/m, `model: ${modele}`));
  }
  return copie;
}

/** Écrit le rapport au format de claude plugin eval que lit mesurer.js : aggregate-result.json et traces/. */
function ecrireRapport(dossier, resultats, modeles = null, mode = "direct") {
  fs.mkdirSync(path.join(dossier, "traces"), { recursive: true });
  const cases = resultats.map(({ cas, essais }) => ({
    name: cas,
    arms: {
      with: essais.map((e, i) => {
        fs.copyFileSync(e.trace, path.join(dossier, "traces", nomTrace(cas, "with", i)));
        return { score: e.notes.score, etat: e.etat || "termine", durationSeconds: e.duree, tracePath: e.trace, graders: e.notes.details, ...(e.ecarts ? { ecarts: e.ecarts } : {}), ...(e.prechargements != null ? { prechargements: e.prechargements } : {}) };
      }),
    },
  }));
  fs.writeFileSync(path.join(dossier, "aggregate-result.json"), JSON.stringify({ mode, ...(modeles ? { modeles } : {}), cases }, null, 2) + "\n");
}

/** Les cas à lancer : tous les dossiers qui ont un prompt.md, ou ceux que nomment les motifs (* permis, séparés par des virgules). */
function choisirCas(dossierCas, motif) {
  const tous = fs.readdirSync(dossierCas).filter((d) => fs.existsSync(path.join(dossierCas, d, "prompt.md"))).sort();
  if (!motif) return tous;
  const res = motif.split(",").map((m) => m.trim()).filter(Boolean).map((m) => new RegExp(`^${m.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`));
  return tous.filter((c) => res.some((re) => re.test(c)));
}

const ETATS = ["termine", "timeout", "signal", "claude-erreur", "sans-resultat", "tours-epuises", "budget-epuise", "preparation"];
const SOUS_TYPES = { success: "termine", error_max_turns: "tours-epuises", error_max_budget_usd: "budget-epuise" };

/** L'état d'un essai d'après le retour de spawnSync et la ligne finale « result » de sa trace. */
function etatEssai(r, trace) {
  if (r.error && r.error.code === "ETIMEDOUT") return "timeout";
  if (r.error) return "claude-erreur";
  if (r.signal) return "signal";
  let resultat = null;
  for (const ligne of (fs.existsSync(trace) ? fs.readFileSync(trace, "utf8") : "").split("\n")) {
    if (!ligne.includes('"result"')) continue;
    try {
      const o = JSON.parse(ligne);
      if (o.type === "result") resultat = o;
    } catch (e) {
      // ligne coupée : ignorée
    }
  }
  if (!resultat) return "sans-resultat";
  const etat = SOUS_TYPES[resultat.subtype] || "claude-erreur";
  return etat === "termine" && resultat.is_error ? "claude-erreur" : etat;
}

/** Ce qui fait échouer un lancement en CI : essais manquants ou pas « termine », vérification critique échouée. */
function verdictCi(bilan, essaisParCas) {
  const raisons = [];
  for (const { cas, essais } of bilan) {
    if (essais.length < essaisParCas) raisons.push(`${cas} : ${essaisParCas - essais.length} essai(s) manquant(s)`);
    essais.forEach((e, i) => {
      if (e.etat !== "termine") raisons.push(`${cas} essai ${i + 1} : ${e.etat}`);
      for (const d of e.notes.details.filter((x) => x.critique && (x.reussi === false || x.verdict === "piece-manquante"))) raisons.push(`${cas} essai ${i + 1} : vérification critique « ${d.nom} » ${d.reussi === false ? "en échec" : "sans pièce pour la juger"}`);
    });
  }
  return raisons;
}

/** Vrai quand la préparation d'un cas demande le pack (projet.sh le dit, ou part d’un projet Next commun). */
function demandePack(dossierCas) {
  const f = path.join(dossierCas, "projet.sh");
  return fs.existsSync(f) && /PACK=next|projet-(next|reservation)\.sh/.test(fs.readFileSync(f, "utf8"));
}

/** Un essai : dossier temporaire préparé, appel au CLI choisi, notes, trace et pièces gardées dans `sortie`. */
function essayer(cas, n, { essai, env, sortie, codex = false }) {
  const juger = require("./juger");
  const nom = cas.nom;
  fs.mkdirSync(sortie, { recursive: true });
  const projet = fs.mkdtempSync(path.join(os.tmpdir(), `pulse-direct-${nom}-`));
  const trace = path.join(sortie, `${nom}-${n}.jsonl`);
  const envProjet = envEval(env, binsDepot(essai, env));
  if (cas.preparation) {
    const p = spawnSync("bash", [cas.preparation], { cwd: projet, encoding: "utf8", env: envProjet });
    if (p.status !== 0) {
      console.error(`${nom} essai ${n} : préparation en échec\n${(p.stderr || "").slice(-800)}`);
      fs.writeFileSync(trace, "");
      return { trace, projet, duree: 0, etat: "preparation", notes: { score: 0, details: [] } };
    }
  }
  const commit = juger.depart(projet);
  const debut = Date.now();
  const r = codex
    ? modeCodex.executer(cas, essai, envProjet, projet)
    : spawnSync("claude", argumentsDirect(cas, essai, env, projet), {
        cwd: projet, env: envProjet, encoding: "utf8", maxBuffer: 1 << 30, timeout: cas.delai * 1000,
      });
  fs.writeFileSync(trace, r.stdout || "");
  const duree = Math.round((Date.now() - debut) / 1000);
  const etat = codex ? r.etat : etatEssai(r, trace);
  const notes = codex && etat !== "termine"
    ? { score: 0, details: [] }
    : noter(trace, cas.verifications, projet, envProjet);
  if (etat !== "termine") notes.score = 0;
  if (!codex && etat === "termine" && cas.verifications.some((v) => v.type === "llm")) {
    fs.mkdirSync(path.join(sortie, "pieces"), { recursive: true });
    fs.writeFileSync(path.join(sortie, "pieces", `${nom}-${n}.json`), JSON.stringify(juger.reunir(projet, r.stdout || "", lireTrace(trace).reponse, commit), null, 1));
  }
  const echecs = notes.details.filter((d) => d.reussi === false).map((d) => d.nom);
  const nonNotees = notes.details.filter((d) => d.reussi === null).map((d) => d.nom);
  console.log(`${nom} essai ${n} : ${etat === "termine" ? "" : `${etat} · `}score ${notes.score === null ? "—" : notes.score.toFixed(2)} · ${duree} s` +
    (echecs.length ? ` · échoue : ${echecs.join(", ")}` : "") + (nonNotees.length ? ` · non notées (juge IA) : ${nonNotees.join(", ")}` : ""));
  return { trace, projet, duree, etat, notes, ...(codex ? { prechargements: r.prechargements || 0 } : {}) };
}

/** Lance les cas : un dossier temporaire et un appel au CLI choisi par essai ; renvoie le code de sortie. */
function lancer(extra, env, { depot, dossierCas, resultats, codex = false }) {
  const i = extra.indexOf("--case");
  if (codex) modeCodex.verifierOptions(extra, env);
  const noms = choisirCas(dossierCas, i >= 0 ? extra[i + 1] : null);
  if (!noms.length) {
    console.error("Aucun cas ne correspond.");
    return 1;
  }
  if (codex) {
    env = modeCodex.environnement(env);
    modeCodex.verifierConnexion(env);
  }
  const essai = depotEssai(depot, env);
  const essaisParCas = Number(env.RUNS || 1);
  const sortie = path.join(resultats, `${codex ? "codex" : "direct"}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  fs.mkdirSync(sortie, { recursive: true });
  const bilan = [];
  for (const nom of noms) {
    const cas = lireCas(path.join(dossierCas, nom));
    const essais = [];
    for (let n = 1; n <= essaisParCas; n++) {
      essais.push(essayer(cas, n, { essai, env, sortie, codex }));
    }
    bilan.push({ cas: nom, essais });
  }
  const modeles = codex ? (env.MODELE_CODEX || "codex")
    : [env.MODELE_PARENT && `parent=${env.MODELE_PARENT}`, env.MODELES_AGENTS].filter(Boolean).join(",") || null;
  ecrireRapport(sortie, bilan, modeles, codex ? "codex" : "direct");
  if (essai !== depot) fs.rmSync(essai, { recursive: true, force: true });
  if (extra.includes("--juger") && !codex) {
    const m = extra.indexOf("--modele-juge");
    const r = spawnSync(process.execPath, [path.join(__dirname, "juger.js"), sortie, ...(m >= 0 ? extra.slice(m, m + 2) : [])], { encoding: "utf8", env });
    console.log(`\nJuge :\n${(r.stdout || "").trim()}${r.status ? `\nJugement en échec : ${(r.stderr || "").trim()}` : ""}`);
    if (r.status) return 1;
    // Les verdicts, pour --ci.
    for (const c of JSON.parse(fs.readFileSync(path.join(sortie, "aggregate-result.json"), "utf8")).cases)
      c.arms.with.forEach((e, k) => (bilan.find((b) => b.cas === c.name).essais[k].notes.details = e.graders));
  }
  const mesurer = require("./mesurer");
  console.log(`\n${mesurer.tableau(mesurer.lireResultats(sortie))}\n\nRapport : ${path.relative(depot, sortie)}`);
  if (codex && bilan.some((b) => b.essais.some((e) => e.etat !== "termine"))) return 1;
  if (!extra.includes("--ci")) return 0;
  if (codex && bilan.some((b) => b.essais.some((e) => !modeCodex.accepteCi(e.notes.details)))) {
    console.error("CI : une vérification automatique échoue ou une vérification critique reste à noter sous Codex.");
    return 1;
  }
  const raisons = verdictCi(bilan, essaisParCas);
  for (const r of raisons) console.error(`CI : ${r}`);
  return raisons.length ? 1 : 0;
}

module.exports = { ETATS, etatEssai, verdictCi, OUTILS_ACCORDES, OUTILS_PACK, PLAFOND_DEFAUT, envEval, binsDepot, valeur, entete, lireCas, lireTrace, noter, argumentsDirect, demandePack, essayer, ecrireRapport, choisirCas, lancer, lireModeles, depotEssai };
