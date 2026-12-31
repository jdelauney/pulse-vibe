#!/usr/bin/env node
// Suites de comparaison (node outils/evals/lancer.js --suite <nom>) : une question, des variantes et une règle de décision
// écrites avant les essais, dans outils/evals/suites/<nom>.json :
//   { "question", "cas": [motifs], "essais": 3, "juger": true,
//     "variantes": [{ "nom", "ref": "<étiquette, commit ou local>", "commandes": "<modèle>", "agents": { "<agent>": "<modèle>" } }],
//     "regle": { "temoin": "<variante>" } }
// Modèles exacts (claude-opus-5-6), jamais un alias : la même suite relancée plus tard mesure la même chose. `commandes` est
// le modèle de la conversation principale ; il remplace aussi la ligne « model: » des skills, qui l'emporterait. `ref` choisit les
// plugins ; les cas et le lanceur sont toujours ceux du dépôt.
//
// Les essais des variantes alternent (une dérive du service touche tout le monde), un à la fois ; --paralleles <n>, 4 au plus.
// Un essai où un modèle vu dans la trace n'est pas celui déclaré est « invalide » : relancé une fois. --reprendre <dossier>
// termine une suite interrompue. Rapport : resultats/suite-<nom>-<date>/, un dossier par variante au format de direct.js (que lisent
// mesurer.js et juger.js), et suite.json.
//
// Règle : à réussites au moins égales au témoin, tout coût par réussite plus bas suffit, même de peu, si la variante est aussi
// moins chère dans plus de la moitié des paires d'essais (même cas, même numéro). Le script propose, l'auteur décide.
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const direct = require("./direct");
const mesurer = require("./mesurer");

const MODELE_EXACT = /^claude-[a-z]+-\d[a-z0-9-]*$/;
const NOM = /^[a-z0-9][a-z0-9.-]*$/;
const PARALLELES_MAX = 4;

const git = (depot, ...args) => spawnSync("git", args, { cwd: depot, encoding: "utf8", maxBuffer: 1 << 28 });

/** Les raisons qui rendent une suite inutilisable ; [] quand elle est bonne. */
function verifierSuite(s, { depot, dossierCas }) {
  const r = [];
  if (!s || typeof s !== "object") return ["fichier illisible"];
  if (!s.question) r.push("question absente");
  for (const m of Array.isArray(s.cas) && s.cas.length ? s.cas : [""]) if (!m || !direct.choisirCas(dossierCas, m).length) r.push(`cas inconnu « ${m} »`);
  if (!Number.isInteger(s.essais) || s.essais < (s.regle ? 3 : 1)) r.push(s.regle ? "au moins 3 essais pour une suite qui a une règle" : "nombre d'essais absent");
  const variantes = Array.isArray(s.variantes) ? s.variantes : [];
  if (variantes.length < 2) r.push("au moins deux variantes");
  if (new Set(variantes.map((v) => v.nom)).size !== variantes.length) r.push("deux variantes portent le même nom");
  for (const v of variantes) {
    if (!NOM.test(v.nom || "")) r.push(`nom de variante « ${v.nom} »`);
    if (v.ref !== "local" && (!v.ref || /^-/.test(v.ref) || git(depot, "rev-parse", "-q", "--verify", `${v.ref}^{commit}`).status !== 0)) r.push(`${v.nom} : version inconnue « ${v.ref} »`);
    if (!MODELE_EXACT.test(v.commandes || "")) r.push(`${v.nom} : « commandes » demande un modèle exact (claude-sonnet-5-6), pas « ${v.commandes} »`);
    for (const [agent, modele] of Object.entries(v.agents || {})) {
      if (!fs.existsSync(path.join(depot, "plugins", "pulse-vibe", "agents", `${path.basename(agent)}.md`))) r.push(`${v.nom} : agent inconnu « ${agent} »`);
      if (!MODELE_EXACT.test(modele)) r.push(`${v.nom} : ${agent} demande un modèle exact, pas « ${modele} »`);
    }
  }
  if (s.regle && !variantes.some((v) => v.nom === s.regle.temoin)) r.push(`témoin inconnu « ${s.regle.temoin} »`);
  return r;
}

/** L'ordre des essais : chaque numéro, chaque cas, puis les variantes, dans un sens puis dans l'autre. */
function ordre(cas, variantes, essais) {
  const liste = [];
  for (let n = 1; n <= essais; n++) for (const c of cas) for (const v of n % 2 ? variantes : [...variantes].reverse()) liste.push({ variante: v.nom, cas: c, n });
  return liste;
}

/** Remplace la ligne « model: » de l'en-tête d'un fichier ; `ajouter` la pose quand elle manque. */
function changerModele(fichier, modele, ajouter) {
  const texte = fs.readFileSync(fichier, "utf8");
  const fin = texte.indexOf("\n---", 3);
  let tete = texte.slice(0, fin);
  if (/^model:.*$/m.test(tete)) tete = tete.replace(/^model:.*$/m, `model: ${modele}`);
  else if (ajouter) tete += `\nmodel: ${modele}`;
  fs.writeFileSync(fichier, tete + texte.slice(fin));
}

/** La copie du dépôt essayée par une variante : plugins de sa version, cas et lanceur du dépôt, modèles déclarés. */
function preparerVariante(depot, v, dossier) {
  const copier = (racines) => {
    const noms = git(depot, "ls-files", "-z", "-c", "-o", "--exclude-standard", "--", ...racines).stdout.split("\0").filter(Boolean);
    for (const nom of new Set(noms)) {
      const source = path.join(depot, nom);
      if (!fs.existsSync(source)) continue;
      const brut = fs.readFileSync(source);
      fs.mkdirSync(path.dirname(path.join(dossier, nom)), { recursive: true });
      // Fins de ligne LF, comme dans Git : la copie d'un dépôt ouvert sous Windows tourne sous Linux.
      fs.writeFileSync(path.join(dossier, nom), brut.subarray(0, 8192).includes(0) ? brut : brut.toString("utf8").replace(/\r\n/g, "\n"), { mode: /(^|\/)bin\/|\.sh$/.test(nom) ? 0o755 : 0o644 });
    }
  };
  fs.mkdirSync(dossier, { recursive: true });
  if (v.ref === "local") copier(["plugins", "outils", "cli"]);
  else {
    const archive = path.join(dossier, "ref.tar");
    for (const [cmd, args, cwd] of [["git", ["archive", "-o", archive, v.ref, "plugins"], depot], ["tar", ["-xf", "ref.tar"], dossier]]) {
      const r = spawnSync(cmd, args, { cwd, encoding: "utf8" });
      if (r.status !== 0) throw new Error(`${v.nom} : version ${v.ref} illisible (${(r.stderr || "").trim()})`);
    }
    fs.rmSync(archive);
    copier(["outils", "cli"]); // cli : le lanceur en lit les règles de découpage
  }
  const agents = path.join(dossier, "plugins", "pulse-vibe", "agents");
  for (const [agent, modele] of Object.entries(v.agents || {})) {
    if (!fs.existsSync(path.join(agents, `${agent}.md`))) throw new Error(`${v.nom} : l'agent « ${agent} » n'existe pas dans ${v.ref}`);
    changerModele(path.join(agents, `${agent}.md`), modele, true);
  }
  for (const plugin of ["pulse-vibe", "pulse-vibe-next"]) {
    const skills = path.join(dossier, "plugins", plugin, "skills");
    for (const s of fs.existsSync(skills) ? fs.readdirSync(skills) : []) {
      const f = path.join(skills, s, "SKILL.md");
      if (fs.existsSync(f)) changerModele(f, v.commandes, false);
    }
  }
  return dossier;
}

/** Une empreinte du contenu essayé : une suite se reprend seulement sur les mêmes plugins et les mêmes cas. */
function empreinte(dossier) {
  const h = crypto.createHash("sha256");
  const parcourir = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) parcourir(f);
      else h.update(path.relative(dossier, f).split(path.sep).join("/")).update(fs.readFileSync(f));
    }
  };
  for (const d of ["plugins", path.join("outils", "evals", "cas")]) parcourir(path.join(dossier, d));
  return h.digest("hex").slice(0, 16);
}

/** Les modèles vus dans une trace : { parent: [modèles], agents: { reviewer: [modèles] } }. */
function modelesVus(trace) {
  const parent = new Set();
  const agents = {};
  const types = new Map();
  for (const ligne of trace.split("\n")) {
    let o;
    try {
      o = JSON.parse(ligne);
    } catch {
      continue;
    }
    const m = o.message;
    if (o.type !== "assistant" || !m) continue;
    for (const b of Array.isArray(m.content) ? m.content : []) if (b.type === "tool_use" && b.name === "Agent") types.set(b.id, String((b.input || {}).subagent_type || "?").split(":").pop());
    if (!m.model || m.model === "<synthetic>") continue;
    if (!o.parent_tool_use_id) parent.add(m.model);
    else {
      const type = types.get(o.parent_tool_use_id) || "?";
      (agents[type] = agents[type] || new Set()).add(m.model);
    }
  }
  return { parent: [...parent], agents: Object.fromEntries(Object.entries(agents).map(([k, v]) => [k, [...v]])) };
}

/** Les écarts entre les modèles vus et ceux que la variante déclare. */
function ecartsModeles(vus, v) {
  // Une trace peut dater son modèle (claude-haiku-5-5-20260101) : le nom déclaré en est alors le début.
  const autre = (declare) => (m) => m !== declare && !new RegExp(`^${declare}-\\d{8}$`).test(m);
  return [
    ...vus.parent.filter(autre(v.commandes)).map((m) => `conversation principale en ${m}`),
    ...Object.entries(v.agents || {}).flatMap(([a, declare]) => (vus.agents[a] || []).filter(autre(declare)).map((m) => `${a} en ${m}`)),
  ];
}

const USD = (n) => (n === null ? "—" : `${n.toFixed(2)} $`);

/** La conclusion d'une suite, d'après les essais de chaque variante (mesurer.lireResultats) : { ligne, raisons, tableau }. */
function conclure(suite, resultats) {
  const avecJuge = Boolean(suite.juger);
  const bilan = suite.variantes.map((v) => {
    const essais = resultats[v.nom] || [];
    const couts = essais.map((e) => e.coutUSD).filter((c) => typeof c === "number").sort((a, b) => a - b);
    return { nom: v.nom, etendue: couts.length ? `${couts[0].toFixed(2)} à ${couts[couts.length - 1].toFixed(2)} $` : "—", ...mesurer.coutParReussite(essais, avecJuge), essais, manquants: essais.reduce((n, e) => n + ((e.juge && e.juge.manquants) || 0), 0) };
  });
  const tableau = ["| variante | réussites | coût par réussite | coût d'un essai | critères sans pièce |", "|---|---|---|---|---|", ...bilan.map((b) => `| ${b.nom} | ${b.reussites}/${b.essais.length} | ${USD(b.parReussite)} | ${b.etendue} | ${avecJuge ? b.manquants : "—"} |`)].join("\n");
  if (!suite.regle) return { ligne: "conclusion: aucune règle, mesures seules", raisons: [], tableau };
  const { temoin } = suite.regle;
  const t = bilan.find((b) => b.nom === temoin);
  const douteux = bilan.flatMap((b) => b.essais.filter((e) => e.etat === "invalide" || e.etat === "preparation" || e.coutUSD === null || (avecJuge && e.aJuger && e.etat === "termine" && !e.juge)).map((e) => `${b.nom} ${e.cas} : ${e.etat === "termine" ? "coût ou jugement absent" : `${e.etat}, coût incomplet`}`));
  if (douteux.length || new Set(bilan.map((b) => b.essais.length)).size > 1) return { ligne: "conclusion: pas de conclusion", raisons: [...(douteux.length ? douteux : ["des essais manquent"]), "relancer la suite avec --reprendre"], tableau };
  const raisons = [];
  const candidates = [];
  let incertaine = false;
  for (const b of bilan.filter((x) => x.nom !== temoin)) {
    if (b.reussites < t.reussites) raisons.push(`${b.nom} : ${b.reussites} réussites contre ${t.reussites} pour ${temoin}`);
    else if (b.parReussite === null || (t.parReussite !== null && b.parReussite >= t.parReussite)) raisons.push(`${b.nom} : coût par réussite ${USD(b.parReussite)} contre ${USD(t.parReussite)}`);
    else {
      const gagnees = b.essais.filter((e, i) => e.coutUSD < t.essais[i].coutUSD).length;
      const baisse = t.parReussite === null ? "" : ` (−${((1 - b.parReussite / t.parReussite) * 100).toFixed(1)} %)`;
      raisons.push(`${b.nom} : ${USD(b.parReussite)} par réussite contre ${USD(t.parReussite)}${baisse}, moins cher dans ${gagnees} paires sur ${b.essais.length}`);
      if (gagnees * 2 > b.essais.length) candidates.push(b);
      else incertaine = true;
    }
  }
  candidates.sort((a, b) => a.parReussite - b.parReussite);
  if (candidates.length) return { ligne: `conclusion: adopter ${candidates[0].nom}`, raisons, tableau };
  return incertaine ? { ligne: "conclusion: pas de conclusion", raisons: [...raisons, "quelques essais font toute la baisse : ajouter des essais"], tableau } : { ligne: `conclusion: garder ${temoin}`, raisons, tableau };
}

const lireJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const essaiDe = (sortie, t) => path.join(sortie, t.variante, "essais", `${t.cas}-${t.n}.json`);

/** Un essai, dans son propre processus (les essais se lancent alors en parallèle) : écrit essais/<cas>-<n>.json. */
function essayer({ sortie, copie, variante, cas, n }) {
  const dossierCas = path.join(copie, "outils", "evals", "cas");
  const env = { ...process.env, MODELE_PARENT: variante.commandes };
  delete env.MODELES_AGENTS;
  delete env.PACK;
  if (direct.demandePack(path.join(dossierCas, cas))) env.PACK = "next";
  const dossier = path.join(sortie, variante.nom);
  let essai;
  for (let i = 0; i < 2; i++) {
    essai = direct.essayer(direct.lireCas(path.join(dossierCas, cas)), n, { essai: copie, env, sortie: dossier });
    // Près d'un gigaoctet par projet Next : la trace et les pièces, gardées dans le rapport, suffisent pour le rejuger.
    fs.rmSync(essai.projet, { recursive: true, force: true });
    delete essai.projet;
    const ecarts = essai.etat === "preparation" ? [] : ecartsModeles(modelesVus(fs.readFileSync(essai.trace, "utf8")), variante);
    if (!ecarts.length) break;
    Object.assign(essai, { etat: "invalide", ecarts });
  }
  essai.trace = path.basename(essai.trace);
  fs.mkdirSync(path.join(dossier, "essais"), { recursive: true });
  fs.writeFileSync(essaiDe(sortie, { variante: variante.nom, cas, n }), JSON.stringify(essai));
}

/** Lance `nombre` processus à la fois sur la liste de travaux. */
async function enParallele(travaux, nombre, lancerUn) {
  const file = [...travaux];
  const suivant = async () => {
    for (let t = file.shift(); t; t = file.shift()) await lancerUn(t);
  };
  await Promise.all(Array.from({ length: nombre }, suivant));
}

async function lancer(args, { depot, dossierSuites = path.join(__dirname, "suites"), resultats }) {
  const option = (nom) => (args.includes(nom) ? args[args.indexOf(nom) + 1] : null);
  const reprise = option("--reprendre");
  const nom = option("--suite");
  const paralleles = Number(option("--paralleles") || 1);
  if (!NOM.test(nom || "") || !fs.existsSync(path.join(dossierSuites, `${nom}.json`))) throw new Error(`Suite inconnue « ${nom} ». Suites : ${fs.readdirSync(dossierSuites).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).join(", ")}`);
  if (!Number.isInteger(paralleles) || paralleles < 1 || paralleles > PARALLELES_MAX) throw new Error(`--paralleles : 1 à ${PARALLELES_MAX}`);
  const suite = lireJson(path.join(dossierSuites, `${nom}.json`));
  const dossierCas = path.join(depot, "outils", "evals", "cas");
  const defauts = verifierSuite(suite, { depot, dossierCas });
  if (defauts.length) throw new Error(`Suite ${nom} refusée :\n${defauts.map((d) => `- ${d}`).join("\n")}`);

  const sortie = reprise ? path.resolve(reprise) : path.join(resultats, `suite-${nom}-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-suite-"));
  try {
    const cas = [...new Set(suite.cas.flatMap((m) => direct.choisirCas(dossierCas, m)))];
    const copies = {};
    const versions = {};
    for (const v of suite.variantes) {
      copies[v.nom] = preparerVariante(depot, v, path.join(temp, v.nom));
      const commit = git(depot, "rev-parse", "--short", v.ref === "local" ? "HEAD" : `${v.ref}^{commit}`).stdout.trim();
      versions[v.nom] = { ref: v.ref, commit, modifie: v.ref === "local" && Boolean(git(depot, "status", "--porcelain", "--", "plugins").stdout.trim()), empreinte: empreinte(copies[v.nom]) };
    }
    const etat = { nom, suite, cas, versions, claude: (spawnSync("claude", ["--version"], { encoding: "utf8" }).stdout || "").trim(), date: new Date().toISOString() };
    if (reprise) {
      const avant = lireJson(path.join(sortie, "suite.json"));
      const memes = (e) => JSON.stringify([e.suite, e.cas, e.claude, Object.values(e.versions).map((v) => v.empreinte)]);
      if (memes(avant) !== memes(etat)) throw new Error("La suite, les plugins, les cas ou Claude Code ont changé depuis cette série : la relancer en entier, sans --reprendre.");
    } else {
      fs.mkdirSync(sortie, { recursive: true });
      fs.writeFileSync(path.join(sortie, "suite.json"), JSON.stringify(etat, null, 2) + "\n");
    }
    const tous = ordre(cas, suite.variantes, suite.essais);
    // Refaits à la reprise : les essais absents, et ceux qui ne disent rien de la variante.
    const fini = (t) => fs.existsSync(essaiDe(sortie, t)) && !["preparation", "invalide", "sans-resultat", "signal", "claude-erreur"].includes(lireJson(essaiDe(sortie, t)).etat);
    const aFaire = tous.filter((t) => !fini(t));
    console.log(`Suite ${nom} : ${aFaire.length} essais à lancer sur ${tous.length}, ${paralleles} à la fois.\nDossier : ${path.relative(depot, sortie)}`);
    let faits = 0;
    await enParallele(aFaire, paralleles, (t) => new Promise((ok) => {
      const travail = { sortie, copie: copies[t.variante], variante: suite.variantes.find((v) => v.nom === t.variante), cas: t.cas, n: t.n };
      // Le lanceur de la copie, pas celui du dépôt : la suite ne bouge pas si le dépôt change en cours de route.
      const e = spawn(process.execPath, [path.join(copies[t.variante], "outils", "evals", "suites.js"), "--essai", JSON.stringify(travail)], { stdio: ["ignore", "ignore", "inherit"], windowsHide: true });
      e.on("close", () => {
        const r = fs.existsSync(essaiDe(sortie, t)) ? lireJson(essaiDe(sortie, t)) : { etat: "sans-resultat" };
        console.log(`${++faits}/${aFaire.length} · ${t.variante} · ${t.cas} essai ${t.n} : ${r.etat}${r.notes && r.notes.score !== null ? ` · score ${r.notes.score.toFixed(2)}` : ""}${r.ecarts ? ` · ${r.ecarts.join(", ")}` : ""}`);
        ok();
      });
    }));

    const mesures = {};
    for (const v of suite.variantes) {
      const dossier = path.join(sortie, v.nom);
      const bilan = cas.map((c) => ({ cas: c, essais: tous.filter((t) => t.variante === v.nom && t.cas === c && fs.existsSync(essaiDe(sortie, t))).sort((a, b) => a.n - b.n).map((t) => { const e = lireJson(essaiDe(sortie, t)); return { ...e, trace: path.join(dossier, e.trace) }; }) }));
      direct.ecrireRapport(dossier, bilan, `parent=${v.commandes}${Object.entries(v.agents || {}).map(([a, m]) => `,${a}=${m}`).join("")}`);
      if (suite.juger) for (const l of await require("./juger").jugerDossier(dossier, { dossierCas: path.join(copies[v.nom], "outils", "evals", "cas"), ...(suite.modeleJuge ? { modele: suite.modeleJuge } : {}) })) console.log(`${v.nom} · ${l}`);
      mesures[v.nom] = mesurer.lireResultats(dossier);
    }
    const c = conclure(suite, mesures);
    const texte = [`# ${suite.question}`, "", `Suite \`${nom}\` · ${etat.date.slice(0, 10)} · Claude Code ${etat.claude} · ${suite.essais} essais par cas`, "", c.tableau, "", ...c.raisons.map((r) => `- ${r}`), "", c.ligne, ""].join("\n");
    fs.writeFileSync(path.join(sortie, "conclusion.md"), texte);
    console.log(`\n${texte}`);
    return 0;
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

module.exports = { verifierSuite, ordre, changerModele, preparerVariante, empreinte, modelesVus, ecartsModeles, conclure, lancer };

if (require.main === module) {
  if (process.argv[2] === "--essai") essayer(JSON.parse(process.argv[3]));
  else {
    console.error("Usage : node outils/evals/lancer.js --suite <nom> [--paralleles <n>] [--reprendre <dossier>]");
    process.exitCode = 1;
  }
}
