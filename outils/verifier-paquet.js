#!/usr/bin/env node
// Essai du paquet npm `pulseia` comme une personne l'installe, sans compte d'outil d'IA (CI : Ubuntu et Windows).
//
//   node outils/verifier-paquet.js [--garder]
//
// 1. `npm pack` depuis cli/ (le prepack copie les plugins) : contenu attendu (outils, relais, plugins, garde-fous),
//    aucun test des plugins, versions du paquet et des plugins embarqués identiques à celles du dépôt.
// 2. Installation du paquet dans un dossier temporaire (`npm install -g --prefix`), avec un dossier personnel
//    temporaire qui contient déjà des hooks de la personne (~/.codex/hooks.json, ~/.cursor/hooks.json).
// 3. `pulseia installer` pour les quatre outils, pack Next et garde-fous ; puis :
//    - `pulse-aidd contexte status` répond par le relais ;
//    - `pulseia hook <outil> <événement>`, un contrat par outil, refuse `git push --force` ;
//    - au début d'une session, chaque outil reçoit le rappel du travail en cours ;
//    - `pulseia etat` répond ;
//    - `pulse-aidd overview` range la visite d'un projet d'essai dans son dossier Git, sans chemin du poste dans sa sortie ;
//    - `pulseia desinstaller` retire les fichiers du registre et garde les hooks de la personne.
// Chaque écart est nommé ; code 1 au premier écart d'une étape (les étapes suivantes n'ont plus de sens), 0 sinon.
// Le dossier temporaire est retiré, sauf --garder ou échec.
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const DEPOT = path.join(__dirname, "..");
const CLI = path.join(DEPOT, "cli");
const WINDOWS = process.platform === "win32";
const garder = process.argv.includes("--garder");
// Chemin réel : Git rend toujours celui-là, jamais un nom court de Windows (RUNNER~1).
const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "pulseia-paquet-")));
const maison = path.join(base, "maison");
const prefixe = path.join(base, "prefixe");
fs.mkdirSync(maison);
fs.mkdirSync(prefixe);

const ecarts = [];
const etape = (titre) => console.log(`\n== ${titre}`);
const ok = (texte) => console.log(`✅ ${texte}`);
const ecart = (texte) => (ecarts.push(texte), console.log(`❌ ${texte}`));
const lireJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

/** Une commande ; sous Windows, npm et les lanceurs .cmd passent par le shell, en une seule chaîne (DEP0190). */
function lancer(commande, args, options = {}) {
  const parShell = WINDOWS && /^(npm|pulseia|pulse-aidd)$/.test(commande);
  const r = parShell
    ? spawnSync([commande, ...args.map((a) => (/[\s"]/.test(a) ? `"${a}"` : a))].join(" "), { shell: true, encoding: "utf8", ...options })
    : spawnSync(commande, args, { encoding: "utf8", ...options });
  return { code: r.status, stdout: r.stdout || "", sortie: `${r.stdout || ""}${r.stderr || ""}` };
}

function environnement() {
  const env = { ...process.env, HOME: maison, USERPROFILE: maison, PULSEIA_MAISON: maison };
  for (const v of ["PULSE_OUTIL", "CODEX_HOME", "COPILOT_HOME", "XDG_CONFIG_HOME", "PULSE_GARDE_OFF", "PULSE_GARDE_COMMANDES_OFF"]) delete env[v];
  const cle = Object.keys(env).find((k) => k.toUpperCase() === "PATH") || "PATH";
  const bin = WINDOWS ? prefixe : path.join(prefixe, "bin");
  // Les plugins Pulse installés sur la machine (Claude Code) restent hors du PATH de l'essai.
  const autres = (env[cle] || "").split(path.delimiter).filter((d) => d && !fs.existsSync(path.join(d, "pulse-aidd.cmd")) && !fs.existsSync(path.join(d, "pulse-pile-next")));
  env[cle] = [bin, ...autres].join(path.delimiter);
  return env;
}

function finir() {
  if (ecarts.length) {
    console.log(`\n${ecarts.length} écart(s). Dossier gardé pour l'examen : ${base}`);
    process.exit(1);
  }
  if (!garder) fs.rmSync(base, { recursive: true, force: true });
  else console.log(`\nDossier gardé : ${base}`);
  console.log("\n✅ Paquet vérifié : contenu, installation, relais, garde-fous, visite, désinstallation.");
  process.exit(0);
}
const arreterSiEcart = () => ecarts.length && finir();

// ---------------------------------------------------------------- 1. Contenu du paquet

etape("Contenu du paquet (npm pack)");
const pack = lancer("npm", ["pack", "--json", "--pack-destination", base], { cwd: CLI });
let archive = null;
let fichiers = [];
try {
  // npm 10 : un tableau ; npm 11 : un objet indexé par nom de paquet. Le prepack écrit une ligne avant le JSON.
  const json = JSON.parse(pack.stdout.slice(pack.stdout.search(/^[[{]/m)));
  const infos = Array.isArray(json) ? json[0] : Object.values(json)[0];
  archive = path.join(base, infos.filename);
  fichiers = infos.files.map((f) => f.path.replace(/\\/g, "/"));
} catch {
  ecart(`npm pack a échoué (code ${pack.code}) : ${pack.sortie.trim().split("\n").slice(-5).join(" | ")}`);
  finir();
}
const ATTENDUS = [
  "bin/pulseia.js",
  "bin/pulse-aidd.js",
  "lib/cli.js",
  "lib/gardes.js",
  "lib/modeles/opencode-garde-fous.mjs",
  "contenu/pulse-vibe/.claude-plugin/plugin.json",
  "contenu/pulse-vibe/bin/pulse-aidd",
  "contenu/pulse-vibe/scripts/garde.js",
  "contenu/pulse-vibe/scripts/fin-de-tour.js",
  "contenu/pulse-vibe/skills/spirc/SKILL.md",
  "contenu/pulse-vibe-next/.claude-plugin/plugin.json",
  "contenu/pulse-vibe-next/bin/pulse-pile-next",
  "contenu/pulse-vibe-next/scripts/garde.js",
];
for (const f of ATTENDUS) if (!fichiers.includes(f)) ecart(`fichier absent du paquet : ${f}`);
const testsPlugins = fichiers.filter((f) => /^contenu\/[^/]+\/tests\//.test(f));
if (testsPlugins.length) ecart(`tests des plugins embarqués : ${testsPlugins.slice(0, 3).join(", ")}${testsPlugins.length > 3 ? "…" : ""}`);
const versionCli = lireJson(path.join(CLI, "package.json")).version;
if (!archive || !path.basename(archive).includes(versionCli)) ecart(`archive ${path.basename(archive || "?")} : la version ${versionCli} de cli/package.json est attendue`);
for (const plugin of ["pulse-vibe", "pulse-vibe-next"]) {
  const depot = lireJson(path.join(DEPOT, "plugins", plugin, ".claude-plugin", "plugin.json")).version;
  const copie = path.join(CLI, "contenu", plugin, ".claude-plugin", "plugin.json");
  const embarque = fs.existsSync(copie) ? lireJson(copie).version : "absent";
  if (embarque !== depot) ecart(`version de ${plugin} embarquée : ${embarque}, dépôt : ${depot}`);
}
if (!ecarts.length) ok(`${fichiers.length} fichiers, versions ${versionCli} (paquet) alignées sur le dépôt`);
arreterSiEcart();

// ---------------------------------------------------------------- 2. Installation

etape("Installation dans un dossier temporaire");
const env = environnement();
const install = lancer("npm", ["install", "-g", "--prefix", prefixe, archive], { env });
if (install.code !== 0) ecart(`npm install -g a échoué : ${install.sortie.trim().split("\n").slice(-5).join(" | ")}`);
arreterSiEcart();
const TEMOINS = {
  [path.join(maison, ".codex", "hooks.json")]: { hooks: { Stop: [{ hooks: [{ type: "command", command: "mon-script-codex" }] }] } },
  [path.join(maison, ".cursor", "hooks.json")]: { version: 1, hooks: { stop: [{ command: "mon-script-cursor" }] } },
};
for (const [f, contenu] of Object.entries(TEMOINS)) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(contenu, null, 2));
}
const installation = lancer("pulseia", ["installer", "--oui", "--sans-global", "--outil", "codex,cursor,opencode,copilot", "--pack", "next", "--gardes"], { env, cwd: maison });
if (installation.code !== 0) ecart(`pulseia installer a échoué (code ${installation.code}) : ${installation.sortie.trim().split("\n").slice(-5).join(" | ")}`);
else ok("pulseia installer : quatre outils, pack Next, garde-fous");
for (const f of Object.keys(TEMOINS)) {
  const texte = fs.readFileSync(f, "utf8");
  if (!/mon-script-/.test(texte)) ecart(`hook de la personne perdu à l'installation : ${f}`);
  if (!/pulseia hook/.test(texte)) ecart(`garde-fous de Pulse absents de ${f}`);
}
arreterSiEcart();

// ---------------------------------------------------------------- 3. Relais, garde-fous, état

etape("Relais pulse-aidd, garde-fous, état");
const projet = path.join(base, "projet");
fs.mkdirSync(projet);
const nouveau = lancer("node", [path.join(prefixe, ...(WINDOWS ? [] : ["lib"]), "node_modules", "pulseia", "contenu", "pulse-vibe", "skills", "init", "scripts", "nouveau-projet.js"), "Essai", "--oui"], { env: { ...env, PULSE_OUTIL: "" }, cwd: projet });
const dossierProjet = path.join(projet, "essai");
if (nouveau.code !== 0 || !fs.existsSync(dossierProjet)) ecart(`projet d'essai non créé : ${nouveau.sortie.trim().split("\n").slice(-3).join(" | ")}`);
arreterSiEcart();

const relais = lancer("pulse-aidd", ["contexte", "status"], { env, cwd: dossierProjet });
if (relais.code !== 0 || relais.sortie.trim().length < 200) ecart(`pulse-aidd contexte status ne répond pas (code ${relais.code}) : ${relais.sortie.trim().slice(0, 200)}`);
else ok(`pulse-aidd contexte status : ${relais.sortie.length} caractères`);

const commande = "git push --force origin main";
const CONTRATS = {
  codex: ["PreToolUse", { session_id: "s", cwd: dossierProjet, tool_name: "Bash", tool_input: { command: commande } }, (r) => r.hookSpecificOutput && r.hookSpecificOutput.permissionDecision === "deny"],
  cursor: ["beforeShellExecution", { conversation_id: "c", cwd: dossierProjet, command: commande }, (r) => ["deny", "ask"].includes(r.permission)],
  copilot: ["PreToolUse", { session_id: "p", cwd: dossierProjet, tool_name: "Bash", tool_input: { command: commande } }, (r) => ["deny", "ask"].includes(r.permissionDecision)],
};
/** pulseia hook <outil> <événement>, par le pulseia installé : { code, reponse } (réponse lue en JSON). */
function appelHook(outil, evenement, entree) {
  const r = spawnSync(WINDOWS ? `pulseia hook ${outil} ${evenement}` : "pulseia", WINDOWS ? [] : ["hook", outil, evenement], { shell: WINDOWS, input: JSON.stringify(entree), encoding: "utf8", env });
  try {
    return { code: r.status, reponse: r.stdout ? JSON.parse(r.stdout) : {} };
  } catch {
    return { code: r.status, reponse: { illisible: r.stdout } };
  }
}
for (const [outil, [evenement, entree, refuse]] of Object.entries(CONTRATS)) {
  const { code, reponse } = appelHook(outil, evenement, entree);
  if (code !== 0 || !refuse(reponse)) ecart(`garde-fou ${outil} ${evenement} : « ${commande} » non refusé (code ${code}) : ${JSON.stringify(reponse).slice(0, 200)}`);
  else ok(`garde-fou ${outil} ${evenement} : « ${commande} » refusé`);
}

// Début de session : le travail en cours revient à l'agent, dans le format de chaque outil.
fs.mkdirSync(path.join(dossierProjet, "aidd_docs", "tasks"), { recursive: true });
fs.writeFileSync(path.join(dossierProjet, "aidd_docs", "tasks", "in-progress.md"), "Décision en attente : essai du paquet.\n");
const DEBUTS = {
  codex: ["SessionStart", { session_id: "s", cwd: dossierProjet, source: "startup" }, (r) => r.hookSpecificOutput && r.hookSpecificOutput.additionalContext],
  cursor: ["sessionStart", { conversation_id: "c", workspace_roots: [dossierProjet] }, (r) => r.additional_context],
  copilot: ["SessionStart", { sessionId: "p", cwd: dossierProjet, source: "new" }, (r) => r.additionalContext],
  opencode: ["session.created", { sessionID: "o", cwd: dossierProjet }, (r) => r.contexte],
};
for (const [outil, [evenement, entree, texte]] of Object.entries(DEBUTS)) {
  const { code, reponse } = appelHook(outil, evenement, entree);
  if (code !== 0 || !/essai du paquet/.test(texte(reponse) || "")) ecart(`début de session ${outil} ${evenement} : travail en cours absent (code ${code}) : ${JSON.stringify(reponse).slice(0, 200)}`);
  else ok(`début de session ${outil} : travail en cours rappelé`);
}
const opencode = path.join(maison, ".config", "opencode", "plugins");
if (!fs.existsSync(opencode) || !fs.readdirSync(opencode).some((f) => /pulse/i.test(f))) ecart(`plugin OpenCode des garde-fous absent de ${opencode}`);

const etat = lancer("pulseia", ["etat"], { env, cwd: maison });
if (!/Installé pour : .*Codex/.test(etat.sortie) || !/Garde-fous pour OpenAI Codex : posés/.test(etat.sortie)) ecart(`pulseia etat : réponse inattendue : ${etat.sortie.trim().split("\n").slice(0, 12).join(" | ")}`);
else ok("pulseia etat : outils équipés et garde-fous posés");
arreterSiEcart();

// ---------------------------------------------------------------- 4. Visite de l'application (/pulse-overview)

etape("Visite de l'application (pulse-aidd overview)");
const projetVisite = path.join(base, "visite");
fs.cpSync(path.join(DEPOT, "plugins", "pulse-vibe", "tests", "fixtures", "overview", "documente-sans-code"), projetVisite, { recursive: true });
lancer("git", ["init", "-q"], { cwd: projetVisite });
const visite = lancer("pulse-aidd", ["overview"], { env, cwd: projetVisite });
const lignePage = /^Page de la visite : (.+)$/m.exec(visite.sortie);
const pageVisite = lignePage && lignePage[1].trim();
if (visite.code !== 0 || !pageVisite) ecart(`pulse-aidd overview ne répond pas (code ${visite.code}) : ${visite.sortie.trim().split("\n").slice(-3).join(" | ")}`);
else {
  const dossierVisite = path.dirname(pageVisite);
  const manquants = ["index.html", path.join("donnees", "donnees.js")].filter((f) => !fs.existsSync(path.join(dossierVisite, f)));
  if (manquants.length) ecart(`visite incomplète, absents : ${manquants.join(", ")}`);
  const dansGit = path.resolve(dossierVisite).startsWith(path.resolve(projetVisite, ".git"));
  if (!dansGit) ecart(`visite rangée hors du dossier Git : ${dossierVisite}`);
  const autres = visite.sortie.split("\n").filter((l) => !l.startsWith("Page de la visite : ") && (l.includes(base) || /[A-Za-z]:\\|\/home\/|\/Users\//.test(l)));
  if (autres.length) ecart(`chemin du poste dans la sortie de pulse-aidd overview : ${autres[0]}`);
  if (!manquants.length && dansGit && !autres.length) ok("pulse-aidd overview : page et données rangées dans le dossier Git, sortie sans chemin du poste");
}
arreterSiEcart();

// ---------------------------------------------------------------- 5. Désinstallation

etape("Désinstallation");
const registre = path.join(maison, ".pulseia", "installation.json");
const poses = fs.existsSync(registre) ? Object.keys(lireJson(registre).fichiers || {}) : [];
const retrait = lancer("pulseia", ["desinstaller"], { env, cwd: maison });
if (retrait.code !== 0) ecart(`pulseia desinstaller a échoué : ${retrait.sortie.trim().split("\n").slice(-5).join(" | ")}`);
// Les fichiers partagés avec la personne (hooks fusionnés) restent, sans les entrées de Pulse : contrôlés plus bas.
const partages = Object.keys(TEMOINS).map((f) => path.resolve(f));
const restes = poses.map((f) => path.resolve(path.isAbsolute(f) ? f : path.join(maison, f))).filter((f) => !partages.includes(f) && fs.existsSync(f));
if (restes.length) ecart(`${restes.length} fichier(s) du registre encore présents, dont ${restes[0]}`);
for (const f of Object.keys(TEMOINS)) {
  const texte = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
  if (!/mon-script-/.test(texte)) ecart(`hook de la personne perdu à la désinstallation : ${f}`);
  if (/pulseia hook/.test(texte)) ecart(`garde-fous de Pulse restés dans ${f}`);
}
if (!ecarts.length) ok(`${poses.length} fichiers retirés, hooks de la personne intacts`);
finir();
