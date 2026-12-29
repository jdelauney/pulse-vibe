// Exécution isolée avec la session ChatGPT du CLI Codex. Les traces restent au format JSONL natif.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { Commande } = require("../../cli/lib/plan");
const { lireAgents } = require("../../cli/lib/agents");
const { cible } = require("../../cli/lib/cibles");
const { reecrire } = require("../../cli/lib/textes");

function environnement(env) {
  const resultat = { ...env };
  for (const cle of ["CODEX_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"]) delete resultat[cle];
  if (process.platform === "win32") {
    // Git Bash prépare et contrôle les projets, même si bash.exe désigne WSL.
    resultat.PATH = env.PATH || env.Path || "";
    delete resultat.Path;
    const git = resultat.PATH.split(path.delimiter).map((d) => path.resolve(d, "../bin")).find((d) => fs.existsSync(path.join(d, "bash.exe")) && fs.existsSync(path.join(d, "git.exe")));
    if (git) resultat.PATH = git + path.delimiter + resultat.PATH;
  }
  return resultat;
}

function verifierConnexion(env, lancer = spawnSync) {
  const statut = lancer("codex", ["login", "status"], { env, encoding: "utf8", timeout: 15000 });
  if (statut.status !== 0 || !/^logged in using ChatGPT\b/im.test([statut.stdout, statut.stderr].join("\n"))) {
    throw new Error("Codex nécessite une session ChatGPT. Installer le CLI Codex, lancer codex login puis vérifier codex login status.");
  }
}

function preparer(projet, depot, prompt, env = {}) {
  const coeur = path.join(depot, "plugins", "pulse-vibe");
  const codex = cible("codex");
  const demande = /^\/pulse:([a-z0-9-]+)\b/.exec(prompt);
  const dossier = path.join(coeur, "skills");
  const noms = fs.readdirSync(dossier).filter((nom) => fs.existsSync(path.join(dossier, nom, "SKILL.md")));
  if (demande && !noms.includes(demande[1])) throw new Error("Commande Pulse inconnue : " + demande[1]);
  const ecrire = (fichier, contenu) => {
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.writeFileSync(fichier, contenu, { flag: "wx" });
  };
  for (const nom of noms) {
    const commande = new Commande(nom, path.join(dossier, nom));
    const racine = path.join(projet, ".agents", "skills", "pulse-" + nom);
    for (const f of [...commande.fichiersSkill(), ...codex.fichiersCommande(commande)]) {
      ecrire(path.join(racine, path.relative(commande.dossierSkill, f.chemin)), f.contenu);
    }
  }
  for (const agent of lireAgents(coeur)) {
    for (const f of codex.fichiersAgent(agent)) ecrire(path.join(projet, ".codex", "agents", path.basename(f.chemin)), f.contenu);
  }
  const claude = path.join(projet, "CLAUDE.md");
  const ajouterGuide = fs.existsSync(claude) && !fs.existsSync(path.join(projet, "AGENTS.md"));
  if (ajouterGuide) {
    ecrire(path.join(projet, "AGENTS.md"), "Lire CLAUDE.md et suivre ses instructions.\n");
  }
  // Ces fichiers du banc ne doivent pas figurer dans les scénarios de commit.
  const exclusion = path.join(projet, ".git", "info", "exclude");
  if (fs.existsSync(exclusion)) {
    fs.appendFileSync(exclusion, "\n/.agents/skills/pulse-*/\n/.codex/agents/pulse-*.toml\n" + (ajouterGuide ? "/AGENTS.md\n" : ""));
  }
  const instruction = "Répondre en français et vouvoyer la personne. Garder les libellés français des modèles. ";
  if (!demande) return instruction + "\n" + reecrire(prompt);
  const relatif = ".agents/skills/pulse-" + demande[1] + "/SKILL.md";
  if (env.PULSE_CODEX_PRECHARGER === "1") {
    const skill = fs.readFileSync(path.join(projet, relatif), "utf8");
    const commande = /`(pulse-[a-z0-9-]+) contexte ([a-z0-9-]+)`/.exec(skill);
    if (!commande || commande[2] !== demande[1]) throw new Error("Contexte de commande introuvable ou incohérent : " + relatif);
    const outil = path.join(coeur, "bin", commande[1]);
    const chargement = spawnSync("bash", [outil, "contexte", demande[1]], {
      cwd: projet, env, encoding: "utf8", timeout: 30000, maxBuffer: 1 << 24,
    });
    if (chargement.status !== 0 || !chargement.stdout?.trim()) {
      throw new Error("Échec du contexte initial : " + commande[0]);
    }
    // La sortie entière remplace le premier appel du skill, y compris toutes ses parties.
    return [
      instruction + "Apply the local skill below to this request. Its full initial context is already included.",
      reecrire(prompt),
      "Keep all required checks. Reuse complete, current outputs in this conversation. Reload missing, truncated or changed material before acting. Run each additional command separately.",
      "=== " + relatif + " ===", skill,
      "=== " + commande[0] + " ===", chargement.stdout,
    ].join("\n");
  }
  return instruction + "Appliquer la commande de cette copie du projet en lisant " + relatif + " en entier.\n" + reecrire(prompt);
}

function argumentsExec(env) {
  const args = ["exec", "--json", "--ephemeral", "--sandbox", "workspace-write", "--web-search", "disabled"];
  if (env.MODELE_CODEX) args.push("--model", env.MODELE_CODEX);
  return [...args, "-"];
}

/** Interprète uniquement les événements observables. Un tour peut contenir plusieurs messages. */
function analyser(texte) {
  const appels = [];
  let reponse = "";
  let erreur = false;
  let termine = false;
  let usage = null;
  let mesureComplete = true;
  let tours = 0;
  const ids = new Set();
  let outils = 0;
  for (const ligne of texte.split("\n")) {
    if (!ligne.trim()) continue;
    const evenement = JSON.parse(ligne);
    const item = evenement.item;
    if (evenement.type === "turn.failed") erreur = true;
    if (evenement.type === "turn.started") {
      termine = false;
      reponse = "";
    }
    if (evenement.type === "turn.completed") {
      termine = true;
      tours++;
      const u = evenement.usage;
      if (u && Number.isFinite(u.input_tokens) && Number.isFinite(u.output_tokens)) {
        const cache = u.cached_input_tokens || 0;
        if (cache < 0 || cache > u.input_tokens) throw new Error("Cache incohérent dans la trace Codex.");
        usage = {
          entree: u.input_tokens - cache + (usage?.entree || 0),
          sortie: u.output_tokens + (usage?.sortie || 0),
          cacheLu: cache + (usage?.cacheLu || 0),
          cacheEcrit: u.cache_write_input_tokens == null || (tours > 1 && usage?.cacheEcrit == null)
            ? null : u.cache_write_input_tokens + (usage?.cacheEcrit || 0),
        };
      }
    }
    if (evenement.type === "turn.completed" && !Number.isFinite(evenement.usage?.input_tokens)) mesureComplete = false;
    if (evenement.type !== "item.completed" || !item || (item.id != null && ids.has(item.id))) continue;
    if (item.id != null) ids.add(item.id);
    if (["command_execution", "file_change", "mcp_tool_call", "collab_tool_call", "web_search"].includes(item.type)) outils++;
    const refuse = ["failed", "declined", "denied"].includes(item.status);
    if (item.type === "agent_message") reponse = item.text;
    if (item.type === "command_execution") {
      appels.push({ outil: "Bash", entree: JSON.stringify({ command: item.command }), refuse });
      // Sous Windows, Codex écrit souvent un document entier avec Set-Content et un here-string.
      const setContent = /(?:^| -Command ["']?)Set-Content\s+(?:-Encoding\s+utf8\s+)?-(?:LiteralPath|Path)\s+["']?([^"'\s]+)["']?\s+-Value\s+@['"]\r?\n([\s\S]*?)\r?\n['"]@["']?\s*$/i.exec(item.command);
      const writeAllText = /(?:^| -Command ["']?)\[(?:System\.)?IO\.File\]::WriteAllText\(\(Join-Path \$PWD ["']+([^"'\s]+)["']+\),\s*@['"]\r?\n([\s\S]*?)\r?\n['"]@,\s*\[(?:System\.)?Text\.UTF8Encoding\]::new\(["']*\$false\)\)["']?\s*$/i.exec(item.command);
      const ecrit = setContent || writeAllText;
      if (ecrit && !refuse && item.exit_code === 0) {
        appels.push({ outil: "Write", entree: JSON.stringify({ file_path: ecrit[1], content: ecrit[2] }), refuse: false });
      }
    }
    if (item.type === "file_change") {
      for (const f of item.changes || []) {
        const action = typeof f.kind === "string" ? f.kind : f.kind?.type;
        if (action === "add" || action === "update") {
          appels.push({ outil: action === "add" ? "Write" : "Edit", entree: JSON.stringify({ file_path: f.path }), refuse });
        }
      }
    }
    if (item.type === "collab_tool_call" && item.tool === "spawn_agent") {
      appels.push({ outil: "Agent", entree: JSON.stringify({ prompt: item.prompt }), refuse });
    }
  }
  return { appels, reponse, usage: mesureComplete ? usage : null, tours, outils, termine: termine && !erreur };
}

function executer(cas, depot, env, projet) {
  let prompt;
  try {
    prompt = preparer(projet, depot, cas.prompt, env);
  } catch (e) {
    console.error(e.message);
    return { stdout: "", etat: "preparation" };
  }
  const r = spawnSync("codex", argumentsExec(env), {
    input: prompt, cwd: projet, env, encoding: "utf8", timeout: cas.delai * 1000, maxBuffer: 1 << 28,
  });
  let etat = "codex-erreur";
  if (r.error?.code === "ETIMEDOUT") etat = "timeout";
  else if (r.signal) etat = "signal";
  else if (r.status === 0) {
    try {
      const trace = analyser(r.stdout);
      etat = trace.termine && trace.reponse ? "termine" : "sans-resultat";
    } catch {
      etat = "trace-invalide";
    }
  }
  if (etat !== "termine") console.error("Codex : " + (r.error?.message || etat) + ". Consulter la trace locale.");
  return { stdout: r.stdout, etat, prechargements: env.PULSE_CODEX_PRECHARGER === "1" && /^\/pulse:/.test(cas.prompt) ? 1 : 0 };
}

function estTrace(texte) {
  const debut = texte.trimStart().split("\n", 1)[0];
  try {
    return JSON.parse(debut).type === "thread.started";
  } catch {
    return false;
  }
}

function verifierOptions(args, env) {
  if (env.PLAFOND || env.MODELES_AGENTS || env.MODELE_PARENT) throw new Error("PLAFOND, MODELES_AGENTS et MODELE_PARENT concernent Claude. Pour Codex, utiliser --model.");
  if (!/^[1-9]\d*$/.test(env.RUNS || "1")) throw new Error("RUNS doit être un entier positif.");
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--ci") continue;
    if (args[i] !== "--case" || args.indexOf("--case") !== i || !args[i + 1] || args[i + 1].startsWith("-")) throw new Error("Usage : --codex [--case <motif>] [--model <nom>] [--ci]");
    i++;
  }
}

// Les juges IA sans preuve restent visibles, seuls les juges non critiques peuvent attendre.
function accepteCi(details) {
  return details.every((v) => v.reussi === true || (v.reussi === null && v.type === "llm" && !v.critique));
}

module.exports = { accepteCi, estTrace, verifierOptions, environnement, verifierConnexion, preparer, argumentsExec, analyser, executer };
