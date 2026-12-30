// Les règles d'écriture du dépôt (CLAUDE.md à la racine), vérifiées à chaque lancement des tests.
// Lancer : node --test plugins/pulse-vibe/tests/coherence.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const RACINE = path.join(__dirname, "..");
const DEPOT = path.join(RACINE, "..", "..");
const lire = (...p) => fs.readFileSync(path.join(...p), "utf8");
const lister = (dossier) => (fs.existsSync(dossier) ? fs.readdirSync(dossier) : []);

function fichiers(dossier, extension) {
  if (!fs.existsSync(dossier)) return [];
  const resultat = [];
  for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) resultat.push(...fichiers(chemin, extension));
    else if (e.name.endsWith(extension)) resultat.push(chemin);
  }
  return resultat;
}

// Tous les plugins du dépôt (le cœur seul s'il est installé hors du dépôt).
const DOSSIER_PLUGINS = path.join(DEPOT, "plugins");
const PLUGINS = fs.existsSync(DOSSIER_PLUGINS)
  ? lister(DOSSIER_PLUGINS).map((p) => path.join(DOSSIER_PLUGINS, p)).filter((p) => fs.existsSync(path.join(p, ".claude-plugin", "plugin.json")))
  : [RACINE];

// Tous les textes de consignes des plugins, et le mémo des commandes du dépôt.
const TEXTES = [
  ...PLUGINS.flatMap((p) => [...["skills", "agents", "references", "templates"].flatMap((d) => fichiers(path.join(p, d), ".md")), path.join(p, "README.md")]),
  path.join(DEPOT, "docs", "memo-commandes.md"),
]
  .filter((f) => fs.existsSync(f))
  .map((f) => ({ fichier: path.relative(DEPOT, f), texte: lire(f) }));

// Les commandes /pulse:* et les agents pulse:* sont ceux du cœur.
const SKILLS = new Set(lister(path.join(RACINE, "skills")));
const AGENTS = new Set(lister(path.join(RACINE, "agents")).map((f) => f.replace(/\.md$/, "")));
// Agents et skills de chaque plugin, pour les règles qui valent partout.
const AGENTS_PAR_PLUGIN = PLUGINS.flatMap((p) => lister(path.join(p, "agents")).filter((f) => f.endsWith(".md")).map((f) => path.join(p, "agents", f)));
const SKILLS_PAR_PLUGIN = PLUGINS.flatMap((p) => lister(path.join(p, "skills")).map((s) => path.join(p, "skills", s, "SKILL.md"))).filter((f) => fs.existsSync(f));
const OUTIL = lire(RACINE, "bin", "pulse-aidd");

// Sous-commandes de pulse-aidd : les étiquettes du dernier « case "$1" in ».
const dernierCase = OUTIL.slice(OUTIL.lastIndexOf('case "$1" in'));
const SOUS_COMMANDES = new Set([...dernierCase.matchAll(/^ {2}([a-z|-]+)\)/gm)].flatMap((m) => m[1].split("|")));
// Commandes connues de « contexte » : les étiquettes de la fonction contexte().
const corpsContexte = OUTIL.slice(OUTIL.indexOf("contexte() {"), OUTIL.indexOf("contexte_pack \"$1\""));
const CONTEXTES = new Set([...corpsContexte.matchAll(/^ {4}([a-z|-]+)\)/gm)].flatMap((m) => m[1].split("|")));

function citations(regex) {
  const trouvees = [];
  for (const { fichier, texte } of TEXTES) for (const m of texte.matchAll(regex)) trouvees.push({ fichier, valeur: m[1] });
  return trouvees;
}

const absentes = (liste, existe) => liste.filter((c) => !existe(c.valeur)).map((c) => `${c.fichier} : ${c.valeur}`);

test("chaque commande /pulse:<commande> citée existe", () => {
  // « xxx » : exemple fictif des modèles ; « express » : l'ancien nom de nouveau, accepté à la reprise (décision 2), et signe
  // d'un ancien CLAUDE.md à remettre à jour dans controles.md (relecture finale de la phase 9, R-m3).
  const ANCIEN_NOM = [path.join("plugins", "pulse-vibe", "skills", "nouveau", "SKILL.md"), path.join("plugins", "pulse-vibe", "skills", "init", "references", "controles.md")];
  const ancienNom = (c) => c.valeur === "express" && ANCIEN_NOM.includes(c.fichier);
  assert.deepStrictEqual(absentes(citations(/\/pulse:([a-z][a-z-]*)/g).filter((c) => !ancienNom(c)), (v) => SKILLS.has(v) || v === "xxx"), []);
});

test("chaque sous-commande pulse-aidd citée existe", () => {
  assert.ok(SOUS_COMMANDES.has("contexte") && SOUS_COMMANDES.has("piles"), "lecture des sous-commandes");
  assert.deepStrictEqual(absentes(citations(/pulse-aidd ([a-z][a-z-]*)/g), (v) => SOUS_COMMANDES.has(v)), []);
});

test("pulse-aidd contexte / etape : chaque commande citée est connue", () => {
  assert.ok(CONTEXTES.has("implement") && CONTEXTES.has("ui"), "lecture des commandes de contexte");
  assert.deepStrictEqual(absentes(citations(/pulse-aidd (?:contexte|etape) ([a-z][a-z-]*)/g), (v) => CONTEXTES.has(v)), []);
  // Chaque skill charge son propre contexte : sa commande doit être connue.
  for (const skill of SKILLS) {
    const m = lire(RACINE, "skills", skill, "SKILL.md").match(/!`pulse-aidd contexte ([a-z-]+)`/);
    if (m) assert.ok(CONTEXTES.has(m[1]), `skills/${skill} : contexte ${m[1]} inconnu`);
  }
});

test("pulse-aidd modele / reference / agent : chaque fichier cité existe", () => {
  assert.deepStrictEqual(absentes(citations(/pulse-aidd modele ([\w.-]+[\w])/g), (v) => fs.existsSync(path.join(RACINE, "templates", v)) || fs.existsSync(path.join(RACINE, "skills", v.split("/")[0], "assets", v.split("/").slice(1).join("/")))), []);
  assert.deepStrictEqual(absentes(citations(/pulse-aidd reference ([\w./-]+\.md)/g), (v) => fs.existsSync(path.join(RACINE, "references", v)) || fs.existsSync(path.join(RACINE, "skills", v.split("/")[0], "references", v.split("/").slice(1).join("/")))), []);
  assert.deepStrictEqual(absentes(citations(/pulse-aidd agent ([a-z][a-z-]*)/g), (v) => AGENTS.has(v)), []);
});

test("chaque agent pulse:<nom> cité existe", () => {
  assert.deepStrictEqual(absentes(citations(/(?<![\/\w-])pulse:([a-z][a-z-]*)/g), (v) => AGENTS.has(v) || SKILLS.has(v)), []);
});

test("agents : ni l'outil Skill, dont la liste de toutes les skills du poste charge le départ, ni PowerShell, que Bash remplace", () => {
  // Mesuré : 28 000 jetons au départ de l'implementer avec ces deux outils, 13 600 sans (32 000 caractères de skills listées).
  for (const fichier of AGENTS_PAR_PLUGIN) {
    const entete = lire(fichier).split(/^---$/m)[1];
    const liste = (cle) => ((entete.match(new RegExp(`^${cle}:\\s*(.*)$`, "m")) || [])[1] || "").split(",").map((x) => x.trim()).filter(Boolean);
    for (const outil of ["Skill", "PowerShell"]) {
      const disponible = liste("tools").length ? liste("tools").includes(outil) : !liste("disallowedTools").includes(outil);
      assert.ok(!disponible, `${path.relative(DEPOT, fichier)} : ${outil} à retirer (disallowedTools)`);
    }
  }
});

test("chaque agent déclare une liste fermée d'outils (tools), sans disallowedTools", () => {
  // Mesuré sur deux projets réels : un agent à disallowedTools hérite de tous les outils du poste (serveurs MCP compris)
  // et part de 32 000 à 50 000 jetons ; avec tools, de 11 000 à 16 000. Un serveur MCP absent du poste est ignoré
  // sans erreur (essai C0, Claude Code 2.1, 2026-12-22).
  const sans = AGENTS_PAR_PLUGIN.filter((f) => {
    const entete = lire(f).split(/^---$/m)[1] || "";
    return !/^tools:\s*\S/m.test(entete) || /^disallowedTools:/m.test(entete);
  });
  assert.deepStrictEqual(sans.map((f) => path.relative(DEPOT, f)), []);
});

test("un outil cité dans les consignes d'un agent lui est disponible", () => {
  const OUTILS = ["Read", "Write", "Edit", "MultiEdit", "NotebookEdit", "Bash", "Glob", "Grep", "Agent", "WebFetch", "WebSearch", "AskUserQuestion", "ToolSearch"];
  assert.ok(AGENTS_PAR_PLUGIN.length >= AGENTS.size && AGENTS.size > 0, "lecture des agents");
  const problemes = [];
  for (const fichier of AGENTS_PAR_PLUGIN) {
    const nom = path.relative(DEPOT, fichier);
    const [, entete, corps] = lire(fichier).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) || [];
    assert.ok(entete, `${nom} : en-tête absent`);
    const liste = (cle) => ((entete.match(new RegExp(`^${cle}:\\s*(.*)$`, "m")) || [])[1] || "").split(",").map((t) => t.trim()).filter(Boolean);
    const permis = liste("tools");
    const interdits = liste("disallowedTools");
    const disponible = (outil) => (permis.length ? permis.includes(outil) : !interdits.includes(outil));
    // « Read », « Write », « Edit » en tête de phrase ou de puce sont des verbes anglais, sauf suivis de « and Edit » ou « tool ».
    const sansVerbes = corps.replace(/((?:^|[.!?:]) *(?:[-*] +|\d+\. +)?(?:\*\*)?)(?:Read|Write|Edit)\b(?! (?:and (?:Read|Write|Edit)|tools?)\b)/gm, "$1");
    for (const outil of OUTILS) if (new RegExp(`\\b${outil}\\b`).test(sansVerbes) && !disponible(outil)) problemes.push(`${nom} : ${outil}`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("pulse-aidd reference <fichier>.md#<n> : un paragraphe qui existe, une fois", () => {
  const titres = (f) => fs.readFileSync(f, "utf8").replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, "").match(/^##+ .*$/gm) || [];
  let vus = 0;
  for (const f of ["agents", "references", "skills"].flatMap((d) => fichiers(path.join(RACINE, d), ".md"))) {
    for (const [, nom, n] of lire(f).matchAll(/([\w./-]+\.md)#(\d\w*)/g)) {
      const cible = [path.join(RACINE, "references", nom), path.join(RACINE, "skills", nom.split("/")[0], "references", nom.split("/").slice(1).join("/"))].find((c) => fs.existsSync(c));
      assert.ok(cible, `${path.relative(DEPOT, f)} : ${nom}`);
      assert.strictEqual(titres(cible).filter((t) => t.replace(/^#+ /, "").startsWith(`${n.replace(/bis$/, " bis")}. `)).length, 1, `${path.relative(DEPOT, f)} : ${nom}#${n}`);
      vus++;
    }
  }
  assert.ok(vus > 5, `${vus} renvois vus`);
});

test("aucune consigne ne cite pulse-aidd reference design/ (les références de design sont dans ui/)", () => {
  const fautifs = [...fichiers(path.join(RACINE, "skills"), "SKILL.md"), ...AGENTS_PAR_PLUGIN].filter((f) => /pulse-aidd reference design\//.test(lire(f))).map((f) => path.relative(DEPOT, f));
  assert.deepStrictEqual(fautifs, []);
});

test("agents : chaque commande pulse-aidd citée figure dans la phrase « Utiliser … seulement/uniquement … » de l'agent", () => {
  const problemes = [];
  for (const fichier of AGENTS_PAR_PLUGIN) {
    const corps = lire(fichier);
    const phrase = (corps.match(/^- (?:Utiliser (?:Bash seulement|uniquement des commandes en lecture)|Use (?:Bash only|only read commands))[^\n]*$/m) || [])[0];
    if (!phrase) continue;
    const reste = corps.replace(phrase, "");
    for (const m of reste.matchAll(/(?<!(?:par|by) `)pulse-aidd (pile (?:contexte|reference|recette)|[a-z][a-z-]*)/g)) {
      if (!phrase.includes("pulse-aidd " + m[1]) && !phrase.includes("pulse-aidd " + m[1].split(" ")[0] + " …")) problemes.push(path.relative(DEPOT, fichier) + " : pulse-aidd " + m[1]);
    }
  }
  assert.deepStrictEqual([...new Set(problemes)], []);
});

test("un agent qui doit corriger un fichier avec Edit a Edit dans tools (designer compris)", () => {
  const problemes = [];
  for (const fichier of AGENTS_PAR_PLUGIN) {
    const [, entete, corps] = lire(fichier).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) || [];
    const tools = ((entete.match(/^tools:\s*(.*)$/m) || [])[1] || "").split(",").map((x) => x.trim());
    if (/(?:corriger[^.\n]*avec|\bfix\b[^.\n]*with) Edit/.test(corps) && !tools.includes("Edit")) problemes.push(path.relative(DEPOT, fichier));
  }
  assert.deepStrictEqual(problemes, []);
  const designer = lire(RACINE, "agents", "designer.md");
  assert.ok(/^tools:.*\bEdit\b/m.test(designer) && /\bfix\b[^.\n]*with Edit/.test(designer), "designer : corrige avec Edit");
});

test("allowed-tools des skills : motifs précis, sans suppression, fusion de demande, envoi forcé ni configuration", () => {
  // Permis : l'abandon d'une fusion en conflit (git merge --abort).
  assert.ok(SKILLS_PAR_PLUGIN.length >= SKILLS.size && SKILLS.size > 0, "lecture des skills");
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const skill = path.relative(DEPOT, path.dirname(fichier));
    const entete = (lire(fichier).match(/^---\n([\s\S]*?)\n---/) || [])[1] || "";
    const ligne = (entete.match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
    for (const [, motif] of ligne.matchAll(/Bash\(([^)]*)\)/g)) {
      const refus =
        /^\*$|^git \*$|^rm\b|push.*(--force|\s-f\b|\+)|branch -D|reset --hard|\bclean\b|(gh pr|glab mr) merge/.test(motif) ||
        (/(^|\s)config\b/.test(motif) && !/^git config (--global )?user\.(name|email)( \*)?$/.test(motif));
      if (refus) problemes.push(`${skill} : Bash(${motif})`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("catalogue : chaque plugin listé a son manifeste, avec une version x.y.z", { skip: !fs.existsSync(path.join(DEPOT, ".claude-plugin", "marketplace.json")) }, () => {
  const catalogue = JSON.parse(lire(DEPOT, ".claude-plugin", "marketplace.json"));
  assert.ok(catalogue.plugins.length >= 1);
  for (const p of catalogue.plugins) {
    const manifeste = path.join(DEPOT, p.source, ".claude-plugin", "plugin.json");
    assert.ok(fs.existsSync(manifeste), `${p.name} : ${manifeste} absent`);
    const { version, name } = JSON.parse(fs.readFileSync(manifeste, "utf8"));
    assert.match(version || "", /^\d+\.\d+\.\d+$/, `${p.name} : version`);
    assert.ok(name, `${p.name} : nom`);
  }
});

test("chaque plugin du dépôt figure au catalogue", { skip: !fs.existsSync(path.join(DEPOT, ".claude-plugin", "marketplace.json")) }, () => {
  const sources = JSON.parse(lire(DEPOT, ".claude-plugin", "marketplace.json")).plugins.map((p) => path.resolve(DEPOT, p.source));
  assert.deepStrictEqual(PLUGINS.filter((p) => !sources.includes(path.resolve(p))).map((p) => path.relative(DEPOT, p)), []);
});

test("fins de ligne LF dans bin/, scripts/ et hooks/ de chaque plugin", () => {
  const crlf = PLUGINS.flatMap((p) => ["bin", "scripts", "hooks"].flatMap((d) => fichiers(path.join(p, d), "")))
    .filter((f) => lire(f).includes("\r\n"))
    .map((f) => path.relative(DEPOT, f));
  assert.deepStrictEqual(crlf, []);
});

test("en-têtes de sécurité : chaque en-tête de la checklist S12 est décrit dans security/entetes.md", () => {
  const s12 = lire(RACINE, "references", "checklist-securite.md").split("## S12")[1].split(/\n## S13|\n---/)[0];
  const entetes = lire(RACINE, "skills", "security", "references", "entetes.md");
  const noms = [...s12.matchAll(/\b[A-Z][a-zA-Z]*(?:-[A-Z][a-zA-Z]*)+\b/g)].map((m) => m[0]);
  assert.ok(noms.includes("Cross-Origin-Opener-Policy"), "S12 cite Cross-Origin-Opener-Policy");
  for (const nom of noms) assert.ok(entetes.includes(`| \`${nom}\` |`), `${nom} absent du tableau de entetes.md`);
  assert.ok(entetes.includes("browsing-topics=()"), "Permissions-Policy avec browsing-topics");
  assert.match(entetes, /prerender/, "règle nonce et pages prérendues");
  assert.match(entetes, /`preload`/, "règle preload");
  const rapide = lire(RACINE, "skills", "security", "references", "rapide.md");
  for (const nom of noms) assert.ok(rapide.includes(nom), `${nom} absent de security/rapide.md`);
});

test("chaque outil de bin/ a ses relais .ps1 (PowerShell) et .cmd (cmd), identiques d'un plugin à l'autre", () => {
  const relais = { ps1: new Set(), cmd: new Set() };
  for (const p of PLUGINS) {
    const bin = path.join(p, "bin");
    for (const f of lister(bin).filter((x) => !x.includes("."))) {
      for (const ext of ["ps1", "cmd"]) {
        const fichier = path.join(bin, `${f}.${ext}`);
        assert.ok(fs.existsSync(fichier), `${path.relative(DEPOT, fichier)} manquant`);
        relais[ext].add(lire(fichier));
      }
      const script = lire(bin, f);
      assert.match(script, /\nif \[ \$# -eq 0 \] && \[ -n "\$\{PULSE_RELAIS_ARGC:-\}" \]; then\n/, `${f} relit les arguments du relais .ps1, seulement sans argument`);
      assert.match(script, /\n {2}case "\$_n" in ''\|\*\[!0-9\]\*\|\?{5}\*\) _n=0 ;; esac/, `${f} vérifie le nombre d'arguments avant tout calcul`);
      assert.match(script, /\nunset "\$\{!PULSE_RELAIS_ARG@\}" PULSE_RELAIS_ARGC\n/, `${f} efface toujours les variables du relais`);
    }
  }
  assert.strictEqual(relais.ps1.size, 1, "les relais .ps1 diffèrent d'un outil à l'autre");
  assert.strictEqual(relais.cmd.size, 1, "les relais .cmd diffèrent d'un outil à l'autre");
  const [ps1] = relais.ps1;
  assert.match(ps1, /^[\x00-\x7F]*$/, "relais .ps1 en ASCII seulement (Windows PowerShell 5.1)");
  assert.match(ps1, /GetFileNameWithoutExtension\(\$PSCommandPath\)/, "le .ps1 lance le script bash de son propre nom");
  assert.doesNotMatch(ps1, /System32|WindowsApps/i, "jamais le bash de WSL");
  const [cmd] = relais.cmd;
  assert.match(cmd, /"%~dpn0" %\*/, "le .cmd lance le script bash de son propre nom");
  assert.doesNotMatch(cmd, /set "PULSE_BASH=bash"/, "jamais un bash pris au hasard dans le PATH (WSL)");
  assert.match(lire(RACINE, "references", "regles-communes.md"), /`\.ps1` relay/, "règle commune : le relais .ps1");
});

// ---------------------------------------------------------------- Autorisations d'avance des skills (allowed-tools)

// Motifs Bash de la ligne allowed-tools d'un SKILL.md.
function motifsBash(fichier) {
  const entete = (lire(fichier).match(/^---\n([\s\S]*?)\n---/) || [])[1] || "";
  const ligne = (entete.match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
  return [...ligne.matchAll(/Bash\(([^)]*)\)/g)].map((m) => m[1]);
}

// Règle de Claude Code (« * » remplace n'importe quel texte ; un « * » final précédé d'une espace couvre aussi la commande
// sans argument) et gestes sensibles, toujours par la demande d'autorisation : une seule source, scripts/skill.js,
// partagée avec pulse-aidd skill verifier (règle K4).
const { couvre, SENSIBLES, estSensible, verifier: verifierSkills } = require(path.join(RACINE, "scripts", "skill.js"));

// Une citation `pulse-aidd …` devient une commande d'essai : <x> → X ; […] retiré ; … → X.
const essai = (citation) => citation.replace(/<[^>]*>/g, "X").replace(/\[[^\]]*\]/g, "").replace(/…/g, "X").replace(/\s+/g, " ").trim();
const citationsOutil = (texte) => [...texte.matchAll(/`(pulse-aidd [^`]+)`/g)].map((m) => essai(m[1]));

test("allowed-tools : ni Bash(pulse-aidd *), ni sous-commande sensible autorisée d'avance", () => {
  const generer = SENSIBLES.find((c) => c.startsWith("pulse-aidd secrets generer"));
  assert.ok(couvre("pulse-aidd *", generer) && !couvre("pulse-aidd secrets inventaire *", generer), "règle de correspondance");
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const skill = path.relative(DEPOT, path.dirname(fichier));
    for (const motif of motifsBash(fichier)) {
      if (motif === "pulse-aidd *") problemes.push(`${skill} : Bash(pulse-aidd *)`);
      for (const commande of SENSIBLES) if (couvre(motif, commande)) problemes.push(`${skill} : Bash(${motif}) couvre « ${commande} »`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

// Règles communes : le noyau, puis les modules (tâches, relecture, réalisation) que « pulse-aidd contexte <commande> » affiche.
const MODULES_COMMUNES = { "Task rules": "regles-taches.md", "Review rules": "regles-relecture.md", "Implementation rules": "regles-realisation.md" };
const contextesCharges = new Map();
function contexteCharge(skill) { // le texte affiché par pulse-aidd contexte <skill>, sans pack de pile (cwd = racine du plugin)
  if (!contextesCharges.has(skill)) contextesCharges.set(skill, require("child_process").spawnSync("bash", ["bin/pulse-aidd", "contexte", skill], { cwd: RACINE, encoding: "utf8" }).stdout);
  return contextesCharges.get(skill);
}
const MODULES_COMMUNES_FICHIERS = Object.fromEntries(Object.values(MODULES_COMMUNES).map((f) => [f, true]));
const modulesCharges = (skill) => Object.entries(MODULES_COMMUNES).filter(([titre]) => contexteCharge(skill).includes(`===== ${titre} =====`)).map(([, fichier]) => fichier);

test("allowed-tools : chaque pulse-aidd cité par un skill, ou par une étape qu'il enchaîne, est autorisé d'avance", () => {
  assert.ok(couvre("pulse-aidd sonder *", "pulse-aidd sonder") && !couvre("pulse-aidd seo *", "pulse-aidd seobis") && couvre("pulse-aidd secrets inventaire*", "pulse-aidd secrets inventaire --json"), "règle de correspondance");
  const texteSkill = (s) => lire(RACINE, "skills", s, "SKILL.md");
  // Étapes enchaînées : chaque `pulse-aidd etape <commande>` nommée, de proche en proche.
  const enchainees = (depart) => {
    const vues = new Set([depart]);
    const aVoir = [depart];
    while (aVoir.length) {
      for (const c of citationsOutil(texteSkill(aVoir.pop()))) {
        const etape = (c.match(/^pulse-aidd etape ([a-z][a-z-]*)(?: --sans-(?:communes|noyau))?$/) || [])[1];
        if (etape && SKILLS.has(etape) && !vues.has(etape)) {
          vues.add(etape);
          aVoir.push(etape);
        }
      }
    }
    return [...vues];
  };
  const manquants = [];
  for (const skill of SKILLS) {
    const motifs = motifsBash(path.join(RACINE, "skills", skill, "SKILL.md"));
    const commandes = new Set(enchainees(skill).flatMap((s) => citationsOutil(s === skill ? texteSkill(s) : texteSkill(s).replace(/!`[^`\n]+`/g, "")))); // une étape enchaînée s'affiche sans ses injections
    for (const commande of commandes) {
      if (estSensible(commande)) continue; // passe par la demande d'autorisation : c'est voulu
      if (!motifs.some((m) => couvre(m, commande))) manquants.push(`skills/${skill} : ${commande}`);
    }
    // Les citations du noyau (outils cités pour toutes les commandes) sont contrôlées dans une tâche ultérieure ; les modules ne citent aucune commande pulse-aidd.
  }
  assert.deepStrictEqual([...new Set(manquants)], []);
});

test("étapes enchaînées : avec --sans-communes, les modules de l'étape sont déjà chargés par la commande qui l'enchaîne (sinon --sans-noyau, ou les modules lus à part)", () => {
  const sansEntete = (f) => lire(f).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  // Ce que la commande lit : son SKILL.md, et les références qu'elle nomme.
  const sources = (skill) => {
    const corps = sansEntete(path.join(RACINE, "skills", skill, "SKILL.md"));
    const textes = [corps];
    for (const m of corps.matchAll(/pulse-aidd reference ([\w./-]+\.md(?: [\w./-]+\.md)*)|references\/([\w./-]+\.md)/g)) for (const ref of (m[1] || m[2]).split(" ")) { // un appel accepte plusieurs chemins
      for (const chemin of [path.join(RACINE, "references", ref), path.join(RACINE, "skills", skill, "references", ref), path.join(RACINE, "skills", ...ref.split("/").slice(0, 1), "references", ...ref.split("/").slice(1))])
        if (fs.existsSync(chemin) && fs.statSync(chemin).isFile()) textes.push(sansEntete(chemin));
    }
    return textes.join("\n");
  };
  const problemes = [];
  let verifiees = 0;
  for (const parent of SKILLS) {
    const disponibles = new Set(modulesCharges(parent));
    const vues = new Set([parent]);
    const aVoir = [parent];
    while (aVoir.length) {
      const courant = aVoir.pop();
      // Un module lu à part (« pulse-aidd reference regles-taches.md ») est chargé comme s'il venait du contexte.
      for (const x of Object.values(MODULES_COMMUNES)) if (new RegExp(`pulse-aidd reference (?:[\\w./-]+\\.md )*${x.replace(".", "\\.")}`).test(sources(courant))) disponibles.add(x);
      for (const m of sources(courant).matchAll(/pulse-aidd etape ([a-z][a-z-]*) (--sans-communes|--sans-noyau)/g)) {
        const [, etape, option] = m;
        if (!SKILLS.has(etape)) continue;
        verifiees++;
        if (option === "--sans-communes") {
          const manque = modulesCharges(etape).filter((x) => !disponibles.has(x));
          if (manque.length) problemes.push(`${parent} → ${etape} (cité par ${courant}) : --sans-communes sans ${manque.join(", ")}`);
        } else for (const x of modulesCharges(etape)) disponibles.add(x);
        if (!vues.has(etape)) { vues.add(etape); aVoir.push(etape); }
      }
    }
  }
  assert.ok(verifiees > 40, "étapes enchaînées relevées : " + verifiees);
  assert.deepStrictEqual([...new Set(problemes)], []);
});

test("règles communes : chaque mention d'un module (règles de relecture, de réalisation, des tâches, mode découverte) vient d'une commande qui le charge", () => {
  // Mention -> module que la commande doit charger. « règles des tâches » : le module T.
  const MENTIONS = [[/règles de relecture|review rules/i, "regles-relecture.md"], [/règles de réalisation|mode découverte|implementation rules|discovery mode/i, "regles-realisation.md"], [/règles des tâches|task rules/i, "regles-taches.md"]];
  const sansEntete = (f) => lire(f).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  const problemes = [];
  let verifiees = 0;
  // Un SKILL.md : la commande elle-même charge le module.
  for (const skill of SKILLS) {
    const corps = sansEntete(path.join(RACINE, "skills", skill, "SKILL.md"));
    for (const [motif, module] of MENTIONS)
      if (motif.test(corps)) {
        verifiees++;
        // Chargé avec la commande, ou lancé par elle à l'étape qui le cite (`pulse-aidd reference … <module>`).
        if (!modulesCharges(skill).includes(module) && !new RegExp("run [^\\n]*`pulse-aidd reference [^`]*" + module.replace(".", "\\.") + "`").test(corps)) problemes.push(`skills/${skill}/SKILL.md : ${motif} sans ${module}`);
      }
  }
  // Une référence ou un modèle que « contexte » affiche, ou qu'un skill nomme : au moins une commande qui l'utilise charge le module.
  const references = [...fichiers(path.join(RACINE, "references"), ".md"), ...fichiers(path.join(RACINE, "templates"), ".md"), ...fichiers(path.join(RACINE, "skills"), ".md").filter((f) => !f.endsWith("SKILL.md"))];
  for (const f of references) {
    const nom = path.basename(f);
    if (nom in MODULES_COMMUNES_FICHIERS || nom === "regles-communes.md") continue; // les modules se citent entre eux sans condition
    const corps = sansEntete(f);
    // Les commandes qui reçoivent ce texte : celles dont le contexte l'affiche, ou dont le SKILL.md ou la référence qui la nomme le charge.
    const utilisatrices = [...SKILLS].filter((s) => contexteCharge(s).includes(corps.trim().slice(0, 80)) || sansEntete(path.join(RACINE, "skills", s, "SKILL.md")).includes(nom));
    for (const [motif, module] of MENTIONS)
      if (motif.test(corps) && utilisatrices.length) {
        verifiees++;
        if (!utilisatrices.some((s) => modulesCharges(s).includes(module))) problemes.push(`${path.relative(DEPOT, f)} : ${motif} sans ${module} dans aucune de ses commandes (${utilisatrices.join(", ")})`);
      }
  }
  assert.ok(verifiees >= 10, "mentions relevées : " + verifiees);
  assert.deepStrictEqual(problemes, []);
});

test("allowed-tools : les commandes pulse-aidd des agents qu'un skill lance, et des références qu'il nomme (partagées ou propres à une commande), sont autorisées d'avance", () => {
  const texteSkill = (s) => lire(RACINE, "skills", s, "SKILL.md").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ""); // le corps seul : les motifs allowed-tools ne sont pas des citations
  const enchainees = (depart) => {
    const vues = new Set([depart]);
    const aVoir = [depart];
    while (aVoir.length) {
      for (const c of citationsOutil(texteSkill(aVoir.pop()))) {
        const etape = (c.match(/^pulse-aidd etape ([a-z][a-z-]*)(?: --sans-(?:communes|noyau))?$/) || [])[1];
        if (etape && SKILLS.has(etape) && !vues.has(etape)) {
          vues.add(etape);
          aVoir.push(etape);
        }
      }
    }
    return [...vues];
  };
  let verifies = 0;
  const manquants = [];
  const propres = new Set(); // références propres à une commande, lues (skills/<commande>/references/)
  for (const skill of SKILLS) {
    const motifs = motifsBash(path.join(RACINE, "skills", skill, "SKILL.md"));
    const etapes = enchainees(skill);
    const textes = etapes.map(texteSkill);
    const sources = new Map();
    for (const texte of textes) {
      for (const m of texte.matchAll(/(?<![\/\w-])pulse:([a-z][a-z-]*)|pulse-aidd agent ([a-z][a-z-]*)/g)) {
        const agent = m[1] || m[2];
        if (AGENTS.has(agent)) sources.set(`agent ${agent}`, lire(RACINE, "agents", `${agent}.md`));
      }
    }
    // Références nommées par le skill ou une étape enchaînée : partagées (references/<fichier>) ou propres à une commande
    // (skills/<commande>/references/<fichier>, citée « <commande>/<fichier> », ou « references/<fichier> » dans le texte de cette commande).
    for (const [commande, texte] of etapes.map((s) => [s, texteSkill(s)])) {
      for (const m of texte.matchAll(/pulse-aidd reference ([\w./-]+\.md)|references\/([\w./-]+\.md)/g)) {
        const ref = m[1] || m[2];
        const [tete, ...reste] = ref.split("/");
        const candidats = [
          path.join(RACINE, "references", ref),
          ...(reste.length && SKILLS.has(tete) ? [path.join(RACINE, "skills", tete, "references", ...reste)] : []),
          path.join(RACINE, "skills", commande, "references", ref),
        ];
        const trouve = candidats.find((chemin) => fs.existsSync(chemin) && fs.statSync(chemin).isFile());
        if (!trouve) continue;
        const nom = path.relative(RACINE, trouve).split(path.sep).join("/");
        if (nom.startsWith("skills/")) propres.add(`${skill} → ${nom}`);
        sources.set(`référence ${nom}`, lire(trouve));
      }
    }
    // Les sous-agents ne reçoivent pas les autorisations du skill (scripts/autorisations.js) : les commandes d'un agent
    // s'exigent seulement quand la conversation peut faire son travail (repli « agent indisponible » ou « devant vous » :
    // `pulse-aidd agent <nom>` cité par le skill, une étape enchaînée, une référence nommée ou son contexte).
    const replis = [...textes, contexteCharge(skill), ...[...sources].filter(([o]) => o.startsWith("référence ")).map(([, t]) => t)].join("\n");
    const remplacable = (agent) => replis.includes("pulse-aidd agent <nom>") || new RegExp(`pulse-aidd agent ${agent}(?![\\w-])`).test(replis);
    for (const [origine, texte] of sources) {
      const agent = (origine.match(/^agent (.+)$/) || [])[1];
      if (agent && !remplacable(agent)) continue;
      for (const commande of citationsOutil(texte)) {
        if (estSensible(commande) || commande === "pulse-aidd search-console") continue; // le second est un titre de tableau, pas une commande
        verifies++;
        if (!motifs.some((m) => couvre(m, commande))) manquants.push(`skills/${skill} (${origine}) : ${commande}`);
      }
    }
  }
  assert.ok(verifies > 100, "lecture des agents et des références");
  // perf * tient par deploy/premiere.md, que search-console lit en enchaînant l'étape deploy.
  assert.ok(propres.has("search-console → skills/deploy/references/premiere.md") && propres.has("spirc → skills/spirc/references/analyser.md"), [...propres].join(", "));
  assert.deepStrictEqual([...new Set(manquants)], []);
});

test("socle des agents : les commandes de documents n'autorisent pas d'avance les commandes du code (qualite, tests, scenarios, pile recette)", () => {
  const SOCLE = ["pulse-aidd qualite *", "pulse-aidd tests *", "pulse-aidd scenarios *", "pulse-aidd pile recette *"];
  for (const skill of ["explain", "learn", "prd", "brainstorm", "memory", "us", "guide", "status", "get-help", "pr"]) {
    const motifs = motifsBash(path.join(RACINE, "skills", skill, "SKILL.md"));
    for (const m of SOCLE) assert.ok(!motifs.includes(m), `skills/${skill} : Bash(${m})`);
  }
  // L'étape perf n'est plus enchaînée (phase 7 : la vitesse passe par perf/ci-vitesse.md et deploy/premiere.md) : plus de droit pour elle.
  for (const skill of SKILLS) assert.ok(!motifsBash(path.join(RACINE, "skills", skill, "SKILL.md")).includes("pulse-aidd etape perf --sans-communes"), `skills/${skill} : droit mort etape perf`);
});

test("allowed-tools : les commandes git de lecture citées par un skill, ou par une étape qu'il enchaîne, sont autorisées d'avance", () => {
  assert.ok(couvre("git log *", "git log --oneline") && !couvre("git remote -v", "git remote add origin x"), "règle de correspondance");
  const texteSkill = (s) => lire(RACINE, "skills", s, "SKILL.md");
  const enchainees = (depart) => {
    const vues = new Set([depart]);
    const aVoir = [depart];
    while (aVoir.length) {
      for (const c of citationsOutil(texteSkill(aVoir.pop()))) {
        const etape = (c.match(/^pulse-aidd etape ([a-z][a-z-]*)(?: --sans-(?:communes|noyau))?$/) || [])[1];
        if (etape && SKILLS.has(etape) && !vues.has(etape)) {
          vues.add(etape);
          aVoir.push(etape);
        }
      }
    }
    return [...vues];
  };
  // Formes en lecture seule ou sans effet distant : `git remote -v`, `git remote get-url …`, `git fetch origin`, `git status …`, `git log …`, `git diff …`.
  const lecture = /`(git (?:remote -v|remote get-url [^`]+|fetch origin|status(?: [^`]*)?|log(?: [^`]*)?|diff(?: [^`]*)?))`/g;
  let verifiees = 0;
  const manquants = [];
  for (const skill of SKILLS) {
    const motifs = motifsBash(path.join(RACINE, "skills", skill, "SKILL.md"));
    const commandes = new Set(enchainees(skill).flatMap((s) => [...texteSkill(s).matchAll(lecture)].map((m) => essai(m[1]))));
    for (const commande of commandes) {
      verifiees++;
      if (!motifs.some((m) => couvre(m, commande))) manquants.push(`skills/${skill} : ${commande}`);
    }
  }
  assert.ok(verifiees > 20, "lecture des commandes git citées");
  assert.deepStrictEqual(manquants, []);
});

test("allowed-tools : aucun skill n'autorise d'avance la modification d'un dépôt distant ni une récupération forcée", () => {
  assert.ok(couvre("git remote *", "git remote remove origin") && !couvre("git remote -v", "git remote remove origin") && !couvre("git fetch origin", "git fetch origin +a:b"), "règle de correspondance");
  const interdites = ["git remote remove origin", "git remote set-url origin X", "git remote rename origin X", "git fetch origin +refs/heads/main:refs/heads/main", "git fetch --force origin", "git fetch origin +main"];
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const skill = path.relative(DEPOT, path.dirname(fichier));
    for (const motif of motifsBash(fichier)) for (const c of interdites) if (couvre(motif, c)) problemes.push(`${skill} : Bash(${motif}) couvre « ${c} »`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("allowed-tools : chaque motif Bash(pulse-aidd …) commence par une sous-commande connue", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    for (const motif of motifsBash(fichier).filter((m) => m.startsWith("pulse-aidd"))) {
      const sous = (motif.match(/^pulse-aidd ([a-z][a-z-]*)(?: |\*|$)/) || [])[1];
      if (!SOUS_COMMANDES.has(sous)) problemes.push(`${path.relative(DEPOT, path.dirname(fichier))} : Bash(${motif})`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("envoi du travail : git push passe par la demande d'autorisation ; /pulse:commit envoie seulement si push est le premier mot", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const skill = path.relative(DEPOT, path.dirname(fichier));
    for (const motif of motifsBash(fichier)) if (/^git push\b/.test(motif)) problemes.push(`${skill} : Bash(${motif})`);
  }
  assert.deepStrictEqual(problemes, []);
  const commit = lire(RACINE, "skills", "commit", "SKILL.md");
  assert.doesNotMatch(commit, /n'importe où|\b[Aa]nywhere\b(?! else)/);
  assert.match(commit, /if the \*\*first word\*\* is `push`, push the branch after the commit/);
  assert.match(commit, /ajoute le bouton push/);
  assert.match(lire(RACINE, "references", "regles-communes.md"), /sending work to the remote repository \(`git push`/);
});

test("allowed-tools : ni branche déplacée, ni fusion ou récupération locale, ni dépôt distant créé ; commits par git commit -m", () => {
  const interdit = /^(git branch -f\b|git branch -M\b|git remote add\b|git merge --no-ff\b|git pull\b|gh repo create\b|glab repo create\b)/;
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const skill = path.relative(DEPOT, path.dirname(fichier));
    for (const motif of motifsBash(fichier)) {
      if (interdit.test(motif)) problemes.push(`${skill} : Bash(${motif})`);
      if (/^git commit\b/.test(motif) && motif !== "git commit -m *") problemes.push(`${skill} : Bash(${motif}) (attendu : Bash(git commit -m *))`);
    }
  }
  assert.deepStrictEqual(problemes, []);
  const regles = lire(RACINE, "references", "regles-communes.md");
  for (const operation of ["`git merge`", "`git branch -f`", "`git pull`", "creating a remote repository"]) assert.ok(regles.includes(operation), `règle 17 : ${operation}`);
  const depot = lire(RACINE, "references", "depot-distant.md");
  assert.match(depot, /`gh repo create <nom> --private /);
  assert.match(depot, /`glab repo create <nom> --private`/);
  assert.match(depot, /Claude Code asks for the user's approval/);
  assert.match(lire(RACINE, "references", "git.md"), /`git commit -m "<description>"`/);
});

test("consignes mortes : ni « 3 questions au plus », ni --force-with-lease proposé, ni « une journée »", () => {
  const problemes = [];
  for (const { fichier, texte } of TEXTES) {
    if (/3 questions au plus|3 questions at most|(?:at most|up to) 3 questions/.test(texte)) problemes.push(`${fichier} : « 3 questions au plus » (règle commune 5 : 4 au plus)`);
    for (const ligne of texte.split("\n")) {
      if (/--force-with-lease/.test(ligne) && !/refus/.test(ligne)) problemes.push(`${fichier} : --force-with-lease hors d'une phrase de refus`);
      if (/une journée|fin de journée|\b(?:one|a|a single) day\b|\bend of (?:the )?day\b/.test(ligne) && /MVP|première version|Délai|first version|[Dd]eadline/.test(ligne)) problemes.push(`${fichier} : durée imposée à la première version`);
    }
  }
  assert.deepStrictEqual(problemes, []);
  assert.doesNotMatch(lire(RACINE, "skills", "spec", "SKILL.md"), /rondes de 3 au plus|rounds of (?:at most |up to )?3\b|\b3 per round/);
  assert.doesNotMatch(lire(DEPOT, "docs", "commandes", "prd.html"), /en une journée/);
});

test("mise en ligne : tests, contrôle rapide de sécurité avant la première fois, audit complet proposé en clôture", () => {
  const fichier = path.join(RACINE, "skills", "deploy", "SKILL.md");
  const deploy = lire(fichier);
  const controles = deploy.split("### 1. Checks before sending")[1].split("\n### 2.")[0];
  assert.match(controles, /the « Tester » command/);
  assert.match(controles, /before the \*\*first\*\* go-live/);
  assert.match(controles, /`pulse-aidd reference security\/rapide\.md`/);
  assert.match(controles, /A ⛔ blocks the go-live/);
  assert.match(deploy.split("### 6. Close")[1], /`\/pulse:security audit`/);
  const motifs = motifsBash(fichier);
  for (const m of ["git ls-files *", "git grep -n *", "pulse-aidd sonder *"]) assert.ok(motifs.includes(m), `allowed-tools de deploy : Bash(${m})`);
});

test("allowed-tools : ni curl ni wget, gitleaks seulement avec --redact, ni git rm, git grep seulement avec -n ou -l", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const skill = path.relative(DEPOT, path.dirname(fichier));
    for (const motif of motifsBash(fichier)) {
      const refus =
        /^(curl|wget)\b/.test(motif) || (/^gitleaks\b/.test(motif) && !/ --redact\b/.test(motif)) || /^git rm\b/.test(motif) || (/^git grep\b/.test(motif) && !/^git grep -[nl] \*$/.test(motif));
      if (refus) problemes.push(`${skill} : Bash(${motif})`);
    }
  }
  assert.deepStrictEqual(problemes, []);
  assert.ok(motifsBash(path.join(RACINE, "skills", "security", "SKILL.md")).includes("gitleaks detect --config .gitleaks.toml --redact*"));
});

test("en-têtes servis : vérifiés par pulse-aidd sonder --entetes, plus par curl", () => {
  for (const ref of ["entetes.md", "rapide.md"]) {
    const texte = lire(RACINE, "skills", "security", "references", ref);
    assert.ok(texte.includes("pulse-aidd sonder <adresse> --entetes"), ref);
    assert.doesNotMatch(texte, /curl -sI/, ref);
  }
});

test("checklist sécurité : S13 (CSRF, sessions, cookies, webhooks), requêtes paramétrées, redirections, SSRF, sauvegardes ; audit des dépendances exigé", () => {
  const checklist = lire(RACINE, "references", "checklist-securite.md");
  const section = (id) => (checklist.split(`\n## ${id} `)[1] || "").split(/\n## |\n---/)[0];
  assert.match(section("S3"), /\*\*restoring\*\*/);
  assert.match(section("S5"), /\*\*parameterized\*\*/);
  assert.match(section("S5"), /open redirect/);
  assert.match(section("S5"), /SSRF/);
  const s13 = section("S13");
  for (const mot of ["CSRF", "`Origin`", "`HttpOnly`", "`Secure`", "`SameSite`", "expire", "**signature**"]) assert.ok(s13.includes(mot), `S13 : ${mot}`);
  assert.match(checklist, /\n7\. \*\*Déconnexion\*\*/);
  const auditeur = lire(RACINE, "agents", "security-auditor.md");
  assert.match(auditeur, /S8 is ✅ only with this output/);
  assert.match(auditeur, /\*\*S13\*\*/);
  assert.match(lire(RACINE, "skills", "security", "assets", "securite.md"), /\| S13 CSRF, sessions et cookies \|/);
  assert.match(lire(RACINE, "skills", "tech", "assets", "technical.md"), /\| Auditer les dépendances \|/);
  assert.match(lire(RACINE, "templates", "ci-verifications.yml.template"), /\{\{Auditer les dépendances\}\}/);
  const cicd = lire(RACINE, "skills", "cicd", "SKILL.md");
  assert.match(cicd, /dependency audit \(« Auditer les dépendances »\) fails the CI on a vulnerability of high or critical severity/);
  assert.match(cicd, /`pulse-aidd reference cicd\/protection\.md` only then/);
  const protection = lire(RACINE, "skills", "cicd", "references", "protection.md");
  assert.match(protection, /## 8\. Dependency updates/);
  assert.match(protection, /Dependabot/);
  assert.match(protection, /Renovate/);
  // Plus aucune mention de l'ancienne étendue de la checklist.
  assert.deepStrictEqual(TEXTES.filter(({ texte }) => /S1\s*(à|–|-|to|through)\s*S12\b/.test(texte)).map(({ fichier }) => fichier), []);
});

test("checklist sécurité : sauvegarde dans le modèle technique, audit dans l'essai local, S8 non concerné sans dépendance, S13 relié", () => {
  assert.match(lire(RACINE, "skills", "tech", "assets", "technical.md"), /- Sauvegarde et restauration : \{\{/);
  assert.match(lire(RACINE, "..", "pulse-vibe-next", "references", "technical.md"), /- Sauvegarde et restauration : /);
  const cicd = lire(RACINE, "skills", "cicd", "SKILL.md");
  assert.match(cicd.split("### 4. Try locally first")[1].split(/\n##+ /)[0], /dependency audit/);
  assert.match(cicd.split("## Goal")[1].split("\n## ")[0], /dépendances/);
  assert.match(lire(RACINE, "README.md"), /\/pulse:cicd[^\n]*dépendances/);
  assert.match(lire(RACINE, "agents", "security-auditor.md"), /no dependency file[^\n]*S8 is « — »/);
  assert.ok(lire(RACINE, "templates", "ci-verifications.yml.template").indexOf("Installer les dépendances") < lire(RACINE, "templates", "ci-verifications.yml.template").indexOf("Contrôler l'absence de secrets"), "modèle de CI : dépendances installées avant le contrôle des secrets, comme le wiki");
  const code = lire(RACINE, "references", "qualite", "securite-code.md");
  assert.match(code, /Security headers \| S12 \|/);
  assert.match(code, /\| S13 \|/);
  assert.match(code, /\(S13\)/);
});

test("Node.js 22.19 ou plus : prérequis bloquant de /pulse:init, annoncé par les README", () => {
  const regle = lire(RACINE, "skills", "init", "SKILL.md").split("## 2. Decide")[1].split("\n2. ")[0];
  assert.match(regle, /\*\*Node\.js absent, or version below 22\.19\*\*/);
  assert.match(regle, /stop the same way/);
  assert.doesNotMatch(regle, /prévenir et continuer|\b(?:warn|tell)(?: the user)? and (?:continue|go on)/);
  const readmes = [path.join(DEPOT, "README.md"), path.join(RACINE, "README.md"), path.join(DEPOT, "plugins", "pulse-vibe-next", "README.md")].filter((f) => fs.existsSync(f));
  assert.ok(readmes.length >= 1);
  for (const readme of readmes) assert.match(lire(readme), /Node\.js 22\.19 ou plus/, path.relative(DEPOT, readme));
});

test("catalogue : chaque entrée porte le nom de son manifeste, anciens noms redirigés, commandes d'installation exactes", { skip: !fs.existsSync(path.join(DEPOT, ".claude-plugin", "marketplace.json")) }, () => {
  const catalogue = JSON.parse(lire(DEPOT, ".claude-plugin", "marketplace.json"));
  const noms = catalogue.plugins.map((p) => p.name);
  for (const p of catalogue.plugins) {
    const { name, dependencies = [] } = JSON.parse(lire(DEPOT, p.source, ".claude-plugin", "plugin.json"));
    assert.strictEqual(p.name, name, `${p.source} : entrée « ${p.name} », manifeste « ${name} »`);
    for (const d of dependencies) {
      const dependance = typeof d === "string" ? d : d.name;
      assert.ok(noms.includes(dependance), `${name} : dépendance « ${dependance} » absente du catalogue`);
    }
  }
  assert.deepStrictEqual(catalogue.renames, { "pulse-vibe": "pulse", "pulse-vibe-next": "pulse-next" });
  const textes = [...TEXTES, { fichier: "README.md", texte: fs.existsSync(path.join(DEPOT, "README.md")) ? lire(DEPOT, "README.md") : "" }, { fichier: "bin/pulse-aidd", texte: OUTIL }];
  const cites = textes.flatMap(({ fichier, texte }) => [...texte.matchAll(/plugin (?:install|update) ([a-z0-9$%{}-]+)@pulseia/g)].map((m) => ({ fichier, nom: m[1] })));
  assert.ok(cites.length >= 3, "commandes d'installation citées");
  const connu = (nom) => noms.includes(nom) || /^pulse-(\$id|%s)$/.test(nom);
  assert.deepStrictEqual(cites.filter(({ nom }) => !connu(nom)).map(({ fichier, nom }) => `${fichier} : ${nom}@pulseia`), []);
});

test("README : section « Mettre à jour » mise en avant, avec les commandes exactes", () => {
  const readmes = [path.join(DEPOT, "README.md"), path.join(RACINE, "README.md")].filter((f) => fs.existsSync(f));
  assert.ok(readmes.length >= 1);
  for (const readme of readmes) {
    const nom = path.relative(DEPOT, readme);
    const section = (lire(readme).split("\n## Mettre à jour\n")[1] || "").split("\n## ")[0];
    assert.ok(section, `${nom} : section « Mettre à jour » absente`);
    for (const attendu of ["claude plugin marketplace update pulseia", "claude plugin update pulse@pulseia", "claude plugin update pulse-next@pulseia", "relancez Claude Code", "Enable auto-update", "/plugin install pulse@pulseia"])
      assert.ok(section.includes(attendu), `${nom} : « ${attendu} » absent de « Mettre à jour »`);
  }
  if (fs.existsSync(path.join(DEPOT, "README.md"))) assert.match(lire(DEPOT, "README.md").split("\n## Installation\n")[0], /\[Mettre à jour\]\(#mettre-à-jour\)/);
});

// ---------------------------------------------------------------- Parcours et langage

// Les consignes d'une commande : son SKILL.md, puis les références qui ne servent qu'à elle (skills/<nom>/references/).
const skillTexte = (nom) => {
  const refs = path.join(RACINE, "skills", nom, "references");
  const propres = fs.existsSync(refs) ? fs.readdirSync(refs).filter((f) => f.endsWith(".md")).sort().map((f) => lire(RACINE, "skills", nom, "references", f)) : [];
  return [lire(RACINE, "skills", nom, "SKILL.md"), ...propres].join("\n");
};

test("init et status appliquent le verdict de pulse-aidd etat, sans règles de décision recopiées", () => {
  for (const skill of ["init", "status"]) {
    const texte = skillTexte(skill);
    assert.match(texte, /`pulse-aidd etat`/, `${skill} lance pulse-aidd etat`);
    assert.doesNotMatch(texte, /spec (?:sans|without(?: a)?) plan → `\/pulse:plan/i, `${skill} : règle de décision recopiée`);
  }
  assert.doesNotMatch(skillTexte("status"), /Sa seule modification|Its (?:only|sole) (?:change|modification|edit)/);
  assert.doesNotMatch(skillTexte("init"), /\*\*Questions\*\* \((?:une ronde AskUserQuestion|[^)\n]*(?:round[^)\n]*AskUserQuestion|AskUserQuestion[^)\n]*round)[^)\n]*)\) ?: (?:le|the) \*\*(?:nom|name)\*\*/, "nom et description : réponse libre");
});

test("décision 6 : plus de réorganisation de l'ancien format, les contrôles du projet remis à jour à la demande", () => {
  const unix = (f) => f.split(path.sep).join("/");
  assert.deepStrictEqual(TEXTES.filter(({ texte }) => /réorganise les documents|réorganiser \*\*en conservant|Documents à l'ancien format|\breorgani[sz]es? the documents|\breorgani[sz]e \*\*while (?:keeping|preserving)|[Dd]ocuments in the (?:old|former) format/.test(texte)).map(({ fichier }) => unix(fichier)), []);
  const init = lire(RACINE, "skills", "init", "SKILL.md");
  assert.match(init, /^#### Bring the project checks up to date$/m);
  assert.match(init, /`pulse-aidd reference init\/controles\.md`/);
  assert.doesNotMatch(init.match(/^allowed-tools:.*$/m)[0], /Bash\(git mv \*\)/, "git mv servait seulement à la réorganisation");
  assert.match(lire(RACINE, "skills", "init", "references", "controles.md"), /`CLAUDE\.md` without the line of commands to propose \(`\/pulse:status`, `\/pulse:refine`\)/);
  assert.match(lire(RACINE, "skills", "init", "references", "controles.md"), /section « Commandes » absent: create it before « Contraintes », from the template/);
  // Le wiki cite aussi le signe le plus fréquent après une mise à jour : la ligne qui fait proposer la bonne commande.
  const initHtml = lire(DEPOT, "docs", "commandes", "init.html");
  assert.strictEqual((initHtml.match(/la ligne qui fait proposer la bonne commande/g) || []).length, 2, "init.html : liste et problème fréquent");
});

test("init et status ne citent que des clés et des valeurs réellement émises par etat.js", () => {
  const source = lire(RACINE, "scripts", "etat.js");
  const valeurs = [...new Set([...source.matchAll(/fondation: "([a-z]+)"/g)].map((m) => m[1]))];
  assert.ok(valeurs.length >= 5, "valeurs de fondation lues dans etat.js");
  const tableau = skillTexte("init").split("| `fondation` |")[1] || "";
  for (const v of valeurs) assert.ok(tableau.includes(`| \`${v}\` |`), `init : ligne « ${v} » absente de la table des fondations`);
  const emises = new Set(["prochaine", "raison", "regle", "etapes", "mvp", "aussi"]);
  for (const m of source.matchAll(/for \(const cle of \[([^\]]+)\]\)/g)) for (const c of m[1].match(/"([a-z]+)"/g)) emises.add(c.replace(/"/g, ""));
  for (const c of ["prochaine", "raison", "regle", "etapes", "mvp", "aussi"]) assert.ok(source.includes(`\`${c}: `) || source.includes(`\`${c}:`), `etat.js n'émet pas ${c}`);
  for (const skill of ["init", "status"]) {
    const cites = [...skillTexte(skill).matchAll(/`(prochaine|raison|regle|fondation|attente|ancien|dossier|aussi|etapes|mvp)(?::[^`]*)?`/g)].map((m) => m[1]);
    for (const c of cites) assert.ok(emises.has(c), `${skill} cite la clé ${c}, absente de etat.js`);
  }
  // Le tableau de /pulse:status (pulse-aidd etat --tableau) : chaque clé est émise par etat-tableau.js, et status s'appuie dessus.
  const sourceTableau = lire(RACINE, "scripts", "etat-tableau.js");
  const CLES_TABLEAU = ["projet", "pile", "rythme", "groupe", "tache", "plan", "git", "sessions", "worktree", "branche-fusionnee", "ci", "en-ligne", "referencement", "seo-suivi", "revue", "securite", "memoire", "en-cours-sans-trace"];
  for (const c of CLES_TABLEAU) assert.ok(sourceTableau.includes(`\`${c}: `), `etat-tableau.js n'émet pas ${c}`);
  const status = skillTexte("status");
  assert.match(status, /`pulse-aidd etat --tableau`/);
  assert.match(status, /^Sécurité : dernier audit le … \(ou « pas encore »\)   \(ligne `securite`\)$/m, "la ligne securite s'affiche");
  assert.match(status, /^Tâches – US-XXX <titre>   \(lignes `tache`, titre de la ligne `plan`\)$/m, "le titre de l'US vient du tableau");
  assert.match(status, /`tableau: illisible`[^\n]*`suivi: illisible`/, "status sait quoi faire d'une ligne illisible");
  assert.match(skillTexte("guide"), /run `pulse-aidd etat`[^\n]*`prochaine`/, "guide présente l'étape à jour de pulse-aidd etat");
  for (const c of CLES_TABLEAU.filter((x) => x !== "en-cours-sans-trace")) assert.match(status, new RegExp(`\`${c}[\`:= ]`), `status s'appuie sur la ligne ${c}`);
  assert.match(skillTexte("guide"), /`en-cours-sans-trace` of `pulse-aidd etat --tableau`/, "guide repère une tâche en cours sans trace avec le tableau");
});

test("examen d'une tâche : décrit une seule fois, reviewer et verifier pour chaque chemin", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const delegations = TEXTES.filter(({ texte }) => /\*\*`pulse:verifier`\*\* ?:/.test(texte)).map(({ fichier }) => unix(fichier));
  assert.deepStrictEqual(delegations, ["plugins/pulse-vibe/references/examen.md"]);
  const examen = lire(RACINE, "references", "examen.md");
  for (const agent of ["**`pulse:reviewer`**", "**`pulse:security-auditor`**"]) assert.ok(examen.includes(agent), agent);
  for (const skill of ["review", "spirc"]) assert.match(skillTexte(skill), /`(?:pulse-aidd reference )?examen\.md[ `]/, skill);
  assert.match(skillTexte("implement"), /`\/pulse:review`, where two independent assistants review the task and try it running/, "implement renvoie la vérification indépendante à review");
  assert.match(lire(RACINE, "templates", "revue.md"), /^## Vérification$/m);
  assert.match(lire(RACINE, "agents", "verifier.md").match(/^description:.*$/m)[0], /real surface/);
  for (const { fichier, texte } of TEXTES) assert.doesNotMatch(texte, /boucle de `?\/pulse:implement|`?\/pulse:implement`? et sa boucle|boucle d'implement|\bloop (?:of|in) `?\/pulse:implement|\/pulse:implement`?(?:'s| and its) loop|(?<!or `?)\/pulse:implement`? loop|(?<!:)\bimplement(?:'s)? loop/, `${fichier} : implement n'a plus de boucle`);
  assert.doesNotMatch(lire(RACINE, "agents", "verifier.md"), /boucle de \/pulse:implement|\bloop (?:of|in) `?\/pulse:implement|\/pulse:implement`?(?:'s)? loop/);
});

test("examen d'une tâche : chaque agent nommé par la référence est repliable par `pulse-aidd agent <nom>` dans les skills qui la chargent", () => {
  const examen = lire(RACINE, "references", "examen.md");
  const agents = [...AGENTS].filter((a) => new RegExp(`(?<![\w-])${a}(?![\w-])`).test(examen));
  assert.ok(agents.length >= 4, agents.join(","));
  for (const skill of ["review", "spirc", "implement"]) {
    const motifs = motifsBash(path.join(RACINE, "skills", skill, "SKILL.md"));
    for (const a of agents) assert.ok(motifs.some((m) => couvre(m, `pulse-aidd agent ${a}`)), `${skill} : pulse-aidd agent ${a}`);
  }
});

test("plan : écrit « à valider », contrôlé par verifier-plan, montré, puis validé avec la ligne « plan validé » du journal", () => {
  const deroule = skillTexte("plan").split(/^## Process\s*$/m)[1];
  const etapes = ["Statut : à valider", "pulse-aidd verifier-plan US-XXX", "« Valider le plan (Recommandé) »", "« validé le AAAA-MM-JJ »"].map((t) => deroule.indexOf(t));
  assert.ok(etapes.every((i) => i !== -1), "écriture, contrôle, validation et changement de statut présents");
  assert.deepStrictEqual([...etapes].sort((a, b) => a - b), etapes, "dans cet ordre");
  assert.match(deroule, /« plan validé »/);
  assert.match(lire(RACINE, "templates", "plan.md"), /^- \*\*Statut\*\* : à valider$/m);
});

test("découpage du plan : règles écrites une fois, chargées par plan et refine ; refine renvoie une nouvelle US à /pulse:spec", () => {
  const decoupage = lire(RACINE, "skills", "plan", "references", "decoupage.md");
  assert.match(decoupage, /^# Splitting rules \(`\/pulse:plan`, `\/pulse:refine`\)$/m);
  const regles = decoupage.split("\n").filter((l) => /^\d+\. /.test(l)).map((l) => Number(l.split(".")[0]));
  assert.deepStrictEqual(regles, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "les dix règles, règle mixte du pack comprise");
  assert.match(decoupage, /\*\*Vertical slices\*\*/);
  assert.match(decoupage, /« Mise en place » in `docs\/technical\.md` says « À réaliser avec la première tâche du premier plan »/);
  assert.match(lire(RACINE, "skills", "tech", "SKILL.md"), /state it in « Mise en place » \(« À réaliser avec la première tâche du premier plan »\)/, "tech écrit la phrase que lit le plan");
  assert.doesNotMatch(decoupage, /dans un dossier temporaire|en préservant `CLAUDE\.md`|in a temporary folder|\b(?:preserving|keeping) `CLAUDE\.md`/, "le squelette se décrit une fois, dans « Mise en place »");
  assert.match(decoupage, /the guide reads only the `- \[ \] \*\*Tn – …\*\*` lines of `## Tâches` and their details/);
  for (const commande of ["plan", "refine"]) assert.ok(contexteCharge(commande).includes("===== Splitting rules ====="), commande);
  const plan = lire(RACINE, "skills", "plan", "SKILL.md");
  assert.doesNotMatch(plan, /\*\*(?:Découpage vertical|Vertical slices)\*\*/, "règles recopiées dans plan");
  assert.match(plan, /Apply the "Splitting rules" \(loaded under "Command references"\) to every task\./);
  assert.match(plan, /Number them after the other plans' tasks \("Task rules"\)\./);
  // Option B (décision 6) : plus de branche « spec plus ancienne ».
  assert.doesNotMatch(plan, /spec plus ancienne|older spec|spec (?:is )?older/i);
  const refine = lire(RACINE, "skills", "refine", "SKILL.md");
  assert.ok(!contexteCharge("refine").includes("# /pulse:plan – The implementation plan"), "refine ne charge plus tout le SKILL de plan");
  const ligne = (type) => refine.split("\n").find((l) => l.startsWith(`| **${type}** |`)) || "";
  assert.match(ligne("Scope change"), /`docs\/prd\.md` \(MoSCoW\) first, with agreement; then propose `\/pulse:spec "…"`/);
  assert.match(ligne("Missing requirement"), /propose `\/pulse:spec "…"`/);
  assert.doesNotMatch(ligne("Missing requirement"), /spec en brouillon|\bdraft spec|\bspec (?:is )?(?:still )?in draft/, "branche morte : un plan suppose une spec verrouillée");
  assert.doesNotMatch(refine, /découpage vertical \(visible et testable en moins de 2 minutes\), 3 fichiers et 3 critères au plus|vertical slic(?:es?|ing) \(visible and testable in (?:under|less than) 2 minutes\)/i, "résumé des règles recopié");
  assert.match(refine, /a new task takes the number after the highest `Tn` of all plans \(task rules\)/);
  // Le wiki dit les écritures que refine fait sans autre demande, après « Appliquer ces changements ».
  const refineHtml = lire(DEPOT, "docs", "commandes", "refine.html");
  assert.doesNotMatch(refineHtml, /Seuls les fichiers des tâches s'écrivent sans demande/);
  assert.match(refineHtml, /Le plan, le PRD et la priorité des user stories s'écrivent seulement après votre accord à « Appliquer ces changements », sans autre demande ; le lexique se complète au fil des explications\./);
  // La phrase « Envoi » reste mot pour mot sur sa ligne, avec son renvoi à envoi.md (phases 6 et 7).
  assert.ok(refine.split("\n").includes("The « Envoi » line (parallel version, main branch or local) is changed here at the user's request: when switching to PR mode, prepare the branch as described in \"1. Choose how to send a plan's work\" of the reference \"Sending the work\" (`pulse-aidd reference envoi.md`)."));
});

test("règles communes : rondes de 4 questions, réponses libres en texte, mode découverte écrit une fois", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const regles = lire(RACINE, "references", "regles-communes.md");
  assert.doesNotMatch(regles, /Poser les questions une par une|\bAsk (?:the |all )?questions one (?:by one|at a time)/);
  assert.match(regles, /a round of at most 4 questions/);
  assert.match(regles, /free-answer question/);
  assert.doesNotMatch(regles, /`\/pulse:pr branche <US-XXX>` (?:avant|before) `\/pulse:implement`/);
  const definitions = TEXTES.filter(({ texte }) => /\*\*(?:Mode découverte|Discovery mode)\*\* ?:/.test(texte)).map(({ fichier }) => unix(fichier));
  assert.deepStrictEqual(definitions, ["plugins/pulse-vibe/references/regles-realisation.md"]);
});

test("brainstorm et « Penser avant d'écrire » citent les règles communes 4, 5 et 10 et les règles de la mémoire au lieu de les recopier", () => {
  const brainstorm = lire(RACINE, "skills", "brainstorm", "SKILL.md");
  assert.match(brainstorm, /Secondary questions follow common rule 5; the recommended answer's description says why\./);
  assert.doesNotMatch(brainstorm, /2 à 4 réponses concrètes|\b2 to 4 (?:concrete )?answers/);
  assert.match(brainstorm, /^#### 2\. Search before asking$/m);
  assert.doesNotMatch(brainstorm, /Les décisions appartiennent à la personne\*\* : besoin, priorités|[Dd]ecisions (?:belong to the user|are the user's)\*\* ?: needs?, priorit/);
  assert.match(brainstorm, /Keep to the complexity the user mentioned/);
  assert.match(brainstorm, /`pulse:explorer`/);
  assert.match(brainstorm, /only if the 3 conditions of the memory rules are met/);
  assert.doesNotMatch(brainstorm, /difficile à défaire, surprenante sans contexte|hard to undo, surprising without context/i);
  // La phrase de synthèse se déduit de l'entretien : la redemander fait poser deux fois la même question.
  assert.match(brainstorm, /2\. \*\*Summary sentence\*\*: write it yourself from the validated story/);
  assert.doesNotMatch(brainstorm, /Présentez votre outil en une phrase/);
  const raisonnement = lire(RACINE, "references", "raisonnement.md");
  assert.match(raisonnement, /^# Think before writing \(\/pulse:brainstorm, \/pulse:prd, \/pulse:us, \/pulse:nouveau\)$/m);
  assert.match(raisonnement, /\| AskUserQuestion per common rule 5 \|/);
});

test("us : les cas limites clés posés un à un, en réponse libre ; format, INVEST, Definition of Ready et ticketing dans les règles des user stories", () => {
  const us = lire(RACINE, "skills", "us", "SKILL.md");
  const cles = us.split("\n").find((l) => l.startsWith("1. **Key questions**")) || "";
  assert.match(cles, /\(1 to 2 per group, "Think before writing" § 1 to 4\)/);
  assert.match(cles, /Ask each one alone, in the conversation, as a free-form answer, as a concrete scenario/);
  assert.match(cles, /followed by 2 or 3 examples from other trades; rephrase and challenge the answer/);
  assert.doesNotMatch(cles, /par rondes|\bin (?:multiple-choice )?rounds?\b/, "les questions clés ne passent plus par les rondes à choix");
  assert.match(us, /\*\*Clarify the scope\*\*: secondary questions \(what the end user does, what they see\) follow common rule 5/);
  // Les règles des US : un seul texte, chargé par us et nouveau ; us y renvoie.
  const regles = lire(RACINE, "skills", "us", "references", "regles-us.md");
  assert.match(regles, /^# User story rules \(`\/pulse:us`, `\/pulse:spec`, `\/pulse:nouveau`\)$/m);
  for (const section of ["Format", "INVEST", "Well filed, and access US", "Definition of Ready", "Ticketing"]) assert.match(regles, new RegExp(`^## ${section}$`, "m"), section);
  assert.match(regles, /one action \(a sentence without « et » or « ou »\), at most 4 criteria and one business rule/);
  assert.match(regles, /`gh issue create`/);
  assert.doesNotMatch(us, /^(?:\| |- )\*\*(?:Indépendante|Independent)\*\*/m, "tableau INVEST recopié dans us");
  assert.doesNotMatch(us, /`gh issue create`/, "ticketing recopié dans us");
  assert.match(us, /per "Ticketing" of the "User story rules"/);
  assert.doesNotMatch(us, /Cocher sa section « Prête »|\b[Tt]ick (?:its|the) « Prête » section/, "la case « Prête » se coche selon les règles des user stories");
  assert.match(lire(RACINE, "skills", "nouveau", "SKILL.md"), /When writing it for block 4, run in the same message `pulse-aidd reference us\/regles-us\.md regles-taches\.md`/);
});

test("INVEST et la Definition of Ready : cités seulement par une commande qui charge ou pointe les règles des user stories", () => {
  const cites = [];
  for (const nom of fs.readdirSync(path.join(RACINE, "skills")).sort()) {
    const fichier = path.join(RACINE, "skills", nom, "SKILL.md");
    if (!fs.existsSync(fichier)) continue;
    const texte = fs.readFileSync(fichier, "utf8");
    if (!/\bINVEST\b|Definition of Ready/.test(texte)) continue;
    cites.push(nom);
    const charge = contexteCharge(nom).includes("===== User story rules =====");
    const pointe = texte.includes("pulse-aidd reference us/regles-us.md");
    assert.ok(charge || pointe, `${nom} cite INVEST ou la Definition of Ready sans charger ni pointer us/regles-us.md`);
  }
  assert.ok(cites.includes("us") && cites.includes("spec"), cites.join(","));
  // spec crée une US (nouveau comportement, US optionnelle) : règles et modèle lancés avant de l'écrire ;
  // la stratégie de tests, avant d'étiqueter le premier scénario.
  const spec = lire(RACINE, "skills", "spec", "SKILL.md");
  assert.match(spec, /Before writing it, run `pulse-aidd reference us\/regles-us\.md` and `pulse-aidd modele us\.md`/);
  assert.match(spec, /per "Test strategy" § 2\)/);
  assert.match(contexteCharge("spec"), /===== Test strategy =====[\s\S]*Test a behavior \*\*at the lowest level sufficient to prove it\*\*/, "la stratégie de tests, chargée avec la spec");
});

test("implement : questions de démarrage en clair et mode découverte", () => {
  const texte = skillTexte("implement");
  assert.match(texte, /« Je code en coulisse \(Recommandé\) »/);
  assert.match(texte, /« Je code devant vous »/);
  assert.match(texte, /\*\*Discovery mode\*\* \("Implementation rules"\)/);
  assert.doesNotMatch(texte, /Implémentation via sous-agent|Implémentation directe/);
});

test("spirc : une ronde de départ de 4 questions au plus, sans double validation", () => {
  const texte = skillTexte("spirc");
  assert.doesNotMatch(texte, /Point de validation 1|Validation point 1|✋ ?1/);
  const ronde = texte.split("**Starting round**")[1].split("\n\n**Scope**")[0];
  const questions = ronde.split("\n").filter((l) => /^\d\. \*\*[^*]+\*\*/.test(l));
  assert.ok(questions.length >= 3 && questions.length <= 4, `${questions.length} questions dans la ronde`);
});

test("spirc : le mode autonome s'arrête aussi pour la validation du plan", () => {
  const texte = skillTexte("spirc");
  const puce = texte.split("\n").find((l) => l.startsWith("- `-a`"));
  assert.match(puce, /validation of a plan that has just been created is obtained before the first task/);
  assert.match(texte, /vous testez tout à la fin »\)/);
  assert.match(texte, /je note vos décisions et vous les pose ensemble ; vous testez tout à la fin »\)/);
});

test("spirc : en autonome, une décision arrête seulement sa tâche ; petits choix notés ; travail mis de côté sans suppression", () => {
  const texte = skillTexte("spirc");
  const puce = texte.split("\n").find((l) => l.startsWith("- `-a`"));
  assert.match(puce, /only its task stops/);
  assert.doesNotMatch(texte, /interrompt aussi le mode autonome|also (?:interrupts|stops) (?:the )?autonomous mode/);
  assert.match(texte, /in autonomous mode, at the first choice to make or question to note, or if the plan has open ones: `pulse-aidd reference spirc\/questions\.md`/, "chargée au premier choix, avant de le trancher");
  const section = lire(RACINE, "skills", "spirc", "references", "questions.md");
  assert.match(section, /En pause : Q<n> \(votre décision\)/);
  assert.match(section, /pulse-aidd attente mettre-de-cote T4 -- <fichiers de T4>/);
  assert.match(section, /pulse-aidd attente remettre T4/);
  assert.match(section, /remove the sub-line `En pause : Q<n>`/);
  assert.match(section, /4 per round/);
  assert.doesNotMatch(section, /git stash (drop|clear)/);
  const [mise, remise] = [/^2\. \*\*Set aside/, /^5\. \*\*Put the work back in place/].map((debut) => section.split(/\n(?=\d\. )/).find((l) => debut.test(l)));
  for (const etat of ["fait", "rien-a-mettre-de-cote", "refuse", "echec", "mise-de-cote-orpheline"]) assert.match(mise, new RegExp("`" + etat + "`"), etat);
  for (const etat of ["remis", "absente", "echec", "arbre-occupe", "conflit", "conflit-non-nettoye", "remis-sans-nettoyage"]) assert.match(remise, new RegExp("`" + etat + "`"), etat);
  assert.match(lire(RACINE, "skills", "spirc", "references", "boucle.md"), /`decision` → it is waiting for an answer/);
  assert.match(texte, /Vous pouvez faire autre chose : je note mes questions et vous les pose toutes ensemble/);
  assert.match(texte, /« Garder ce choix \(Recommandé\) » \/ « Changer ce choix »/);
  assert.match(texte, /\*\*Long conversation\*\* \(outside autonomous mode\)/);
  assert.match(texte, /in the same turn, until the grouped test[^\n]*long conversation continues[^\n]*`\/clear` wait for the grouped test/);
  const marqueur = texte.split("**Implementation marker**")[1].split("\n\n")[0];
  for (const etape of ["test", "realisation", "examen", "commit", "questions", "test-groupe"]) assert.match(marqueur, new RegExp("`" + etape + "`"), etape);
  assert.match(texte, /pulse-aidd realisation fin/);
  assert.match(section, /\*\*Small choice\*\*[^\n]*When in doubt, it is a pending question/);
  assert.match(section, /constat Critique non résolu/);
  assert.match(section, /the questions first, then the grouped test/);
  assert.doesNotMatch(lire(RACINE, "references", "regles-communes.md"), /Petit choix|Small choice/i, "défini une seule fois, dans spirc");
});

// Mots réservés aux consignes (liste partagée avec wiki.test.js).
const { jargon } = require("./jargon");
// Dans un libellé ou un écran, les chemins, le code et les emplacements à remplacer (<epic>) restent permis.
const sansChemins = (texte) => texte.replace(/`[^`]*`/g, " ").replace(/<[^>]*>/g, " ").replace(/\S*\/\S*/g, " ");

test("descriptions des commandes sans jargon", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const description = (lire(fichier).match(/^description:\s*(.*)$/m) || [])[1] || "";
    const m = jargon(description);
    if (m) problemes.push(`${unix(path.relative(DEPOT, fichier))} : ${m[0]}`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("libellés des questions sans jargon : la réponse recommandée et ses alternatives", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const problemes = [];
  for (const { fichier, texte } of TEXTES) {
    for (const ligne of texte.split("\n")) {
      for (const m of ligne.matchAll(/« ((?:[^«»]|«[^«»]*»)+) »/g)) {
        const avant = ligne.slice(0, m.index);
        const apres = ligne.slice(m.index + m[0].length);
        const libelle =
          !/^\d+[a-z]?\. /.test(m[1]) &&
          (/\([Rr]ecommandé/.test(m[1]) || / \/ ?$/.test(avant) || /^ ?\/ /.test(apres) || (/AskUserQuestion/.test(ligne) && /(, |et )$/.test(avant)));
        const j = libelle && jargon(sansChemins(m[1]));
        if (j) problemes.push(`${unix(fichier)} : ${j[0]} dans « ${m[1]} »`);
      }
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("écrans des commandes sans jargon", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const problemes = [];
  // Écrans des commandes et des références (bloc de fin de commande, stratégie de tests…).
  const references = PLUGINS.flatMap((p) => fichiers(path.join(p, "references"), ".md"));
  for (const fichier of [...SKILLS_PAR_PLUGIN, ...references]) {
    // Clôtures lues dans l'ordre : seul le contenu d'un bloc ouvert par ``` ou ```text est un écran (un bloc de code est sauté).
    // Dans readme.md du pack, les blocs ```markdown sont le texte du README du projet de la personne : lus aussi.
    const ecrans = new Set(["", "text", ...(unix(fichier).endsWith("pulse-vibe-next/references/readme.md") ? ["markdown"] : [])]);
    let bloc = null;
    for (const ligne of lire(fichier).split("\n")) {
      const cloture = /^\s*```\s*(\S*)/.exec(ligne);
      if (cloture) {
        bloc = bloc === null ? (ecrans.has(cloture[1]) ? "ecran" : "code") : null;
        continue;
      }
      if (bloc !== "ecran") continue;
      if (/\/pulse:[a-z-]+ →|→ \/pulse:/.test(ligne)) continue; // chemin de commandes
      const j = jargon(sansChemins(ligne));
      if (j) problemes.push(`${unix(path.relative(DEPOT, fichier))} : ${j[0]} dans « ${ligne.trim().slice(0, 60)} »`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("documents lus par la personne sans sigles de méthode", () => {
  for (const f of ["plugins/pulse-vibe/README.md", "docs/memo-commandes.md", "plugins/pulse-vibe/references/fichiers-projet.md", "plugins/pulse-vibe/references/cycle.md"])
    assert.doesNotMatch(lire(DEPOT, f), /\b(INVEST|MoSCoW|Definition of Ready|storytelling)\b|TBD:/, f);
  assert.doesNotMatch(lire(RACINE, "templates", "CLAUDE.md"), /\(\{fuseau_horaire\}\)/, "fuseau horaire écrit en mots");
});

test("README et mémo sans « MVP », « epic » ni « demande de fusion » (hors chemins et code)", () => {
  const problemes = [];
  for (const f of ["plugins/pulse-vibe/README.md", "plugins/pulse-vibe-next/README.md", "docs/memo-commandes.md"]) {
    lire(DEPOT, f).split("\n").forEach((ligne, i) => {
      const m = /\bMVP\b/.exec(sansChemins(ligne)) || /\b(epics?|demandes? de fusion)\b/i.exec(sansChemins(ligne));
      if (m) problemes.push(`${f}:${i + 1} : ${m[0]}`);
    });
  }
  assert.deepStrictEqual(problemes, []);
});

// Ce que la personne lit hors des commandes : documents de son projet (modèles), tableau des fichiers et cycle des commandes,
// verdicts de pulse-aidd etat, messages du garde-fou des commandes.
// Chemins, code, emplacements <…> et commentaires HTML (consignes pour l'IA) exclus.
const motDeMethode = (texte) => /\bMVP\b/.exec(sansChemins(texte)) || /\b(epics?|demandes? de fusion|merge requests?|worktrees?)\b/i.exec(sansChemins(texte));
// Chaînes entre guillemets doubles d'un script, et raisons des verdicts écrites entre accents graves (sans les ${…}).
const chainesDuScript = (source) => [
  ...[...source.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map((m) => m[1]),
  ...[...source.matchAll(/verdict\("R\d+", "[^"]*", `([^`]*)`/g)].map((m) => m[1].replace(/\$\{[^}]*\}/g, " ")),
];

test("modèles et sorties des outils lus par la personne sans « MVP », « epic », « demande de fusion » ni « worktree »", () => {
  const problemes = [];
  const modeles = path.join(RACINE, "templates");
  const documents = [
    ...lister(modeles).filter((f) => f.endsWith(".md")).map((f) => path.join(modeles, f)),
    path.join(DEPOT, "plugins", "pulse-vibe-next", "references", "technical.md"),
    path.join(RACINE, "references", "fichiers-projet.md"),
    path.join(RACINE, "references", "cycle.md"),
  ];
  for (const fichier of documents) {
    // Le lexique explique le mot « worktree » (décision du contrôleur) : seul ce mot y reste permis.
    const lexique = path.basename(fichier) === "lexique.md";
    lire(fichier).replace(/<!--[\s\S]*?-->/g, "").split("\n").forEach((ligne, i) => {
      const m = motDeMethode(lexique ? ligne.replace(/\bworktrees?\b/gi, " ") : ligne);
      if (m) problemes.push(`${path.relative(DEPOT, fichier).split(path.sep).join("/")}:${i + 1} : ${m[0]}`);
    });
  }
  for (const script of ["etat.js", "etat-tableau.js", "guide.js", "garde-commandes.js"]) {
    // Une chaîne d'un seul mot (« worktrees », « --worktree ») est du code : un nom de dossier ou une option de Git.
    // Seul le mot « worktree » y est permis ; les autres mots de méthode restent cherchés.
    for (const chaine of chainesDuScript(lire(RACINE, "scripts", script))) {
      const m = motDeMethode(/\s/.test(chaine.trim()) ? chaine : chaine.replace(/\bworktrees?\b/gi, " "));
      if (m) problemes.push(`scripts/${script} : ${m[0]} dans « ${chaine.slice(0, 60)} »`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("phrases dites à la personne sans « MVP », « worktree » ni « demande de fusion » (commandes du parcours Git et du PRD)", () => {
  // Permis : un titre de section ou de référence cité (lu par l'IA), et la phrase qui explique le mot « worktree ».
  const PERMIS = /^\d+\. |^Travailler dans un worktree$|^Un worktree est /;
  const problemes = [];
  const fichiers = [...["cicd", "pr", "prd", "refine", "status", "implement", "spirc"].map((s) => path.join("skills", s, "SKILL.md")), path.join("references", "worktree.md"), path.join("references", "depot-distant.md"), path.join("references", "envoi.md")];
  for (const f of fichiers) {
    for (const ligne of lire(RACINE, f).split("\n")) {
      for (const m of ligne.matchAll(/« ((?:[^«»]|«[^«»]*»)+) »/g)) {
        const j = /\bMVP\b|\bworktrees?\b|\b(?:demandes? de fusion|merge requests?)\b/i.exec(sansChemins(m[1]));
        if (j && !PERMIS.test(m[1])) problemes.push(`${f.split(path.sep).join("/")} : ${j[0]} dans « ${m[1].slice(0, 60)} »`);
      }
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("lignes « Prochaine étape : », « Résumé » et « Présenter » de toutes les commandes sans « MVP », « epic », « worktree » ni « demande de fusion »", () => {
  // Mêmes exceptions que ci-dessus : un titre cité entre guillemets, la phrase qui explique « worktree » ; chemins et code retirés.
  const PERMIS = /^\d+\. |^Travailler dans un worktree$|^Un worktree est /;
  const problemes = [];
  for (const s of lister(path.join(RACINE, "skills"))) {
    const f = path.join("skills", s, "SKILL.md");
    if (!fs.existsSync(path.join(RACINE, f))) continue;
    lire(RACINE, f).split("\n").forEach((ligne, i) => {
      if (!/Prochaine étape :|Résumé|Présenter|[Nn]ext step:|\b[Ss]ummary\b|\b[Pp]resent\b/.test(ligne)) return;
      const texte = sansChemins(ligne).replace(/« ((?:[^«»]|«[^«»]*»)+) »/g, (tout, cite) => (PERMIS.test(cite) ? " " : tout));
      const j = /\bMVP\b|\bepics?\b|\bworktrees?\b|\b(?:demandes? de fusion|merge requests?)\b/i.exec(texte);
      if (j) problemes.push(`${f.split(path.sep).join("/")}:${i + 1} : ${j[0]}`);
    });
  }
  assert.deepStrictEqual(problemes, []);
});

test("messages du garde-fou sur les branches et les secrets du dépôt sans jargon", () => {
  const source = lire(RACINE, "scripts", "garde-commandes.js");
  for (const cle of ["brancheForcee", "secretsDepot"]) {
    // Le message : ses chaînes "…", de « cle: » à la clé suivante du tableau MESSAGES.
    const bloc = source.split(`\n  ${cle}:`)[1]?.split(/\n  [A-Za-z]+:/)[0];
    assert.ok(bloc, `message ${cle} trouvé`);
    const message = [...bloc.matchAll(/"([^"]*)"/g)].map((m) => m[1]).join("");
    assert.match(message, /^Pulse /, `${cle} : message lu en entier`);
    const j = jargon(sansChemins(message));
    assert.strictEqual(j && j[0], null, `${cle} : ${j && j[0]}`);
  }
});

test("questions et accueil en clair : les anciens libellés ont disparu", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const ANCIENS = /Implémentation via sous-agent|Implémentation directe|Valider et verrouiller|[Ee]xamen renforcé|[Rr]einforced examination|« Renforcé »|« Travailler dans un worktree \(|« Reprendre dans le worktree|AI-Driven Development/;
  assert.deepStrictEqual(TEXTES.filter(({ texte }) => ANCIENS.test(texte)).map(({ fichier }) => unix(fichier)), []);
  for (const f of [["templates", "CLAUDE.md"], ["skills", "init", "assets", "banniere.txt"]]) assert.doesNotMatch(lire(RACINE, ...f), /AI-Driven/, f.join("/"));
  assert.doesNotMatch(lire(RACINE, "templates", "plan.md"), /kanban/i);
  assert.doesNotMatch(lire(RACINE, "templates", "CLAUDE.md"), /kanban/i);
});

test("les envois, fusions et récupérations soumis à l'accord sont annoncés en une phrase", () => {
  const ANNONCE = /Claude Code (va|vous) (vous )?demander/;
  for (const [fichier, motif] of [
    [["skills", "commit", "SKILL.md"], /### 7\. Send[\s\S]*Claude Code va vous demander/],
    [["skills", "pr", "SKILL.md"], /Claude Code va vous demander l'accord pour \x60git pull\x60 : c'est ce qui récupère la dernière version[\s\S]*Claude Code va vous demander l'accord pour envoyer/],
    [["skills", "deploy", "SKILL.md"], /## 4\. Update\s+1\. \*\*Commits to send\*\*[^\n]*announce: « Claude Code va vous demander/],
    [["skills", "cicd", "SKILL.md"], /Announce: « Claude Code va vous demander[^\n]*Then send it \(\x60git push\x60/],
    [["references", "worktree-dossier.md"], /\*\*Merge\*\*:[\s\S]*Claude Code va vous demander/],
  ]) {
    const texte = lire(RACINE, ...fichier);
    assert.match(texte, ANNONCE, fichier.join("/"));
    assert.match(texte, motif, fichier.join("/"));
  }
});

test("deploy : chaque envoi est annoncé avant la demande d'accord, dans sa section, références par mode comprises", () => {
  const fichiers = [path.join(RACINE, "skills", "deploy", "SKILL.md"), ...["premiere.md", "production.md", "variables.md"].map((f) => path.join(RACINE, "skills", "deploy", "references", f))];
  const sections = fichiers.flatMap((f) => lire(f).split(/^#{2,4} /m).filter((s) => /git push/.test(s)).map((s) => [path.basename(f), s]));
  assert.ok(sections.length >= 4, "sections avec envoi");
  for (const [f, s] of sections) assert.match(s, /Claude Code va vous demander l'accord|Chaque envoi déclenche une demande d'accord/, `${f} : ${s.slice(0, 30)}`);
});

test("deploy : porte officielle chargée par mode, mise à jour qui vérifie aussi un envoi déjà fait, preuve relue, vitesse sans l'étape perf", () => {
  const contexte = contexteCharge("deploy");
  for (const titre of ["The remote repository", "Keep a secret's value out of the conversation", "Example CI to adapt"]) assert.ok(!contexte.includes(`===== ${titre} =====`), `contexte deploy sans « ${titre} »`);
  const deploy = lire(RACINE, "skills", "deploy", "SKILL.md");
  const choisir = deploy.split("### 2. Choose the mode")[1].split("\n### 3.")[0];
  for (const attendu of ["`pulse-aidd reference deploy/premiere.md`", "`pulse-aidd pile contexte deploy-premiere`", "`pulse-aidd reference deploy/production.md`", "`pulse-aidd pile contexte deploy-production`"])
    assert.ok(choisir.includes(attendu), `§ 2 : ${attendu}`);
  const controles = deploy.split("### 1. Checks before sending")[1].split("\n### 2.")[0];
  assert.match(controles, /`pulse-aidd preuve etat --exiger suite --exiger construction`[^\n]*`pulse-aidd preuve lancer --portee suite --construire`/);
  const miseAJour = deploy.split("### 4. Update")[1].split("\n### ")[0];
  assert.match(miseAJour, /`git status --porcelain=v2 --branch`[^\n]*`# branch\.ab \+N -M`/, "commits à envoyer lus par git status, stable (non traduit), sous Bash comme sous PowerShell");
  assert.doesNotMatch(miseAJour, /status -sb|\[ahead/, "git status -sb est traduit");
  assert.doesNotMatch(miseAJour, /@\{u\}/, "@{u} est une table de hachage pour PowerShell");
  assert.match(miseAJour, /Everything already sent: say so, and go to point 3\./);
  const tout = skillTexte("deploy");
  assert.doesNotMatch(tout, /etape perf/, "la mesure de vitesse en deux commandes");
  const premiere = lire(RACINE, "skills", "deploy", "references", "premiere.md");
  assert.match(premiere, /`pulse-aidd perf cle`[^\n]*`pulse-aidd perf mesurer <adresse du site> --passages 3 --json docs\/performance\/mesures\/<AAAA-MM-JJ>\.json`/);
  assert.match(premiere, /`pulse-aidd reference deploy\/variables\.md`/);
  const variables = lire(RACINE, "skills", "deploy", "references", "variables.md");
  assert.match(variables, /`pulse-aidd pile contexte deploy-variables`/);
  assert.match(variables, /`pulse-aidd reference secrets\/sans-conversation\.md`/);
  assert.match(variables, /`pulse-aidd secrets redeployer --env production`/);
  assert.match(lire(RACINE, "skills", "deploy", "references", "production.md"), /`pulse-aidd etape cicd --sans-communes`/);
  assert.match(deploy.split("### 6. Close")[1], /suggest `\/pulse:seo lancer` \(it checks the essentials and links Search Console\)/);
  assert.doesNotMatch(deploy, /search-console relier/, "/pulse:seo lancer relie Search Console lui-même");
  const motifs = motifsBash(path.join(RACINE, "skills", "deploy", "SKILL.md"));
  for (const retire of ["git grep -l *", "pulse-aidd secrets historique*"]) assert.ok(!motifs.includes(retire), `deploy : Bash(${retire}) sans emploi`);
  assert.ok(motifs.some((m) => couvre(m, "pulse-aidd pile contexte deploy-premiere")), "deploy : consignes du pack par mode");
});

test("commit nomme la forme `git commit -m`, annuler passe par `pulse-aidd annuler`, et commit utilise `git remote -v`", () => {
  assert.match(lire(RACINE, "skills", "annuler", "SKILL.md"), /pulse-aidd annuler defaire/);
  const commit = lire(RACINE, "skills", "commit", "SKILL.md");
  assert.match(commit, /git commit -m "<sujet>" -m "<corps>"/);
  assert.doesNotMatch(commit, /`git remote`/);
  assert.match(commit, /`git remote -v`/);
  assert.match(commit, /finishes the plan outside `\/pulse:spirc`[^\n]*`\/pulse:security`/, "plan fini à la main : l'audit de sécurité proposé une fois");
});

test("prd, us, spec, plan et refine lisent et écrivent leurs documents sans demande d'autorisation", () => {
  const attendus = {
    prd: ["Read", "Glob", "Grep", "Write(docs/prd.md)", "Edit(docs/prd.md)", "Write(aidd_docs/tasks/in-progress.md)", "Edit(aidd_docs/tasks/in-progress.md)"],
    us: ["Read", "Glob", "Grep", "Write(docs/user-stories.md)", "Edit(docs/user-stories.md)", "Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)"],
    spec: ["Read", "Glob", "Grep", "Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)", "Edit(docs/user-stories.md)", "Edit(docs/prd.md)"],
    plan: ["Read", "Glob", "Grep", "Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)"],
    refine: ["Read", "Glob", "Grep", "Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)", "Edit(docs/prd.md)", "Edit(docs/user-stories.md)"],
  };
  for (const [skill, outils] of Object.entries(attendus)) {
    const ligne = (skillTexte(skill).match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
    const jetons = ligne.match(/[A-Za-z]+(?:\([^)]*\))?/g) || [];
    for (const outil of [...outils, "Write(docs/lexique.md)", "Edit(docs/lexique.md)"]) assert.ok(jetons.includes(outil), `${skill} : ${outil} manquant`);
  }
});

test("les commandes qui écrivent des documents, ou enchaînent des étapes qui le font, les écrivent sans demande d'autorisation", () => {
  const attendus = {
    brainstorm: ["Write(docs/brief.md)", "Edit(docs/brief.md)"],
    init: ["Write(docs/brief.md)", "Write(docs/prd.md)", "Write(docs/user-stories.md)", "Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)", "Write(docs/lexique.md)"],
    nouveau: ["Write(docs/brief.md)", "Write(docs/prd.md)", "Write(docs/user-stories.md)", "Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)", "Write(docs/lexique.md)"],
    spirc: ["Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)", "Edit(docs/prd.md)", "Edit(docs/user-stories.md)", "Write(docs/lexique.md)"],
    implement: ["Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)", "Edit(docs/prd.md)"],
    review: ["Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)"],
    commit: ["Write(aidd_docs/tasks/**)", "Edit(aidd_docs/tasks/**)"],
  };
  for (const [skill, outils] of Object.entries(attendus)) {
    const ligne = (skillTexte(skill).match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
    const jetons = ligne.match(/[A-Za-z]+(?:\([^)]*\))?/g) || [];
    for (const outil of outils) assert.ok(jetons.includes(outil), `${skill} : ${outil} manquant`);
  }
  assert.match(lire(RACINE, "references", "examen.md"), /Claude Code then asks the user's agreement to start the application/);
});

// Un nom de fichier seul (Edit(CLAUDE.md)) vaut à toute profondeur ; ./ l'ancre à la racine du projet. Edit couvre aussi la création.
// Les commandes de pulse-skills qui écrivent une skill écrivent aussi dans .claude/skills/ du projet.
const ECRIVENT_SKILLS = ["skill-creator", "optimize-skill"];
test("allowed-tools : les écritures autorisées d'avance restent dans docs/ et aidd_docs/, plus ./CLAUDE.md et ./README.md à la racine (écriture autorisée), et .claude/skills/ pour les commandes qui écrivent une skill", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const ligne = (lire(fichier).match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
    for (const [, outil, motif] of ligne.matchAll(/\b(Write|Edit|MultiEdit)\(([^)]*)\)/g)) {
      const document = /^(docs|aidd_docs)\/\S+$/.test(motif) && !motif.split("/").includes("..");
      const racine = outil === "Edit" && /^\.\/(CLAUDE|README)\.md$/.test(motif);
      const skills = motif === ".claude/skills/**" && ECRIVENT_SKILLS.includes(path.basename(path.dirname(fichier)));
      if (!document && !racine && !skills) problemes.push(`${path.relative(DEPOT, fichier).split(path.sep).join("/")} : ${outil}(${motif})`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("tests automatiques : installer un outil de test est recommandé quand la pile en a un", () => {
  const texte = lire(RACINE, "references", "tests-automatiques.md");
  assert.match(texte, /« Installer un outil de test \(Recommandé\) »/);
  assert.match(texte, /« Utiliser le lanceur de tests intégré \(Recommandé\) »/);
  assert.match(texte, /`node --test`/);
  const sansTests = texte.split("\n").filter((l) => l.includes("« Sans tests automatiques (Recommandé) »"));
  assert.strictEqual(sansTests.length, 1, "un seul cas recommande de se passer de tests");
  assert.match(sansTests[0], /no code to test automatically/);
  const choix = lire(RACINE, "skills", "tech", "references", "choix-techniques.md");
  assert.match(choix, /otherwise the language's built-in test runner/);
  assert.match(texte, /« Utiliser le lanceur de tests intégré \(Recommandé\) » \(« l'outil de test fourni avec le langage, rien à installer »\)/);
  assert.match(texte, /nor a runner built into the language: « Installer un outil de test \(Recommandé\) »/, "repli : du code, ni outil documenté ni lanceur intégré");
  assert.match(lire(RACINE, "references", "tests-outil.md"), /1\. Choose the tool recommended [^\n]*or the runner built into the language \("Automated tests", § 2\)/);
  // TypeScript : mêmes conditions dans la référence des tests et dans « Choisir l'outil de test » de la démarche de tech, écrite une fois.
  const ts = "for TypeScript with Node.js 22.19 or later when the code sticks to erasable syntax, imports its files with the `.ts` extension and uses no path aliases, otherwise the test tool recommended for the stack";
  assert.ok(texte.includes(ts), "référence : TypeScript");
  assert.ok(choix.includes(ts), "tech/choix-techniques.md : TypeScript");
  assert.match(choix, /^## Choose the test tool$/m);
  assert.ok(!lire(RACINE, "skills", "tech", "SKILL.md").includes(ts), "tech/SKILL.md renvoie à la démarche");
});

test("modèle CLAUDE.md, agents et références cohérents entre eux", () => {
  const claude = lire(RACINE, "templates", "CLAUDE.md");
  assert.doesNotMatch(claude, /only on request/);
  assert.match(claude, /the `\/pulse:spirc` loop/);
  assert.doesNotMatch(claude, /`\/pulse:implement` loops?/);
  assert.doesNotMatch(claude, /work traces per session/);
  // Décision 4 : à la fin de « Commandes », la ligne qui fait proposer /pulse:status et /pulse:refine ; les commandes restent tapées par la personne.
  const commandes = claude.split(/^## Commandes\s*$/m)[1].split(/^## /m)[0];
  assert.match(commandes, /what to do next, `\/pulse:status`/);
  for (const c of ["fix", "review", "test", "explain", "nouveau", "ui"]) assert.ok(commandes.includes("`/pulse:" + c + "`"), `la consigne de routage propose /pulse:${c}`);
  assert.match(commandes, /change a plan, `\/pulse:refine <US-XXX>`/);
  assert.match(commandes.trim().split("\n").pop(), /`\/pulse:\*` commands run when the user types them\.$/, "dernière ligne de « Commandes »");
  // Hors d'une commande, aucune règle commune n'est chargée : le modèle n'y renvoie pas.
  assert.doesNotMatch(claude, /Pulse common rules|Pulse implementation rules/);
  assert.match(lire(RACINE, "agents", "explorer.md").match(/^description:.*$/m)[0], /\(Pulse commands\)\.$/);
  for (const r of ["ui/registres.md", "ui/regles-ui.md", "ui/anti-patterns.md"]) assert.ok(skillTexte("ui").includes(`pulse-aidd reference ${r}`), `ui : pointeur ${r}`);
  assert.doesNotMatch(skillTexte("ui"), /trois références|quatre références|\b(?:three|four) references/);
  // Après un compactage, les références chargées à une étape précédente se rechargent, action par action (dans les premières lignes, gardées).
  const rechargement = skillTexte("ui").split("\n").find((l) => /compaction/.test(l)) || "";
  assert.ok(skillTexte("ui").indexOf(rechargement) < 3000, "ui : rechargement des références dans le haut du fichier");
  for (const attendu of ["identite", "polish", "pulse-aidd reference ui/registres.md", "pulse-aidd reference ui/regles-ui.md", "pulse-aidd reference ui/anti-patterns.md"])
    assert.ok(rechargement.includes(attendu), `ui : rechargement après compactage : ${attendu}`);
});

test("la règle deny se propose en clair : le bloc JSON se montre seulement sur demande", () => {
  for (const [s, texte] of [["init", lire(RACINE, "references", "autorisations.md")], ["secrets", lire(RACINE, "skills", "secrets", "SKILL.md")]]) {
    assert.doesNotMatch(texte, /montrer le bloc|\bshow the (?:JSON )?block\b(?![^.]*on request)/i, `${s} : ne plus montrer le bloc d'office`);
    assert.match(texte, /block[^.]*on request/i, `${s} : le bloc reste disponible sur demande`);
  }
});

test("production : retour arrière dans le modèle technical.md et dans deploy ; variables propres à chaque environnement", () => {
  const modele = lire(RACINE, "skills", "tech", "assets", "technical.md");
  assert.match(modele, /\n## Retour arrière\n/);
  assert.ok(modele.indexOf("## Retour arrière") < modele.indexOf("## Référencement"), "après « Hébergement et mise en ligne »");
  const deploy = skillTexte("deploy");
  assert.match(deploy, /« Retour arrière » section of `docs\/technical\.md`/);
  assert.match(deploy, /`pulse-aidd reference secrets\/sans-conversation\.md`/);
  assert.match(lire(RACINE, "references", "secrets", "sans-conversation.md"), /propre à chaque environnement/);
  assert.match(lire(RACINE, "references", "secrets", "sans-conversation.md"), /--meme-valeur/);
});

test("mise en production : une sonde de disponibilité est proposée et notée", () => {
  assert.match(skillTexte("deploy"), /\*\*Monitoring\*\*/);
  assert.match(lire(RACINE, "skills", "tech", "assets", "technical.md"), /^- Surveillance : /m);
});

test("règles communes : le noyau seul ; fichiers du projet et cycle dans leurs références, tâches, relecture et réalisation dans leurs modules", () => {
  const communes = lire(RACINE, "references", "regles-communes.md");
  for (const titre of ["## 1. Who you are talking to", "## 3. The method's guardrails", "## 4. End-of-command format"])
    assert.ok(communes.includes(titre), titre);
  for (const [titre, module] of [["Each finding of a review", "regles-relecture.md"], ["**Discovery mode**", "regles-realisation.md"], ["## Keep a record", "regles-realisation.md"], ["**Filing**", "regles-taches.md"]]) {
    assert.ok(!communes.includes(titre), `noyau : « ${titre} » sorti vers ${module}`);
    assert.ok(lire(RACINE, "references", module).includes(titre), `${module} : ${titre}`);
  }
  assert.match(lire(RACINE, "references", "regles-relecture.md"), /^\| Severity \| Handling \|$/m, "regles-relecture.md : le tableau des gravités");
  assert.ok(!communes.includes("| File | Produced by | Content |"), "tableau des fichiers sorti des règles communes");
  assert.ok(!communes.includes("/pulse:init → /pulse:brainstorm"), "cycle sorti des règles communes");
  assert.ok(communes.includes("pulse-aidd reference fichiers-projet.md"), "renvoi vers les fichiers du projet");
  assert.ok(communes.includes("pulse-aidd reference cycle.md"), "renvoi vers le cycle");
  const fichiersProjet = lire(RACINE, "references", "fichiers-projet.md");
  assert.ok(fichiersProjet.includes("| File | Produced by | Content |"));
  assert.ok(fichiersProjet.split("\n").filter((l) => l.startsWith("| `")).length >= 30, "les lignes du tableau");
  for (const f of ["`CLAUDE.md`", "`docs/technical.md`", "`aidd_docs/tasks/in-progress.md`", "`docs/lexique.md`", "`aidd_docs/memory/internal/decisions/`"])
    assert.ok(fichiersProjet.includes(`| ${f} |`), f);
  const cycle = lire(RACINE, "references", "cycle.md");
  assert.ok(cycle.includes("/pulse:init → /pulse:brainstorm"));
  assert.ok(cycle.includes('`/pulse:spirc <US-XXX> [tâche | "demande"]`'));
});

test("une étape enchaînée par une commande se charge sans les règles communes", () => {
  const sources = [...fichiers(path.join(RACINE, "skills"), ".md"), ...fichiers(path.join(RACINE, "references"), ".md")];
  const problemes = [];
  for (const f of sources) {
    const corps = lire(f).replace(/^---\n[\s\S]*?\n---\n/, "");
    for (const m of corps.matchAll(/pulse-aidd etape (\S+)( --sans-(?:communes|noyau)| --tache)?/g))
      if (!m[2]) problemes.push(`${path.relative(DEPOT, f)} : pulse-aidd etape ${m[1]}`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("les sous-commandes etape, reference, qualite et tests citées par un skill sont permises par son allowed-tools", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const motifs = motifsBash(fichier);
    const corps = lire(fichier).replace(/^---\n[\s\S]*?\n---\n/, "");
    for (const [, citation] of corps.matchAll(/`(pulse-aidd (?:etape|reference|qualite|tests)\b[^`]*)`/g)) {
      const commande = essai(citation);
      if (!motifs.some((m) => couvre(m, commande))) problemes.push(`${path.relative(DEPOT, fichier)} : ${commande}`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("règles communes : les documents du projet restent appliqués par les commandes qui écrivent", () => {
  const { spawnSync } = require("child_process");
  for (const commande of ["implement", "spec", "spirc"]) {
    const r = spawnSync("bash", ["bin/pulse-aidd", "contexte", commande], { cwd: RACINE, encoding: "utf8" });
    for (const doc of ["docs/design.md", "docs/seo.md", "docs/textes", "docs/voix.md"])
      assert.ok(r.stdout.includes(doc), `${commande} : ${doc}`);
  }
});

test("les lectures de fichiers-projet.md, cycle.md, gestes.md et secrets/fuite.md, citées par les règles communes, sont permises dans chaque skill", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    const motifs = motifsBash(fichier);
    for (const ref of ["fichiers-projet.md", "cycle.md", "gestes.md", "secrets/fuite.md"])
      if (!motifs.some((m) => couvre(m, `pulse-aidd reference ${ref}`))) problemes.push(`${path.relative(DEPOT, fichier)} : ${ref}`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("allowed-tools : aucun motif `contexte <autre>` sans emploi, aucune paire `x` et `x *`", () => {
  const texteSkill = (s) => lire(RACINE, "skills", s, "SKILL.md").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, ""); // le corps seul : les motifs allowed-tools ne sont pas des citations
  const enchainees = (depart) => {
    const vues = new Set([depart]);
    const aVoir = [depart];
    while (aVoir.length) {
      for (const c of citationsOutil(texteSkill(aVoir.pop()))) {
        const etape = (c.match(/^pulse-aidd etape ([a-z][a-z-]*)(?: --sans-(?:communes|noyau))?$/) || [])[1];
        if (etape && SKILLS.has(etape) && !vues.has(etape)) {
          vues.add(etape);
          aVoir.push(etape);
        }
      }
    }
    return [...vues];
  };
  const problemes = [];
  for (const skill of SKILLS) {
    const motifs = motifsBash(path.join(RACINE, "skills", skill, "SKILL.md"));
    const citees = new Set(enchainees(skill).flatMap((s) => [...texteSkill(s).matchAll(/pulse-aidd contexte ([a-z][a-z-]*)/g)].map((m) => m[1])));
    for (const motif of motifs) {
      const cible = (motif.match(/^pulse-aidd contexte ([a-z][a-z-]*)$/) || [])[1];
      if (cible && cible !== skill && !citees.has(cible)) problemes.push(`${skill} : Bash(${motif}) sans emploi`);
      if (!motif.endsWith("*") && motifs.includes(`${motif} *`)) problemes.push(`${skill} : Bash(${motif}) doublé par Bash(${motif} *)`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

test("checklist sécurité : chargée par les agents qui relisent, plus recopiée dans les délégations", () => {
  // La sécurité se contrôle une fois, à la fin de la réalisation : seul l'auditeur charge la checklist.
  assert.ok(!lire(RACINE, "agents", "reviewer.md").includes("checklist-securite.md"), "le reviewer laisse la checklist à l'auditeur");
  for (const agent of ["security-auditor"]) {
    const texte = lire(RACINE, "agents", `${agent}.md`);
    assert.ok(texte.includes("pulse-aidd reference checklist-securite.md"), `${agent} charge la checklist`);
    const entete = texte.match(/^---\n([\s\S]*?)\n---/)[1];
    const liste = (cle) => ((entete.match(new RegExp(`^${cle}:\s*(.*)$`, "m")) || [])[1] || "").split(",").map((t) => t.trim()).filter(Boolean);
    const permis = liste("tools");
    assert.ok(permis.length ? permis.includes("Bash") : !liste("disallowedTools").includes("Bash"), `${agent} a Bash`);
  }
  for (const fichier of [["skills", "review", "SKILL.md"], ["skills", "spirc", "SKILL.md"], ["skills", "security", "SKILL.md"], ["references", "examen.md"]])
    assert.doesNotMatch(lire(RACINE, ...fichier), /checklist sécurité complète|\b(?:full|complete|whole) security checklist/i, fichier.join("/"));
});

test("auditeur de sécurité : deux portées, projet (/pulse:security) ou realisation (une fois, à la fin), données par la délégation", () => {
  const auditeur = lire(RACINE, "agents", "security-auditor.md");
  assert.match(auditeur.match(/^description:.*$/m)[0], /the project, or what an implementation changed/);
  const portee = (auditeur.split(/^## Scope$/m)[1] || "").split(/^## /m)[0];
  assert.ok(portee, "section « ## Portée »");
  assert.match(portee, /\*\*`realisation`\*\* \(`\/pulse:spirc`, security audit at the end of an implementation/, "la portée realisation dit qui la demande");
  assert.match(portee, /\*\*`projet`\*\*/);
  const fin = portee.split("**`realisation`**")[1] || "";
  assert.ok(fin, "portée `realisation`");
  for (const point of ["S3", "S4", "S9", "S11", "S12", "S13"]) assert.ok(fin.includes(point), `portée realisation : ${point} en premier`);
  assert.match(fin, /the points these files touch/);
  assert.match(auditeur, /S1 à S13, tous présents ; en portée `realisation`, une ligne par point ⚠️ ou ⛔[^\n]*« — hors de la réalisation »/);
  assert.match(portee, /gives the scope; without one: `projet`/, "portée par défaut");
  assert.match(fin, /in step 2, the inventory of these files and their call path/, "portée realisation : inventaire limité");
  assert.doesNotMatch(auditeur, /`tache`|-x\b/, "plus de portée tâche");
  const auditFin = lire(RACINE, "references", "audit-fin.md");
  assert.match(auditFin, /\*\*`pulse:security-auditor`\*\*, scope `realisation`/);
  assert.match(auditFin, /Two groups of tests join the user's test:\n(?:\n|- [^\n]*\n)*- the auditor's « Fiche du cambrioleur » tests: after/, "les tests de l'auditeur rejoignent le test de la personne");
  assert.match(auditFin, /`aidd_docs\/securite\/<AAAA-MM-JJ>-<US-XXX>\.md`/, "un rapport à part");
  assert.doesNotMatch(auditFin, /checklist-securite\.md/, "audit-fin.md : l'agent charge la checklist lui-même");
  const examen = lire(RACINE, "references", "examen.md");
  assert.match(examen, /Security is checked once, at the end of the implementation/);
  assert.doesNotMatch(examen, /(?:portée|scope) `tache`|contrôle de sécurité à chaque tâche|security (?:check|review|audit) (?:at|on|for|of|after) (?:each|every) task/);
  const security = lire(RACINE, "skills", "security", "SKILL.md");
  const delegation = security.split("\n").find((l) => l.includes("Agent tool with **`pulse:security-auditor`**"));
  assert.match(delegation, /scope `projet`/);
  assert.doesNotMatch(delegation, /checklist-securite\.md|PLAN-SPEC/, "security : l'agent lit lui-même les documents et la checklist");
});

test("la boucle sur le plan vit dans spirc seule : commit chargée une fois par déroulé", () => {
  const spirc = lire(RACINE, "skills", "spirc", "SKILL.md");
  // L'étape commit sert aux prérequis (modifications à enregistrer d'abord) ; la boucle a sa fiche courte, spirc/commit.md, chargée une fois.
  const boucle = lire(RACINE, "skills", "spirc", "references", "boucle.md");
  assert.strictEqual((spirc.match(/pulse-aidd etape commit --sans-communes/g) || []).length, 1, "spirc : commit chargée une fois par déroulé");
  assert.strictEqual((boucle.match(/pulse-aidd etape commit/g) || []).length, 0, "boucle : l'étape commit entière reste hors de la boucle");
  assert.match(boucle, /First task: load `pulse-aidd reference spirc\/commit\.md`[^\n]*serves every task/);
  for (const ref of ["pulse-aidd reference worktree.md", "pulse-aidd reference worktree-dossier.md", "pulse-aidd reference tests-dabord.md", "pulse-aidd reference spirc/boucle.md deleguer.md"])
    assert.strictEqual(spirc.split(ref).length - 1, 1, ref);
  for (const ref of ["pulse-aidd reference examen.md filet.md", "pulse-aidd reference memoire.md"]) assert.strictEqual(boucle.split(ref).length - 1, 1, ref);
});

test("devant vous : le marqueur porte --devant et la sortie de l'étape de réalisation (fiche du pack comprise) se lit avant le premier fichier", () => {
  const ligne = (texte, motif) => texte.split("\n").find((l) => motif.test(l)) || "";
  for (const [skill, motifDevant] of [["implement", /^\*\*In front of the user\*\*/], ["spirc", /With `-d`, or when the agent is unavailable \(in both cases, marker started with `--devant`\):/]]) {
    const texte = lire(RACINE, "skills", skill, "SKILL.md");
    assert.match(ligne(texte, /^\*\*Implementation marker\*\*/), /`--devant`/, `${skill} : la ligne du marqueur cite --devant`);
    const devant = ligne(skill === "spirc" ? lire(RACINE, "skills", "spirc", "references", "boucle.md") : texte, motifDevant);
    assert.match(devant, /`--devant`/, `${skill} : la ligne « devant vous » cite --devant`);
    assert.match(devant, /`pulse-aidd realisation etape <Tn> realisation`[^.]*stack pack sheet[^.]*in full[^.]*before writing the first file/, `${skill} : la sortie de l'étape se lit en entier avant le premier fichier`);
  }
});

test("devant vous : la fiche donnée par l'étape de réalisation tient lieu de l'appel pile contexte implement de l'implementer", () => {
  const pack = (lire(RACINE, "agents", "implementer.md").match(/## Stack pack\n\n([^\n]*)\n/) || [])[1] || "";
  assert.match(pack, /`pulse-aidd pile contexte implement`/);
  assert.match(pack, /In front of the user \(the conversation implements the task without a subagent\), the output of the implementation step \(`realisation etape <Tn> realisation`, run by the command\) already gives this sheet: it replaces this call\./);
});

test("rappel après compaction : chaque commande pulse-aidd qu'il peut écrire pour spirc et implement est autorisée d'avance", () => {
  const { ecrire, rappel } = require(path.join(RACINE, "scripts", "realisation.js"));
  const os = require("os");
  const maintenant = new Date().toISOString();
  const problemes = [];
  for (const commande of ["spirc", "implement"]) {
    const motifs = motifsBash(path.join(RACINE, "skills", commande, "SKILL.md"));
    for (const devant of [false, true])
      for (const [tache, etape] of [["", ""], ["T2", "test"], ["T2", "realisation"], ["T2", "examen"], ["T2", "commit"], ["US-004", "test-groupe"]]) {
        const d = fs.mkdtempSync(path.join(os.tmpdir(), "pulse-rappel-"));
        ecrire(d, { us: "US-004", commande, rythme: "complet", autonome: false, devant, tache, etape, questions: 0, debut: maintenant, maj: maintenant });
        const cites = citationsOutil(rappel(d));
        if (!cites.length) problemes.push(`${commande} : rappel sans commande à relancer`);
        for (const c of cites) if (!motifs.some((m) => couvre(m, c))) problemes.push(`${commande} (devant ${devant}, ${etape || "aucune étape"}) : « ${c} » non autorisée`);
        fs.rmSync(d, { recursive: true, force: true });
      }
  }
  assert.deepStrictEqual(problemes, []);
});

test("la réalisation dans la conversation s'appelle « devant vous » (`-d`) partout, plus « mode direct »", () => {
  assert.deepStrictEqual(TEXTES.filter(({ texte }) => /mode direct|direct mode/i.test(texte)).map(({ fichier }) => fichier), []);
});

test("implement relancé sur une tâche [~] au code commencé : le marqueur fait reprendre la réalisation, pas la relecture", () => {
  const texte = skillTexte("implement");
  const prerequis = texte.slice(texte.indexOf("- Task already `[~]`"), texte.indexOf("- Task « Mettre en ligne"));
  assert.match(prerequis, /`pulse-aidd realisation` shows `commande: implement`, `us: <US-XXX>`, `tache: <Tn>`, `etape: realisation` or `test`, without `perime: oui`/);
  assert.match(prerequis, /resume at § 2/);
  assert.ok(prerequis.indexOf("pulse-aidd realisation") < prerequis.indexOf("pulse-aidd revue <Tn>"), "le marqueur se lit avant pulse-aidd revue");
  // Reprise au § 2, § 0 sauté : les tests figés à l'index rappellent les tests d'abord, la phase « Vert » n'est pas sautée.
  assert.match(prerequis, /test files are already staged \(`git diff --cached --name-only`\) \| these are the frozen tests of tests first: resume at "Green: implement"/);
  assert.ok(motifsBash(path.join(RACINE, "skills", "implement", "SKILL.md")).some((m) => couvre(m, "git diff --cached --name-only")), "implement : git diff autorisé");
  // Filet quoi qu'il arrive : l'examen exige une preuve à jour et verte.
  assert.match(lire(RACINE, "references", "examen.md"), /a proof « à jour » and ✅ \(code 0\): a ❌, outdated or absent proof is never a proof/);
});

test("implement réalise une tâche : sans tâche il propose /pulse:spirc, plus de boucle.md, aucun texte ne dit qu'il boucle sur un plan", () => {
  assert.ok(!fs.existsSync(path.join(RACINE, "skills", "implement", "references", "boucle.md")), "boucle.md supprimée");
  const implement = skillTexte("implement");
  assert.match(implement, /\*\*Without a task\*\*: say in one sentence that the whole plan is chained with `\/pulse:spirc <US-XXX>`, typed by the user/);
  assert.match(implement, /« Réaliser seulement <Tn> – <titre> ici »/);
  assert.match(implement, /« Je tape \/pulse:spirc US-XXX pour enchaîner tout le plan \(Recommandé\) »/);
  assert.doesNotMatch(implement, /boucle\.md|Boucle sur tout le plan|sans tâche, boucler|[Ll]oop (?:over|on|through) the whole plan|without a task, loop/);
  const entete = lire(RACINE, "skills", "implement", "SKILL.md").match(/^allowed-tools:.*$/m)[0];
  assert.doesNotMatch(entete, /pulse-aidd (etape|contexte) (commit|review)|pulse-aidd contexte pr|git commit|gh pr ready|glab mr update/, "implement n'enchaîne plus ni relecture ni commit");
  // Décision 10 : en coulisse, le rapport de l'implementer et le contrôle de fin de tour font foi ; une erreur lui revient (deleguer.md), deux essais.
  assert.match(implement, /\*\*Behind the scenes\*\*: rely on « Vérifications lancées » and « Tests » in the implementer's report and on the end-of-turn check; do not rerun/);
  assert.match(implement, /rerun the implementer with the list \(`deleguer\.md`, a fix\), two attempts at most/);
  assert.match(implement, /the independent proof will come from `\/pulse:review`/);
  const problemes = [];
  for (const { fichier, texte } of TEXTES) {
    if (texte.split("\n").some((l) => /\/pulse:implement[^\n]{0,80}(boucle|tout le plan|toutes les tâches|\bloops?\b|whole plan|all the tasks|every task)/i.test(l) && !l.includes("/pulse:spirc"))) problemes.push(fichier);
    if (/implement\/boucle\.md/.test(texte)) problemes.push(`${fichier} (boucle.md)`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("auto-fix : la règle anti-affaiblissement reste aux consignes du fixer, le message n'a pas à la recopier ; autorisations réduites à l'emploi", () => {
  const autofix = lire(RACINE, "skills", "auto-fix", "SKILL.md");
  assert.doesNotMatch(autofix, /Rappeler dans chaque message|(?:Recall|Repeat|Restate|Remind)[^\n]{0,20} in (?:each|every) message/i);
  assert.doesNotMatch(autofix, /restent interdites les « corrections » qui les affaiblissent|["“«] ?fixes ?["”»] that weaken/);
  assert.match(lire(RACINE, "agents", "fixer.md"), /Fix the cause itself, at its source\*\*, keeping intact the lint rules/);
  const entete = autofix.match(/^allowed-tools:.*$/m)[0];
  assert.doesNotMatch(entete, /pulse-aidd (modele|tests|scenarios|pile recette|pile reference)/, "motifs sans emploi retirés (reference * reste : les règles communes citent des références ; qualite sert à la section « Correction de comportement » du fixer)");
});

test("fixer : la réponse a sa place pour la preuve et pour une autre solution ; fix relit aussi ses changements", () => {
  const format = (lire(RACINE, "agents", "fixer.md").match(/## Reply format\n\n```\n([\s\S]*?)```/) || [])[1] || "";
  assert.match(format, /^## Preuve\n- `<commande>` → <résultat copié> \(ou « preuve à refaire par la personne »\)$/m);
  assert.match(format, /## À signaler\n- <seulement si besoin : pack de pile non installé, code corrigé sans la fiche ; « Une autre solution paraît nécessaire : … »>/);
  const fix = lire(RACINE, "skills", "fix", "SKILL.md");
  assert.match(fix, /Review its report and changes \(`git diff -- <fichiers>`\): they keep to the chosen solution\./);
  assert.match(fix.match(/^allowed-tools:.*$/m)[0], /Bash\(git diff \*\)/);
});

test("fix confie la correction décidée au fixer, élargi aux corrections de comportement (décision 17)", () => {
  const fixer = lire(RACINE, "agents", "fixer.md");
  const fix = lire(RACINE, "skills", "fix", "SKILL.md");
  const description = fixer.match(/^description: (.*)$/m)[1];
  assert.match(description, /a behavior fix already decided/);
  assert.match(fixer, /^## Behavior fix \(sent by \/pulse:fix\)$/m);
  const section = (fixer.match(/## Behavior fix[^\n]*\n([\s\S]*?)(?=\n## |$)/) || [])[1] || "";
  assert.match(section, /the cause found, the solution retained with the user/);
  assert.match(section, /pulse-aidd qualite <famille>/);
  assert.match(section, /Another solution seems necessary: report it without applying it/);
  assert.match(fixer, /Fix the cause itself, at its source/, "règle anti-affaiblissement gardée pour tous les cas");
  assert.match(fixer.match(/## Received information\n\n([^\n]*)\n/)[1], /cause found|solution retained/, "champs de la correction de comportement annoncés");
  assert.match(fix.match(/^allowed-tools:.*$/m)[0], /Bash\(pulse-aidd agent fixer\)/);
  assert.match(fixer, /changes the app's behavior, report it instead of applying it, unless the message gives it as the solution retained with the user \(section "Behavior fix"\)/);
  assert.match(section, /without a proof command, or if the proof is a user path, return « preuve à refaire par la personne »/);
  assert.match(fixer.match(/^tools: .*$/m)[0], /\bWrite\b/, "un nouveau fichier peut être demandé par la solution retenue");
  assert.match(section, /create a file only when the retained solution names it; otherwise, report it/);
  assert.match(section, /The fixes of `\/pulse:auto-fix` remain changes to existing files/);
  assert.match(section, /« Une autre solution paraît nécessaire : … »/);
  assert.match(fix, /each message restates the whole cause and the whole chosen solution, the groups run one after the other, and the result is reviewed at the end/);
  assert.match(fix, /entrusted to `pulse:fixer` \(Agent tool, `model: "sonnet"`\)/);
  assert.match(fix, /Agent unavailable: `pulse-aidd agent fixer`/);
  assert.doesNotMatch(fix, /Une correction complexe se fait dans la conversation principale|complex fix (?:is done|happens|takes place|is made|stays) in the main conversation/i);
  const symptomes = (fix.match(/\| Symptom \| Usual cause \|\n\|---\|---\|\n((?:\|[^\n]*\n)+)/) || [])[1] || "";
  assert.strictEqual(symptomes.trim().split("\n").length, 5, "tableau des symptômes ramené aux cinq lignes propres à Pulse");
});

test("fix et fixer : le même plafond de 5 fichiers", () => {
  const fixer = lire(RACINE, "agents", "fixer.md");
  const fix = lire(RACINE, "skills", "fix", "SKILL.md");
  const cote = (texte, motif) => (texte.match(motif) || [])[1];
  assert.strictEqual(cote(fix, /fits in (\d+) files at most/), "5");
  const plafond = cote(fixer, /in (\d+) files at most/);
  assert.strictEqual(cote(fix, /one request per group of (\d+) at most/), plafond, "groupes de fix = plafond du fixer");
  assert.strictEqual(cote(fixer, /For each file \((\d+) at most\)/), plafond);
  assert.strictEqual(cote(fixer, /the files \((\d+) at most\)/), plafond);
});

test("chaque agent a un modèle explicite (model:)", () => {
  // Valeurs acceptées par Claude Code : https://code.claude.com/docs/en/sub-agents
  const MODELES = /^(sonnet|opus|haiku|fable|inherit|claude-[a-z0-9-]+)$/;
  const problemes = [];
  for (const fichier of AGENTS_PAR_PLUGIN) {
    const entete = (lire(fichier).match(/^---\n([\s\S]*?)\n---/) || [])[1] || "";
    const modele = (entete.match(/^model:\s*(\S+)\s*$/m) || [])[1];
    if (!modele || !MODELES.test(modele)) problemes.push(`${path.relative(DEPOT, fichier)} : ${modele || "absent"}`);
  }
  assert.deepStrictEqual(problemes, []);
});

test("reprise : spirc et implement rechargent les références de la réalisation, implement vérifie le dépôt distant", () => {
  const spirc = lire(RACINE, "skills", "spirc", "SKILL.md");
  assert.match(spirc, /\*\*Load once\*\* \(again after a compaction or `\/clear`\)/);
  assert.match(spirc, /Only if a compaction summary replaced this conversation \(never at launch: this file is complete\), before resuming the current step:[^\n]*then the references of the current step \("Choose how to work"\)/);
  assert.match(spirc, /before the first task, the grouped test or the end/);
  const groupe = spirc.slice(spirc.indexOf("## Grouped test"), spirc.indexOf("## Command references"));
  // Une seule règle de rechargement (la boucle par tâche) : ni le test groupé ni la fin ne la répètent.
  assert.equal((spirc.match(/\*\*Load once\*\*/g) || []).length, 1, "une seule règle de rechargement");
  assert.doesNotMatch(spirc, /(?:are not|are no longer|aren't) in the conversation/, "une seule règle de rechargement");
  assert.equal((groupe.match(/Choose how to work/g) || []).length, 0, "ni le test groupé ni la fin ne rappellent le rechargement");
  assert.doesNotMatch(spirc, /Références de la réalisation chargées ; sinon les relancer|implementation references loaded; otherwise,? (?:rerun|run|reload)/i);
  const implement = skillTexte("implement");
  assert.match(implement, /at every launch, including a resume/);
  assert.match(implement, /as soon as a remote repository exists, run `pulse-aidd reference envoi\.md`/);
});

test("spirc : l'analyse d'une demande libre est une référence, -d est un raccourci, chaque référence de la réalisation se charge par son appel", () => {
  const spirc = lire(RACINE, "skills", "spirc", "SKILL.md");
  const analyse = spirc.slice(spirc.indexOf("### [A] Analyze"), spirc.indexOf("### [S] Specify"));
  assert.match(analyse, /pulse-aidd reference spirc\/analyser\.md/);
  assert.ok(analyse.length < 600, "l'analyse détaillée n'est plus dans le SKILL.md");
  const analyser = lire(RACINE, "skills", "spirc", "references", "analyser.md");
  for (const t of ["Place the request", "Clarify what changes what will be built", "Write the contract"]) assert.ok(analyser.includes(t), t);
  assert.match(analyser, /elegate the request to `pulse:explorer`/);
  // -d : raccourci seulement, absent de la ronde de départ.
  assert.match(spirc, /^- `-d` \*\*in front of the user\*\*/m);
  const ronde = spirc.split("**Starting round**")[1].split("\n\n**Scope**")[0];
  assert.doesNotMatch(ronde, /`-d`/, "-d n'est pas une question de la ronde de départ");
  assert.match(spirc, /code a task yourself, except with `-d`/);
  // Les références de la réalisation : plusieurs chemins par appel, pas de chaîne.
  const charge = spirc.split("**Load once**")[1].split("\n\n**")[0].split("\n\nOnce the plan")[0];
  for (const ref of ["pulse-aidd reference worktree.md", "pulse-aidd reference spirc/boucle.md deleguer.md", "pulse-aidd reference spirc/questions.md", "pulse-aidd reference tests-dabord.md", "pulse-aidd reference worktree-dossier.md"])
    assert.ok(charge.includes("`" + ref + "`"), ref);
  assert.match(charge, /several paths per call/);
  // Le choix des tests se lit seulement si la question se pose (ou au rythme rapide), les questions en attente au premier choix.
  assert.match(charge, /`tests-automatiques\.md#2` if the \*\*Tests\*\* question is asked, or `tests-automatiques\.md#2bis` at fast pace/);
  assert.match(charge, /at the first choice to make or question to note[^\n]*`pulse-aidd reference spirc\/questions\.md`, before settling it/);
  assert.doesNotMatch(charge, /&&|\|/, "aucune chaîne ni tube");
});

// ---------------------------------------------------------------- Références atteignables

// Une référence sert si l'outil du plugin l'affiche ($REF/<chemin>), si une consigne la nomme sur une ligne qui
// charge des références (`pulse-aidd reference …`, `pulse-aidd pile reference …`, ou une liste qui suit), ou si
// un script la lit. Les recettes du pack sont servies par « recette <nom> » (references-structure.test.js).
test("chaque référence est atteignable : affichée par l'outil, nommée pour être chargée, ou lue par un script", () => {
  const citees = new Set();
  for (const f of PLUGINS.flatMap((p) => ["skills", "agents", "references", "templates"].flatMap((d) => fichiers(path.join(p, d), ".md"))))
    for (const ligne of lire(f).split("\n"))
      if (/\b(?:pulse-aidd|pulse-skills|pulse-pile-next|pile) reference /.test(ligne)) for (const m of ligne.matchAll(/[\w-]+(?:\/[\w.-]+)*\.(?:md|json)/g)) citees.add(m[0]);
  const manquantes = [];
  for (const p of PLUGINS) {
    const ref = path.join(p, "references");
    const outils = lister(path.join(p, "bin")).filter((f) => !f.includes(".")).map((f) => lire(p, "bin", f)).join("\n");
    const scripts = fichiers(path.join(p, "scripts"), ".js").map((f) => lire(f)).join("\n");
    for (const f of [...fichiers(ref, ".md"), ...fichiers(ref, ".json")]) {
      const r = path.relative(ref, f).split(path.sep).join("/");
      if (r.startsWith("recettes/")) continue;
      if (outils.includes(`$REF/${r}`) || citees.has(r) || scripts.includes(path.basename(r))) continue;
      manquantes.push(path.relative(DEPOT, f).split(path.sep).join("/"));
    }
  }
  assert.deepStrictEqual(manquantes, []);
});

test("les textes lus par la personne nomment les plugins pulse et pulse-next (les anciens noms restent dans les chemins)", () => {
  // Un ancien nom employé comme nom : ni dans un chemin (plugins/pulse-vibe/, jdelauney/pulse-vibe), ni dans un nom d'installation.
  const ANCIEN = /(?<![\w./@-])pulse-vibe(?:-next)?(?![\w/@.-])/;
  const trouves = [];
  for (const p of PLUGINS) {
    const textes = [
      ...["skills", "agents", "references", "templates"].flatMap((d) => fichiers(path.join(p, d), ".md")),
      ...lister(path.join(p, "bin")).filter((f) => !f.includes(".")).map((f) => path.join(p, "bin", f)),
    ];
    for (const f of textes)
      lire(f).split("\n").forEach((ligne, i) => {
        if (ANCIEN.test(ligne)) trouves.push(`${path.relative(DEPOT, f).split(path.sep).join("/")}:${i + 1}`);
      });
  }
  assert.deepStrictEqual(trouves, []);
});

test("reprise après une interruption : commit, implement, spirc et review suivent pulse-aidd revue ; commit refuse une tâche sans test", () => {
  const commit = skillTexte("commit");
  const verification = commit.slice(commit.indexOf("### 2."), commit.indexOf("### 3."));
  assert.match(verification, /`pulse-aidd revue <Tn>`/);
  assert.match(verification, /- `test`: [^\n]*Commit only a tested task: stop/);
  assert.match(verification, /- `correction` or `aide`: [^\n]*Stop, say it/);
  assert.doesNotMatch(verification, /`test`[^\n]*(?:Enregistrer quand même|Commit anyway)/, "l'enregistrement sans test n'est pas proposé");
  const implement = skillTexte("implement");
  assert.match(implement, /Task already `\[~\]`: read from top to bottom, the first line that applies decides\./);
  assert.match(implement, /\| `aidd_docs\/tasks\/in-progress\.md` concerns this command and this task \| resume at its step \(common rule 16\) \|/);
  assert.match(implement, /\| the same marker, without staged tests \| code started: resume at § 2/);
  assert.match(implement, /\| otherwise \| run `pulse-aidd revue <Tn>`: `examen`, `test`, `correction` or `aide` → suggest typing `\/pulse:review <Tn>`; `commit` → `\/pulse:commit`; `decision` [^|]*→ `\/pulse:spirc <US-XXX>`/);
  assert.doesNotMatch(implement, /reprend à la correction ou au commit|resumes? at the (?:fix|correction) or (?:at )?the commit/);
  const spirc = skillTexte("spirc");
  assert.match(spirc, /A `\[~\]` task is resumed where it stood: run `pulse-aidd revue <Tn>`/);
  assert.doesNotMatch(spirc, /reprendre à l'examen\)|resume at the examination\)/);
  assert.match(skillTexte("review"), /`pulse-aidd revue <Tn>`: `test` → go straight to § 5/);
  // La boucle enregistre quand `tache terminer` a lu la relecture et le test (tache.test.js), pas sur la seule existence d'un rapport.
  const fiche = lire(RACINE, "skills", "spirc", "references", "commit.md");
  assert.match(fiche, /`tache terminer` checks the review and the user's test/);
  assert.match(fiche, /pulse-aidd tache terminer [^\n]* && git commit -m [^\n]* && pulse-aidd tache commencer/, "un contrôle refusé arrête la commande avant le commit");
  assert.match(fiche, /\| `relecture : reprendre à …` \|[^\n]*the user's test/);
  assert.doesNotMatch(spirc, /Le rapport de revue existe : la relecture est faite|review report exists: the (?:review|examination) is done/);
  // Le résultat du test s'écrit avec les choix du modèle, que pulse-aidd revue sait lire.
  for (const nom of ["review", "spirc"]) assert.match(skillTexte(nom), /« ✅ concluant » or « ❌ non concluant : <ce qui ne va pas> »/, nom);
});

test("commit : un commit docs:, chore: ou sans rapport avec la tâche n'est jamais refusé pour un test en attente", () => {
  const commit = skillTexte("commit");
  const verification = commit.slice(commit.indexOf("### 2."), commit.indexOf("### 3."));
  assert.match(verification, /`\[~\]` tasks[^\n]* concerned by this commit: those whose files are part of it/);
  assert.match(verification, /A commit with no task concerned \(`docs:`, `chore:`[^\n]*always goes through[^\n]*« T3 attend encore votre test\. »/);
  assert.doesNotMatch(verification, /sur une branche `feat\/us-xxx-<nom>`(?:, seulement|(?: branch)?, only)/, "le périmètre suit les fichiers du commit, pas la branche");
});

test("règle 16 : chaque commande qui attend une décision structurante la sauvegarde, et peut l'effacer", () => {
  const COMMANDES = ["nouveau", "brainstorm", "prd", "us", "spirc", "implement", "tech", "ui", "spec", "plan", "search-console"];
  const regles = lire(RACINE, "references", "regles-communes.md");
  const regle16 = regles.split("\n").find((l) => l.startsWith("16. "));
  assert.doesNotMatch(regle16, /`\/pulse:/, "règle 16 : pas de liste de commandes recopiée (chaque commande dit déjà qu'elle l'applique)");
  const fichiersProjet = lire(RACINE, "references", "fichiers-projet.md").split("\n").find((l) => l.startsWith("| `aidd_docs/tasks/in-progress.md` |"));
  for (const c of COMMANDES) {
    assert.ok(fichiersProjet.includes(`\`/pulse:${c}\``), `fichiers-projet.md : /pulse:${c}`);
    const texte = skillTexte(c);
    assert.match(texte, /aidd_docs\/tasks\/in-progress\.md|common rule 16/, `${c} : écrit le travail en cours`);
    const motifs = motifsBash(path.join(RACINE, "skills", c, "SKILL.md"));
    assert.ok(motifs.some((m) => couvre(m, "pulse-aidd travail-fini")), `${c} : pulse-aidd travail-fini autorisé`);
    const ligne = (texte.match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
    assert.ok(/Write\(aidd_docs\/tasks\/(in-progress\.md|\*\*)\)/.test(ligne), `${c} : écriture du travail en cours autorisée`);
  }
});

test("Search Console : la liaison est écrite une fois (search-console/relier.md), lue par /pulse:search-console relier et par /pulse:seo lancer", () => {
  const relier = lire(RACINE, "skills", "search-console", "references", "relier.md");
  for (const etape of ["1a", "1b", "1c", "1d", "1e", "1f", "1g"]) assert.match(relier, new RegExp(`^## ${etape}\\. `, "m"), `relier.md : étape ${etape}`);
  for (const fait of [/actually served after redirection/, /verify first, share afterwards/i, /« découvertes »/, /msvalidate\.01/, /IndexNow/, /webmasters\.readonly/, /service account/i])
    assert.match(relier, fait, `relier.md : ${fait}`);
  assert.doesNotMatch(relier, /pulse-aidd etape|in-progress\.md/, "relier.md vaut pour les deux commandes : la mise en ligne et l'étape en attente se disent dans chacune");
  const sc = lire(RACINE, "skills", "search-console", "SKILL.md");
  assert.match(sc, /`pulse-aidd reference search-console\/relier\.md`/);
  assert.doesNotMatch(sc, /^#### 1[a-g]\./m, "les étapes de liaison ne sont plus recopiées dans le SKILL.md");
  assert.doesNotMatch(sc, /Ce qui reste à la personne|What (?:is left|remains) (?:to|for) the user/i, "§ 5 retiré : il redisait les étapes 1a à 1f");
  assert.match(sc, /`pulse-aidd modele in-progress\.md`/, "le modèle du travail en cours se charge quand une étape attend");
  assert.match(sc, /`pulse-aidd etape commit --sans-communes`[\s\S]*`pulse-aidd etape deploy --sans-communes`/, "mise en ligne de la balise (1b) par les étapes enchaînées");
  const ref = lire(RACINE, "skills", "search-console", "references", "search-console.md");
  for (const parti of [/^## \d+\. (?:Propriété et vérification|Property and verification)/m, /^## \d+\. Sitemap/m, /^## \d+\. Bing Webmaster Tools/m, /Google Auth Platform/, /^### .*(?:Compte de service|Service account)/im])
    assert.doesNotMatch(ref, parti, `search-console.md sans ${parti} (déplacé dans relier.md)`);
  assert.match(ref, /`pulse-aidd reference search-console\/relier\.md#1f`/, "codes 2 et 3 : la connexion se refait d'après relier.md § 1f");
  const lancer = lire(RACINE, "skills", "seo", "references", "lancer.md");
  assert.match(lancer, /`pulse-aidd reference search-console\/relier\.md`, steps 1a to 1e then 1g/);
  assert.doesNotMatch(lancer, /Ajouter une propriété|Add a property|Search generative AI/, "lancer.md renvoie à relier.md ; le choix C se règle dans /pulse:seo ia");
});

test("Search Console : une seule règle d'avancement pour relier.md, lue à la reprise par /pulse:search-console, /pulse:seo lancer et /pulse:status", () => {
  const relier = lire(RACINE, "skills", "search-console", "references", "relier.md");
  const avancement = relier.slice(relier.indexOf("## Progress"), relier.indexOf("## 1a. "));
  assert.ok(relier.indexOf("## Progress") > -1, "relier.md : section « Avancement » avant 1a");
  assert.match(avancement, /as soon as it is done[^\n]*« Référencement » section of `docs\/technical\.md`/, "chaque étape notée dès qu'elle est faite, au même endroit pour les deux commandes");
  assert.match(avancement, /« à relier »/, "tant que la propriété n'est pas vérifiée, la ligne garde « à relier »");
  assert.match(avancement, /tag already in the code[^\n]*`pulse-aidd sonder <adresse> --texte "google-site-verification"`[^\n]*« Vérifier »/, "reprise après la mise en ligne de la balise : la preuve, puis « Vérifier »");
  assert.match(avancement, /DNS verification pending[^\n]*« Vérifier »[^\n]*1d, 1e and 1g wait/, "reprise d'une attente DNS : « Vérifier », le reste attend");
  assert.match(relier.slice(relier.indexOf("## 1g. ")), /« à relier »/, "1g remplace « à relier » par la propriété vérifiée");
  const sc = lire(RACINE, "skills", "search-console", "SKILL.md");
  assert.match(sc, /Search Console noted « à relier » → `relier`/, "search-console sans argument reprend la liaison en cours");
  const status = lire(RACINE, "skills", "status", "SKILL.md");
  // La liaison en cours (« à relier ») devient un signal de suivi calculé par pulse-aidd etat (etat-tableau.test.js), que status reprend.
  assert.match(lire(RACINE, "scripts", "etat-tableau.js"), /à relier/, "etat-tableau.js reconnaît une liaison en cours");
  assert.match(status, /rule R24[^\n]*`\/pulse:search-console relier`/, "status reprend les signaux de suivi de pulse-aidd etat");
  const seo = lire(RACINE, "skills", "seo", "SKILL.md");
  const lancer = seo.slice(seo.indexOf("### lancer\n"), seo.indexOf("\n## Examples"));
  assert.match(lancer, /record progress per its "Progress" section/, "seo lancer note l'avancement de relier.md avant de rendre la main");
  for (const [nom, texte] of [["search-console", sc], ["seo", lancer]])
    assert.match(texte, /[Aa]fter a compaction, reload `pulse-aidd reference search-console\/relier\.md`/, `${nom} : relier.md rechargé après un compactage`);
  assert.match(sc, /[Aa]fter a compaction[^\n]*by its path, never by its content/, "search-console : la règle des fichiers d'identifiants reste dans la commande");
  assert.doesNotMatch(sc, /\(`relier\.md`, § 1f\)/, "pointeur complet vers relier.md");
  assert.ok(!motifsBash(path.join(RACINE, "skills", "search-console", "SKILL.md")).includes("pulse-aidd contexte *"), "search-console : seulement les contextes qu'elle charge");
  const wiki = lire(DEPOT, "docs", "commandes", "seo.html");
  assert.match(wiki, /<code>lancer<\/code>[^\n]*<code>\/pulse:commit push<\/code>[^\n]*<code>\/pulse:deploy<\/code>/, "wiki : l'aller-retour pour mettre la balise en ligne");
});

test("seo : contrôles IA dans les règles, politique IA chargée en mode ia, modèle d'audit et textes à l'audit, liaison par relier.md au lancement", () => {
  const regles = lire(RACINE, "skills", "seo", "references", "regles.md");
  for (let n = 1; n <= 12; n++) assert.match(regles, new RegExp(`\\bIA${n} `), `regles.md : IA${n}`);
  assert.match(regles, /IA4 imitates a robot/, "regles.md : la mise en garde IA4");
  const ia = lire(RACINE, "skills", "seo", "references", "ia.md");
  assert.doesNotMatch(ia, /IA2 (?:groupe nommé|named group)/, "ia.md : les contrôles IA vivent dans regles.md § 4");
  const seo = lire(RACINE, "skills", "seo", "SKILL.md");
  const section = (titre) => seo.slice(seo.indexOf(`### ${titre}\n`), seo.indexOf("\n### ", seo.indexOf(`### ${titre}\n`) + 4));
  assert.doesNotMatch(seo.slice(seo.indexOf("## Rules"), seo.indexOf("## Context")), /assistants IA|AI assistants/i, "seo : la politique IA n'est plus chargée pour toute la commande");
  assert.match(section("audit"), /`pulse-aidd modele seo\/seo-audit\.md`/);
  assert.match(section("audit"), /`pulse-aidd reference seo\/textes\.md`[^\n]*§ 3/);
  assert.match(section("ia"), /`pulse-aidd reference seo\/ia\.md`/);
  assert.match(section("ia"), /`pulse-aidd reference search-console\/search-console\.md#6`/, "choix C : le réglage décrit une fois, dans search-console.md");
  assert.match(section("lancer"), /`pulse-aidd reference search-console\/relier\.md`/);
  assert.doesNotMatch(section("lancer"), /vérification minimale|minimal verification/i, "seo lancer suit la procédure complète de relier.md");
});

test("perf : la clé Google dans perf/cle.md, chargée pour la créer ; règles de la commande résumées ; lectures de références par un seul motif", () => {
  const cle = lire(RACINE, "skills", "perf", "references", "cle.md");
  for (const fait of [/PageSpeed Insights API/, /Chrome UX Report API/, /PULSE_PSI_CLE/, /Compromised key/, /pulse-aidd perf cle/]) assert.match(cle, fait, `cle.md : ${fait}`);
  const ref = lire(RACINE, "skills", "perf", "references", "performance.md");
  assert.doesNotMatch(ref, /(?:La clé Google|The Google key) \(PageSpeed Insights (?:et|and) CrUX\)|Clé compromise|Compromised key/i, "performance.md : la clé est dans cle.md");
  const perf = lire(RACINE, "skills", "perf", "SKILL.md");
  assert.match(perf, /`pulse-aidd reference perf\/cle\.md`[^\n]*"Compromised key"/);
  const regles = perf.slice(perf.indexOf("## Rules"), perf.indexOf("## Context"));
  assert.doesNotMatch(regles, /deux tableaux distincts|two (?:separate|distinct) tables|\*\*(?:Frontières|Boundaries)\*\*/, "les règles de la commande renvoient aux §§ 3, 4 et 8 au lieu de les recopier");
  assert.match(regles, /§ 3[\s\S]*§ 4[\s\S]*§ 8 \(Boundaries\)/);
  assert.match(lire(RACINE, "skills", "perf", "references", "performance.md"), /^## 8\. Boundaries/m);
  const motifs = motifsBash(path.join(RACINE, "skills", "perf", "SKILL.md")).filter((m) => m.startsWith("pulse-aidd reference"));
  assert.deepStrictEqual(motifs, ["pulse-aidd reference *"]);
});

test("fin d'un dossier à part : la proposition passe « prête » en mode PR ; mode découverte sur la version principale", () => {
  const worktree = lire(RACINE, "references", "worktree-dossier.md");
  const fin = worktree.slice(worktree.indexOf("## 3. Finish"), worktree.indexOf("**Merge**:"));
  const pr = fin.split("\n").find((l) => l.startsWith("- **« Envoi : version parallèle »**"));
  assert.ok(pr, "cas « Envoi : version parallèle »");
  assert.match(pr, /« Marquer la proposition comme prête à accepter »/);
  assert.match(pr, /« \(Recommandé\) » goes to the first when all the plan's tasks are done, otherwise to « Garder le dossier à part »/);
  assert.match(pr, /marked ready, leave the separate folder \(`ExitWorktree` tool/);
  assert.match(lire(RACINE, "references", "envoi.md"), /Every send still goes through Claude Code's permission request/);
  for (const skill of ["tech", "ui"]) assert.match(skillTexte(skill), /as a step of `\/pulse:nouveau`[^)]*: rewrite it instead for that command, at its next step\)/, skill);
  assert.doesNotMatch(pr, /Rassembler dans/, "pas de fusion locale proposée en mode PR");
  assert.match(fin, /- \*\*Other « Envoi »\*\*[^\n]*« Rassembler dans `<branche de départ>` maintenant \(Recommandé\) »/);
  const depot = lire(RACINE, "references", "envoi.md");
  assert.match(depot, /« Une version parallèle pour l'US, publiée quand vous l'acceptez sur le site du dépôt \(Recommandé\) »/);
  assert.match(depot, /In discovery mode \(Implementation rules\)[^\n]*« Directement sur la version principale »/);
  const regles = lire(RACINE, "references", "regles-realisation.md");
  assert.match(regles, /except sending, which takes « Directement sur la version principale »/);
});

test("vocabulaire : branche = version parallèle, worktree = dossier à part, écrits une fois dans le lexique", () => {
  const unix = (f) => f.split(path.sep).join("/");
  const lexique = lire(RACINE, "templates", "lexique.md");
  for (const image of ["une version parallèle du projet", "un dossier à part du projet", "la proposition de rassembler une version parallèle dans la version principale"])
    assert.ok(lexique.includes(image), `lexique : ${image}`);
  assert.match(lire(RACINE, "references", "git.md"), /A \*\*branch\*\* is a parallel version of the project/);
  assert.match(skillTexte("pr"), /« Une branche, c'est une version parallèle de votre projet/);
  assert.match(lire(RACINE, "references", "worktree.md"), /« Un worktree est un dossier à part du projet/);
  const sources = [...TEXTES, { fichier: path.join("plugins", "pulse-vibe", "scripts", "guide.js"), texte: lire(RACINE, "scripts", "guide.js") }];
  assert.deepStrictEqual(sources.filter(({ texte }) => /copie (de travail|à part)|copie séparée|(?:working|separate) cop(?:y|ies)\b|\bcop(?:y|ies) apart/i.test(texte)).map(({ fichier }) => unix(fichier)), []);
});

test("forme : « (Recommandé) » avec majuscule, chemin des commandes dans cycle.md seulement, en-tête de spirc sans parenthèses imbriquées", () => {
  const unix = (f) => f.split(path.sep).join("/");
  assert.deepStrictEqual(TEXTES.filter(({ texte }) => /\(recommandé\) »/.test(texte)).map(({ fichier }) => unix(fichier)), []);
  const chemins = TEXTES.filter(({ texte }) => /\/pulse:prd → \/pulse:tech/.test(texte)).map(({ fichier }) => unix(fichier));
  assert.deepStrictEqual(chemins, ["plugins/pulse-vibe/references/cycle.md"]);
  const cycle = lire(RACINE, "references", "cycle.md");
  assert.ok(cycle.includes("(/pulse:ui maquettes <US-XXX>)") && cycle.includes("/pulse:spirc <US-XXX>"), "cycle complet");
  assert.match(cycle, /`\/pulse:status` \(where am I\?\)/);
  assert.doesNotMatch(skillTexte("init"), /\/pulse:init \((?:où j'en suis|where (?:I am|I stand|am I\??|things stand))\)/);
  const entete = skillTexte("spirc").split("\n").find((l) => l.startsWith('Apply the "Pulse common rules"'));
  assert.doesNotMatch(entete, /\([^()]*\([^()]*\)[^()]*\)|\) \(/, "parenthèses imbriquées ou accolées");
});

test("chaque commande écrit ses documents sans demande d'autorisation (W13)", () => {
  const MEMOIRE = ["Write(aidd_docs/memory/**)", "Edit(aidd_docs/memory/**)"];
  const TECH = ["Write(docs/technical.md)", "Edit(docs/technical.md)", "Edit(./CLAUDE.md)", ...MEMOIRE];
  const DESIGN = ["Write(docs/design.md)", "Edit(docs/design.md)", "Write(docs/design/**)", "Edit(docs/design/**)"];
  const PERF = ["Write(docs/performance.md)", "Edit(docs/performance.md)"];
  const LEXIQUE = ["Write(docs/lexique.md)", "Edit(docs/lexique.md)"];
  const attendus = {
    annuler: ["Edit(aidd_docs/tasks/**)"],
    cicd: ["Edit(docs/technical.md)", ...PERF],
    deploy: ["Edit(docs/technical.md)", "Edit(./CLAUDE.md)", "Edit(./README.md)", "Edit(aidd_docs/tasks/**)", ...PERF],
    "get-help": ["Write(docs/aide/**)", "Edit(docs/aide/**)"],
    guide: ["Edit(aidd_docs/tasks/**)"],
    learn: ["Write(docs/apprentissage.md)", "Edit(docs/apprentissage.md)", ...LEXIQUE],
    memory: [...MEMOIRE, "Edit(./CLAUDE.md)"],
    perf: [...PERF, "Edit(docs/technical.md)", ...LEXIQUE],
    rediger: ["Write(docs/voix.md)", "Edit(docs/voix.md)", "Write(docs/textes/**)", "Edit(docs/textes/**)"],
    "search-console": ["Edit(docs/technical.md)", "Write(docs/referencement/**)", "Edit(docs/referencement/**)", "Write(aidd_docs/tasks/in-progress.md)"],
    secrets: ["Write(docs/secrets.md)", "Edit(docs/secrets.md)", "Write(docs/incidents/**)", "Edit(docs/incidents/**)", ...LEXIQUE],
    security: ["Write(docs/securite.md)", "Edit(docs/securite.md)"],
    seo: ["Write(docs/seo.md)", "Edit(docs/seo.md)", "Write(docs/seo/**)", "Edit(docs/seo/**)", "Edit(docs/technical.md)"],
    tech: [...TECH, "Edit(./README.md)", "Write(aidd_docs/tasks/in-progress.md)"],
    ui: [...DESIGN, "Edit(aidd_docs/tasks/**)", "Write(aidd_docs/tasks/in-progress.md)"],
    brainstorm: [...MEMOIRE, "Edit(./CLAUDE.md)", ...LEXIQUE],
    init: [...TECH, ...DESIGN],
    nouveau: [...TECH, ...DESIGN],
    spirc: TECH,
  };
  const manquants = [];
  for (const [skill, outils] of Object.entries(attendus)) {
    const ligne = (skillTexte(skill).match(/^allowed-tools:\s*(.*)$/m) || [])[1] || "";
    const jetons = ligne.match(/[A-Za-z]+(?:\([^)]*\))?/g) || [];
    for (const outil of outils) if (!jetons.includes(outil)) manquants.push(`${skill} : ${outil}`);
  }
  assert.deepStrictEqual(manquants, []);
  // explain répond au code du projet ; une notion générale part vers learn, qui l'enseigne et la note au carnet.
  assert.match(skillTexte("explain"), /general question about a notion[^\n]*`\/pulse:learn <notion>`/, "frontière explain / learn écrite côté explain");
  // learn part du niveau du profil, confirmé par une question.
  assert.match(skillTexte("learn"), /« Jamais programmé » and « Quelques notions » → « Débutant », « Développeur » → « Avancé »/, "learn : niveau tiré du profil");
  // pr et status n'écrivent aucun fichier : aucune écriture autorisée d'avance.
  for (const skill of ["pr", "status"]) assert.doesNotMatch((skillTexte(skill).match(/^allowed-tools:\s*(.*)$/m) || [])[1], /\b(Write|Edit)\(/, skill);
});

test("plan : avec un pack, une tâche « Recette : » garde son découpage, les autres suivent le découpage du cœur", () => {
  const plan = skillTexte("plan");
  assert.match(plan, /\*\*With a stack pack\*\*, a task taken from a recipe \(title or « Recette : <nom> » line\) keeps its recipe's verified split/);
  assert.match(plan, /every other task follows rules 1, 2 and 4/);
  assert.match(plan, /The user can still verify every task/);
});

test("tech : une fois le pack choisi, seules ses consignes se chargent ; review dit que le reviewer charge le pack", () => {
  const tech = skillTexte("tech");
  assert.match(tech, /then run `pulse-aidd pile contexte tech`/);
  assert.match(tech, /`pulse-aidd piles`, which also shows, for each pack, what to verify and say before the choice: apply it at steps 3 and 4/);
  assert.doesNotMatch(tech, /(?:relancer|rerun) `pulse-aidd contexte tech`/);
  assert.ok(motifsBash(path.join(RACINE, "skills", "tech", "SKILL.md")).some((m) => couvre(m, "pulse-aidd pile contexte tech")), "tech : pile contexte tech autorisé");
  assert.match(lire(RACINE, "agents", "reviewer.md"), /declares a stack pack[^\n]*run `pulse-aidd pile contexte review` before starting/);
  assert.doesNotMatch(skillTexte("review").replace(/^---\n[\s\S]*?\n---\n/, ""), /pile contexte review/, "la conversation laisse ce chargement au reviewer");
  // Les corrections de review se codent avec les consignes du pack, chargées en entier avant la première correction.
  assert.match(skillTexte("review"), /before the first fix made by this conversation itself \(an agent that fixes loads the pack itself\), run `pulse-aidd pile contexte implement`, read in full/);
  assert.ok(motifsBash(path.join(RACINE, "skills", "review", "SKILL.md")).some((m) => couvre(m, "pulse-aidd pile contexte implement")), "review : pile contexte implement autorisé");
});

test("tech : démarche de choix et organisation chargées à l'étape qui les sert ; squelette décrit une fois ; pile écrite à un seul endroit", () => {
  const tech = lire(RACINE, "skills", "tech", "SKILL.md");
  const contexte = contexteCharge("tech");
  assert.ok(!/^(?:===== |# )(?:Aider à choisir la technologie|Choose the tech stack)/m.test(contexte), "démarche hors du contexte");
  assert.ok(!/^(?:===== |# )(?:Organisation des fichiers et nommage|File organization and naming)/m.test(contexte), "organisation hors du contexte");
  const projetNeuf = tech.split("### B. New project")[1] || "";
  assert.match(projetNeuf.split("#### 2.")[0], /Before the first question: run `pulse-aidd reference tech\/choix-techniques\.md` and apply it throughout path B\./);
  // La démarche sert jusqu'à l'écriture (outil de test, règles transverses) : sa portée et son repli après une compaction le disent.
  assert.match(tech, /New project: apply the "Choose the tech stack" method, loaded at the top of path B, throughout that path\./);
  assert.doesNotMatch(tech, /jusqu'à l'étape 5|jusqu'au choix\.|(?:until|up to) step 5|(?:until|up to) the choice\./);
  assert.match(tech.split("## Rules")[1].split("## Context")[0], /After a compaction, then run [^\n]*path B up to step 6, `pulse-aidd reference tech\/choix-techniques\.md`/);
  assert.match(tech, /New project without a pack: run `pulse-aidd reference qualite\/organisation\.md`/);
  // Squelette : la règle des fichiers gardés vit dans « Mise en place » du modèle, lue par tech, plan et l'implementer.
  const modele = lire(RACINE, "skills", "tech", "assets", "technical.md");
  assert.match(modele.split("## Mise en place")[1], /dossier temporaire[^\n]*`CLAUDE\.md`, `README\.md` et `\.gitignore`/);
  // Avec un pack, son script de squelette fait foi : la phrase générique le dit, versions fixées comprises.
  assert.match(modele.split("## Mise en place")[1], /^Sans pack de pile : le squelette s'initialise selon la documentation officielle, versions fixées ;/m);
  assert.match(tech, /Apply the steps of « Mise en place » in `docs\/technical\.md`/);
  assert.doesNotMatch(tech, /dossier temporaire|temporary (?:folder|directory)/);
  // Pile : docs/technical.md et le bloc « Stack technique » ; la mémoire technique garde les décisions datées.
  assert.match(tech, /one dated line per decision in « Décisions techniques » \([^)]*\)\. The stack stays in `docs\/technical\.md` and the « Stack technique » block/);
  assert.doesNotMatch(tech, /résumé de la pile retenue|summary of the (?:retained|chosen) stack/i);
  assert.doesNotMatch(tech, /Pulse 0\.3/);
  assert.match(tech, /Next step: existing project: `\/pulse:memory creer`/);
  // La liste des sections du modèle : une seule fois, dans le modèle.
  assert.doesNotMatch(lire(RACINE, "skills", "tech", "references", "choix-techniques.md"), /« Les besoins qui guident le choix » ?:/);
});

test("spirc, ui et tech : après une compaction, recharger les règles (contexte) puis les consignes (etape --sans-communes), chaque sortie lue en entier, fichier enregistré compris", () => {
  for (const commande of ["spirc", "ui", "tech"]) {
    const texte = lire(RACINE, "skills", commande, "SKILL.md");
    const ligne = texte.split("\n").find((l) => /compact(ion|age)/.test(l) && l.includes(`pulse-aidd etape ${commande} --sans-communes`)) || "";
    const contexte = ligne.indexOf(`\`pulse-aidd contexte ${commande}\``);
    assert.ok(contexte >= 0, `${commande} : les règles rechargées par pulse-aidd contexte ${commande}`);
    assert.ok(contexte < ligne.indexOf(`\`pulse-aidd etape ${commande} --sans-communes\``), `${commande} : les règles d'abord, puis les consignes`);
    assert.match(ligne, /each output (?:read )?in full, saved file included/, `${commande} : chaque sortie lue en entier`);
    // L'en-tête de etape --sans-communes dit : enchaînée, le Processus ; rechargée après une compaction, toutes ses sections.
    assert.match(ligne, /all its sections apply/, `${commande} : toutes les sections s'appliquent`);
    // Dans les ~5 000 premiers jetons, ceux que garde une compaction.
    const corps = texte.split(/^---$/m).slice(2).join("---");
    assert.ok(corps.indexOf(ligne) + ligne.length < 12000, `${commande} : ligne de rechargement dans le début gardé`);
  }
});

// Trames imposées : une skill = un dossier (SKILL.md, et au besoin assets/, references/, scripts/) ; titres des SKILL.md et du CLAUDE.md des projets.
const TRAME_SKILL = ["Goal", "Rules", "Context", "Role", "Process", "Examples", "Command references"]; // consignes en anglais
const titres2 = (texte) => [...texte.replace(/```[\s\S]*?```/g, "").matchAll(/^## (.+?)\s*$/gm)].map((m) => m[1]);

test("une skill = un dossier : SKILL.md, et seulement assets/, references/, scripts/ à côté", () => {
  const ecarts = [];
  for (const p of PLUGINS) for (const skill of lister(path.join(p, "skills"))) {
    const dossier = path.join(p, "skills", skill);
    if (!fs.statSync(dossier).isDirectory()) { ecarts.push(`${skill} : un fichier, pas un dossier`); continue; }
    const contenu = lister(dossier);
    if (!contenu.includes("SKILL.md")) ecarts.push(`${skill} : SKILL.md absent (nom sensible à la casse)`);
    for (const e of contenu) if (!["SKILL.md", "assets", "references", "scripts"].includes(e)) ecarts.push(`${skill} : ${e}`);
  }
  assert.deepStrictEqual(ecarts, []);
});

// Après une compaction, Claude Code ne garde que les premiers ~5 000 jetons d'un skill : l'injection du contexte (13 à 35 ko de règles) ferme donc le fichier, et le Processus reste dans le début conservé.
test("chaque SKILL.md suit la trame : Objectif, Règles, Contexte, Rôle (facultatif), Processus, Exemples, Références de la commande", () => {
  const ecarts = [];
  for (const p of PLUGINS) for (const skill of lister(path.join(p, "skills"))) {
    const texte = lire(p, "skills", skill, "SKILL.md");
    const outil = { "pulse-skills": "pulse-skills", "pulse-vibe-next": "pulse-pile-next" }[path.basename(p)] || "pulse-aidd"; // chaque plugin charge son contexte avec son outil
    const t = titres2(texte);
    const attendu = TRAME_SKILL.filter((x) => x !== "Role" || t.includes(x));
    if (JSON.stringify(t) !== JSON.stringify(attendu)) ecarts.push(`${skill} : ${t.join(", ")}`);
    const regles = texte.split(/^## Rules\s*$/m)[1] || "";
    if (!/^\s*Apply the "Pulse common rules"/.test(regles)) ecarts.push(`${skill} : Règles commence par les règles communes`);
    // Le repli est dans le début conservé après une compaction, pas en fin de fichier avec les règles.
    // Sortie de plus de 30 000 caractères (avec un pack surtout) : Claude Code l'enregistre dans un fichier, lu en entier (K7).
    if (!regles.includes(`(already loaded, at the end of this file; only if a compaction summary replaced them: run \`${outil} contexte ${skill}\` and read its whole output, saved file included)`)) ecarts.push(`${skill} : la ligne des règles donne le repli « ${outil} contexte ${skill} », lu en entier`);
    const references = texte.split(/^## Command references\s*$/m)[1] || "";
    // Dit une seule fois : répété en fin de fichier, il serait renvoyé à chaque échange, et perdu à la compaction.
    if (/contexte/.test(references.replace(/!`[^`\n]+`/g, ""))) ecarts.push(`${skill} : le repli est répété en fin de fichier`);
    // Le contexte entier, ou ses parties dans l'ordre quand il dépasse la limite d'affichage (scripts/parties.js).
    const injections = [...texte.matchAll(/!`(pulse-(?:aidd|skills|pile-next) contexte [^`]+)`/g)].map((m) => m[1]);
    const attendues = injections.length === 1 ? [`${outil} contexte ${skill}`] : injections.map((_, i) => `${outil} contexte ${skill} --partie ${i + 1}`);
    if (!injections.length || JSON.stringify(injections) !== JSON.stringify(attendues)) ecarts.push(`${skill} : contexte chargé une fois, entier ou par parties dans l'ordre (${injections.join(", ")})`);
    if (injections.some((i) => !references.includes(`!\`${i}\``))) ecarts.push(`${skill} : contexte chargé dans « Références de la commande »`);
    if (/dans « Contexte »|\b(?:in|under) "Context"/.test(texte)) ecarts.push(`${skill} : les règles sont « chargées en fin de fichier, dans « Références de la commande » »`);
  }
  assert.deepStrictEqual(ecarts, []);
});

test("CLAUDE.md des projets : Résumé du projet, Stack technique, Architecture, Commandes, Contraintes, dans cet ordre", () => {
  const claude = lire(RACINE, "templates", "CLAUDE.md");
  assert.deepStrictEqual(titres2(claude), ["Résumé du projet", "Stack technique", "Architecture", "Commandes", "Contraintes"]);
  for (const bloc of ["pulse_profil", "pulse_pile", "pulse_memoire"]) assert.ok(claude.includes(`<!-- ${bloc}:debut -->`), bloc);
  assert.match(claude, /^- Site en ligne : /m, "adresse lue par le garde-fou et l'état du projet");
  assert.match(claude, /\[docs\/technical\.md\]\(docs\/technical\.md\)/, "liens vers les documents du projet");
});

test("fiche de test de la personne : un fichier SMOKE-TEST par tâche, des gestes sans commande, tests lancés par l'assistant", () => {
  const modele = lire(RACINE, "templates", "smoke-test.md");
  for (const t of ["## Avant de commencer", "## Les étapes", "**Vous devez voir**", "- [ ] C'est bien ce que je vois", "Vous n'avez aucune commande à taper", "**Contrôles déjà faits par l'assistant**"]) assert.ok(modele.includes(t), t);
  // Champs nus : une adresse ou une commande d'exemple serait recopiée telle quelle sur un projet qui en a d'autres.
  assert.doesNotMatch(modele, /localhost:\d+|npm run/);
  const manuel = lire(RACINE, "references", "tests", "test-manuel.md");
  assert.match(manuel, /SMOKE-TEST-US-XXX-<Tâche>-<titre-de-la-tache>\.md/);
  assert.match(manuel, /never asks to type a command/);
  assert.match(lire(RACINE, "references", "examen.md"), /## 3 bis\. Write the user's test sheet/);
  assert.match(lire(RACINE, "agents", "verifier.md"), /The automatic checks you ran do not appear there/);
  for (const s of ["review", "spirc", "implement"]) assert.match(skillTexte(s), /SMOKE-TEST-/, s);
  assert.match(lire(RACINE, "references", "fichiers-projet.md"), /\| `aidd_docs\/tasks\/<epic>\/SMOKE-TEST-US-XXX-<Tâche>-<titre>\.md` \|/);
});

test("règle commune 19 : chaque demande d'accord nomme ses fichiers, avec un lien", () => {
  const regles = lire(RACINE, "references", "regles-communes.md");
  assert.match(regles, /19\. \*\*Each request for agreement names its files\.\*\*/);
  assert.match(regles, /each file concerned as a clickable link/);
});

test("init, tech et spirc proposent les autorisations du projet (pulse-aidd autorisations), écrites après accord", () => {
  assert.match(skillTexte("init"), /\*\*Set the permissions\*\*: run `pulse-aidd reference autorisations\.md`/);
  assert.match(skillTexte("tech"), /`pulse-aidd reference autorisations\.md`/);
  assert.match(skillTexte("spirc"), /\*\*Autonomous mode\*\*[^\n]*`pulse-aidd autorisations`/);
  const ref = lire(RACINE, "references", "autorisations.md");
  assert.match(ref, /« Écrire ces règles dans `\.claude\/settings\.json` \(Recommandé\) » \/ « Plus tard »/);
  assert.match(ref, /`pulse-aidd autorisations --ecrire`/);
  // Les règles elles-mêmes (Git, lecture des clés interdite) sont celles du script, testées dans autorisations.test.js.
});

test("gestes de la personne : faire soi-même d'abord, fichier d'environnement expliqué et rempli, gestes courants mot pour mot", () => {
  const gestes = lire(RACINE, "references", "gestes.md");
  for (const t of ["## 1. Do it yourself first", "## 3. An environment file", "`.env.e2e`", "pulse-aidd secrets generer <NOM> --fichier <fichier>", "| Start the application |", "| Private browsing |", "| View at phone size |"]) assert.ok(gestes.includes(t), t);
  assert.match(lire(RACINE, "references", "regles-communes.md"), /20\. \*\*Give an action asked of the user step by step\.\*\*/);
  assert.match(lire(RACINE, "references", "tests", "test-manuel.md"), /« Navigation privée » alone is not enough/);
  assert.match(lire(RACINE, "templates", "smoke-test.md"), /\*\*Si l'application n'est pas ouverte\*\*/);
  for (const a of ["implementer", "test-writer", "test-runner", "verifier"]) assert.match(lire(RACINE, "agents", `${a}.md`), /pulse-aidd reference gestes\.md/, a);
});

test("agents : une phrase de capacité de 160 caractères au plus, suivie de « (commandes Pulse) » ; moins de 2 300 caractères en tout (chargés dans chaque session)", () => {
  const descriptions = AGENTS_PAR_PLUGIN.map((f) => ({ f: path.basename(f), d: (lire(f).match(/^description: (.*)$/m) || [])[1] || "" }));
  assert.ok(descriptions.length >= 12, "les 12 agents du cœur");
  for (const { f, d } of descriptions) {
    const m = /^(.+) \((?:commandes Pulse|Pulse commands)\)\.$/.exec(d);
    assert.ok(m, `${f} : « (commandes Pulse). » en fin de description`);
    assert.ok(m[1].length <= 160, `${f} : phrase de capacité de ${m[1].length} caractères (160 au plus)`);
    assert.doesNotMatch(d, /Utilisé par|Used by|\/pulse:/, `${f} : ni « Utilisé par », ni liste de commandes`);
  }
  const total = descriptions.reduce((s, { d }) => s + d.length, 0);
  // Plafond relevé de 2 000 à 2 300 (pulse 0.61, mesure 2 103) : ux-reviewer et simplicity-reviewer ajoutés, sept descriptions
  // raccourcies d'environ 150 caractères ; la marge restante sert à perf-auditor.
  assert.ok(total < 2300, `descriptions des agents : ${total} caractères (moins de 2 300)`);
});

test("décision 2 : /pulse:express devient /pulse:nouveau, sans commande de renvoi ; la reprise accepte l'ancien nom", () => {
  assert.ok(!fs.existsSync(path.join(RACINE, "skills", "express")), "aucune commande de renvoi");
  const nouveau = skillTexte("nouveau");
  assert.match(nouveau, /^# \/pulse:nouveau – Start fast$/m);
  assert.match(nouveau, /`aidd_docs\/tasks\/in-progress\.md` concerns `\/pulse:nouveau` \(or its former name `\/pulse:express`\)/);
  assert.strictEqual((nouveau.match(/pulse:express/g) || []).length, 1, "l'ancien nom, seulement pour la reprise");
  // Le libellé du parcours dans init : « Démarrer vite avec /pulse:nouveau ».
  assert.match(skillTexte("init"), /« Démarrer vite avec \/pulse:nouveau \(Recommandé\) »/);
  assert.doesNotMatch(skillTexte("init"), /[Pp]arcours express|express (?:path|journey|route|track|mode)/i);
  assert.doesNotMatch(lire(RACINE, "templates", "revue.md"), /ou express/);
});

test("/pulse:nouveau : la technologie imposée ou refusée se demande à l'étape Outils, pas dans les contraintes", () => {
  const nouveau = skillTexte("nouveau");
  assert.doesNotMatch(nouveau, /technologie imposée|imposed technolog|technolog(?:y|ies) imposed/i, "le bloc 4 parle du besoin, pas des outils");
  assert.match(lire(RACINE, "skills", "tech", "references", "choix-techniques.md"), /\*\*Constraints and exclusions\*\*: a technology imposed/);
  // Une question à réponse libre s'écrit dans le dernier message, après l'écriture du travail en cours.
  assert.match(lire(RACINE, "references", "regles-communes.md"), /Ask a free-answer question \([^)]*\) as text, in full, in the turn's last message, after writing the work in progress/);
  // Une réponse à choix ne renvoie pas à un « champ libre » : le seul champ de saisie est « Other ».
  assert.match(lire(RACINE, "references", "regles-communes.md"), /follow it with that question as text: the tool's only input field is « Other »/);
});

test("rythme rapide : posé par nouveau ou par -f, tests essentiels sans bout en bout, une fiche complète de l'US à la fin", () => {
  assert.match(lire(RACINE, "templates", "CLAUDE.md"), /- \*\*Rythme\*\* : à choisir\n<!-- pulse_profil:fin -->/);
  // Trois valeurs : « à choisir » (la question est posée), « rapide », « complet » (plus de question sur le rythme).
  assert.match(skillTexte("spirc"), /1\. \*\*Pace\*\* \(only if the « Rythme » line of the profile in `CLAUDE\.md` is « à choisir » or missing/);
  assert.match(lire(RACINE, "templates", "CLAUDE.md"), /« demande-moi le rythme à chaque fois »/);
  assert.match(skillTexte("nouveau"), /« - \*\*Rythme\*\* : rapide »/);
  const spirc = skillTexte("spirc");
  assert.match(spirc, /^- `-f` \*\*fast\*\*/m);
  assert.match(spirc, /« Comment réaliser cette user story \? » → « Rapide \(Recommandé\) »[^\n]*« Rapide » means `-f`/, "question au début, sans -f");
  assert.match(spirc, /SMOKE-TEST-US-XXX-<nom>\.md/);
  const auto = lire(RACINE, "references", "tests-automatiques.md");
  assert.match(auto, /## 2 bis\. Essential tests \(fast pace\)/);
  assert.match(auto, /\*\*No interface test during the tasks\*\*/);
  assert.match(lire(RACINE, "references", "regles-realisation.md"), /\*\*Pace\*\* \(profile, « Rythme »\): « à choisir »[^\n]*« rapide »/);
  assert.match(lire(RACINE, "agents", "implementer.md"), /\*\*Essential tests\*\* \(fast pace/);
  assert.match(lire(RACINE, "references", "tests", "gherkin.md"), /at fast pace[^|]*only `@integration` \(including `@securite`\)[^|]*main journey included, is `@manuel`/);
});

test("dépôt distant et envoi : relier dans depot-distant.md, envoyer dans envoi.md, chacun chargé par ses commandes", () => {
  const depot = lire(RACINE, "references", "depot-distant.md");
  const envoi = lire(RACINE, "references", "envoi.md");
  assert.match(depot, /^## 1\. Link the project to a remote repository$/m);
  assert.doesNotMatch(depot, /Choisir comment envoyer le travail|Envoyer après chaque tâche|Fin du plan, en mode PR|Choose how to send|Send after each|End of the plan, in PR mode/);
  for (const t of ["## 1. Choose how to send a plan's work", "## 2. Send after each committed task", "## 3. End of the plan, in PR mode"]) assert.ok(envoi.includes(t), t);
  assert.doesNotMatch(envoi, /Relier le projet à un dépôt distant|^## .*Link the project to a remote repository/m);
  // Plus aucun renvoi à l'ancien titre commun.
  const fautifs = TEXTES.filter(({ texte }) => /Le dépôt distant et l'envoi du travail|The remote repository and sending (?:the|a plan's) work/i.test(texte))
    .map(({ fichier }) => fichier);
  assert.deepStrictEqual(fautifs, []);
  assert.match(OUTIL, /^ {4}commit\)\n(?: {6}[^\n]*\n)* {6}afficher "Sending the work" "\$REF\/envoi\.md"/m);
});

test("envoi : sans suivi de la mise en ligne chez l'hébergeur, laissé à deploy et status", () => {
  assert.match(lire(RACINE, "references", "envoi.md"), /\*\*After sending, move straight on\.\*\*[^\n]*`\/pulse:deploy` and `\/pulse:status`[^\n]*fast pace/);
});

test("spirc : une ronde de départ unique (rythme, options à cocher, tests, envoi), posée même en mode découverte", () => {
  const spirc = skillTexte("spirc");
  const ronde = spirc.split("**Starting round**")[1].split("\n\n**Scope**")[0];
  for (const t of ["a single round", "« Comment réaliser cette user story ? »", "`multiSelect`", "« Enchaîner les tâches sans m'arrêter » (`-a`", "« Travailler dans un dossier à part » (`-w`)", "**Tests**", "**Sending**", "even in discovery mode"])
    assert.ok(ronde.includes(t), t);
  assert.doesNotMatch(spirc, /« Comment avancer \? »/, "plus de question de rythme après le plan");
  assert.doesNotMatch(ronde, /sécurité à chaque tâche|security (?:audit |check |checked )?(?:at|for|on|after) (?:each|every) task/i, "la sécurité se contrôle à la fin, sans option");
});

test("rythme rapide : aucun test de l'interface pendant les tâches ; avec spirc, une relecture et une vérification de toute l'US, puis la fiche de fin d'US", () => {
  const examen = lire(RACINE, "references", "examen.md");
  assert.ok(examen.includes("with `/pulse:spirc`, no examination per task: the whole US is examined once, at the end (`spirc/examen-us.md`)"));
  assert.ok(examen.includes("Otherwise: `pulse:reviewer` alone, on the task's code; no verifier, no application started or queried"));
  const us = lire(RACINE, "skills", "spirc", "references", "examen-us.md");
  assert.match(us, /run the US's tests once/);
  assert.match(us, /`pulse:reviewer`[^\n]*`git diff <départ>\.\.HEAD`/);
  assert.match(us, /`pulse:verifier`[^\n]*\*\*only once\*\*[^\n]*without the build/);
  assert.match(us, /US-<AAAA-MM-JJ>\.md/);
  assert.match(us, /`pulse-aidd revue US-XXX`/);
  assert.ok(lire(RACINE, "references", "tests-automatiques.md").includes("**No interface test during the tasks**"));
  assert.ok(!/Vérification légère|light(?:weight)? verification/i.test(lire(RACINE, "agents", "verifier.md")));
  const spirc = skillTexte("spirc");
  assert.ok(spirc.includes("**Fast pace**: no [R] per task; after [I] and its checks (for a task with a mockup, the mockup check: `pulse-aidd reference fidelite-maquette.md#3`), go to [C]."));
  assert.ok(spirc.includes("then run `pulse-aidd reference spirc/examen-us.md` and apply it"));
  assert.match(skillTexte("commit"), /called by `\/pulse:spirc` at fast pace: continue/);
});

test("maquette retenue : reproduite (HTML et CSS lus en entier), comparée zone par zone, captures regardées par l'appelant, même en rythme rapide", () => {
  const fidelite = lire(RACINE, "references", "fidelite-maquette.md");
  for (const t of ["read `desktop.html` and `mobile.html` of `retenue/` **in full**", "Reproduce its **structure**", "Reproduce its **values**", "Compare **zone by zone**", "`| Zone | Maquette | Écran | Écart |`", "even if colors and texts match", "**Check each mocked-up task before its commit**, even at fast pace", "**Look at the captures yourself**", '"Matches the mockup" alone is not enough'])
    assert.ok(fidelite.includes(t), t);
  assert.match(lire(RACINE, "agents", "implementer.md"), /`pulse-aidd reference fidelite-maquette\.md#1` and apply it/);
  assert.match(lire(RACINE, "agents", "implementer.md"), /^## Maquette$/m);
  assert.match(lire(RACINE, "agents", "verifier.md"), /« L'écran reproduit la maquette retenue »[^\n]*fidelite-maquette\.md#2`/);
  assert.match(lire(RACINE, "references", "examen.md"), /except the check of a mocked-up task/);
  assert.match(lire(RACINE, "references", "deleguer.md"), /fidelite-maquette\.md` § 3/);
});

test("écrans : la présentation se choisit dans la spec, les maquettes se proposent, plan et implementer la suivent", () => {
  // Les phrases imposées vivent dans « Présentation des écrans », chargée par contexte spec ; la spec y renvoie.
  const presentation = lire(RACINE, "skills", "spec", "references", "presentation.md");
  assert.match(presentation, /^Presentation is the user's decision: ask, without choosing for them\.$/m);
  for (const t of ["« Comment présenter <les factures> ? »", "« Où créer ou modifier <une facture> ? »", "« Dans une fenêtre par-dessus la liste »", "« Voir 2 ou 3 propositions d'écran à comparer avant de coder (Recommandé) »", "`/pulse:ui maquettes US-XXX`", "chosen by the criteria in parentheses"])
    assert.ok(presentation.includes(t), t);
  assert.doesNotMatch(presentation, /ui\/motifs\.md/, "les critères entre parenthèses suffisent");
  assert.match(presentation, /A screen with neither information nor form: « sans objet » in the « Présentation » column/);
  assert.match(lire(RACINE, "skills", "spec", "SKILL.md"), /only when no `TBD:`, no missing presentation and no « à corriger » finding from `pulse-aidd verifier-spec` remains/);
  const specSkill = lire(RACINE, "skills", "spec", "SKILL.md");
  assert.match(specSkill, /^### 1 bis\. Choose the screen presentation\n\nApply "Screen presentation" \(loaded under "Command references"\)/m);
  assert.doesNotMatch(specSkill, /« Comment présenter <les factures> \? »/, "questions recopiées dans le SKILL");
  assert.match(specSkill, /`presentation-manquante`[^\n]*before (validation|locking)/, "une présentation manquante se pose à la personne avant le verrouillage");
  assert.ok(contexteCharge("spec").includes("===== Screen presentation ====="));
  assert.match(lire(RACINE, "skills", "spec", "assets", "spec.md"), /\| Présentation \(choisie par la personne\) \|/);
  assert.match(lire(RACINE, "skills", "spec", "assets", "spec.md"), /\*\*Maquettes\*\* :/);
  assert.match(skillTexte("plan"), /its \*\*presentation\*\*, copied word for word from the spec's « Présentation » column/);
  assert.match(skillTexte("spirc"), /If its « Maquettes » line is « à voir »: first run `pulse-aidd etape ui --sans-communes`/);
  assert.match(lire(RACINE, "agents", "implementer.md"), /\*\*Screen presentation\*\*: follow the one the user chose/);
});

test("tests essentiels : intégration et sécurité nécessaires seulement, ceux de la tâche une fois, ceux de l'US une fois à sa fin", () => {
  const auto = lire(RACINE, "references", "tests-automatiques.md");
  assert.ok(auto.includes("**Only the necessary integration and security tests**"));
  assert.ok(auto.includes("**Run once per task, and only its own**"));
  assert.ok(auto.includes("**The US's tests run once**"));
  assert.ok(auto.includes("**Only the quick checks**") && auto.includes("`next build`"), "pas de construction en rythme rapide");
  assert.ok(lire(RACINE, "agents", "implementer.md").includes("essential tests: never « construire »"));
  assert.ok(lire(RACINE, "agents", "implementer.md").includes("only the task's test files, and nothing if the task has none"));
  assert.ok(lire(RACINE, "skills", "spirc", "references", "examen-us.md").includes("**Tests**: run the US's tests once, with the automatic checks, through `pulse-aidd preuve lancer --portee us <US-XXX>`"));
});

test("série : deux US indépendantes en même temps, avec accord, dossiers à part rassemblés dès la fin de leur construction", () => {
  const serie = lire(RACINE, "skills", "spirc", "references", "serie.md");
  const bis = serie.split("## 4 bis. Two US at the same time")[1] || "";
  assert.match(bis, /\*\*Two at a time at most\.\*\*/);
  assert.match(bis, /« En parallèle avec »/);
  assert.match(bis, /\(Recommandé\) » \/ « L'une après l'autre »/);
  assert.match(bis, /\*\*without entering it\*\*/);
  assert.match(bis, /« Dossier de travail : `<chemin absolu du dossier à part>` »/);
  assert.match(bis, /`git merge --abort`[^\n]*never overwriting/);
  assert.match(bis, /The sending still waits for the user's tests/);
  assert.match(lire(RACINE, "references", "worktree.md"), /Except in a series \(`spirc\/serie\.md`\), with their approval\./);
  assert.match(lire(RACINE, "agents", "implementer.md"), /\*\*Working folder\*\*: if given/);
});

test("règles contrôlées : décrites une fois, citées par la mémoire et le modèle, appliquées par verifier.js", () => {
  const regles = lire(RACINE, "references", "regles-controlees.md");
  assert.match(regles, /— Contrôle : interdit `parseFloat\(` dans `src\/prix\/`/);
  assert.match(lire(RACINE, "references", "memoire.md"), /`pulse-aidd reference regles-controlees\.md`/);
  assert.match(lire(RACINE, "templates", "aidd-memory-technical.md"), /« — Contrôle : … »/);
  assert.match(lire(RACINE, "templates", "verifier.js"), /function controlerRegles\(/);
});

test("documents produits sans bruit : technical.md dit la pile retenue, hypothèses et questions ouvertes seulement dans le brief", () => {
  // Les besoins, les options comparées et les raisons du choix restent dans la conversation et dans « Décisions techniques ».
  const technical = lire(RACINE, "skills", "tech", "assets", "technical.md");
  for (const titre of ["## Les besoins qui guident le choix", "## Les options comparées", "## Ce qu'on a écarté"]) {
    assert.ok(!technical.includes(titre), `technical.md : ${titre} retiré`);
  }
  assert.doesNotMatch(technical, /Pourquoi/);
  assert.doesNotMatch(lire(DEPOT, "plugins", "pulse-vibe-next", "references", "technical.md"), /Pourquoi/);
  assert.match(lire(RACINE, "skills", "tech", "SKILL.md"), /one dated line per decision in « Décisions techniques » \(the choice and its reason/);
  // Un fait, un seul endroit : le brief garde les hypothèses et les questions ouvertes, le PRD y renvoie.
  const brief = lire(RACINE, "templates", "brief.md");
  const prd = lire(RACINE, "templates", "prd.md");
  assert.match(brief, /^## Hypothèses à vérifier$/m);
  assert.match(brief, /^## Questions ouvertes$/m);
  assert.doesNotMatch(prd, /^## .*(Hypothèses|questions ouvertes)/im);
  assert.match(prd, /Les hypothèses à vérifier et les questions ouvertes sont dans `docs\/brief\.md`\./);
});

test("décision 5 : projet existant, tech puis memory creer ; la pile écrite seulement dans docs/technical.md et « Stack technique »", () => {
  const memory = lire(RACINE, "skills", "memory", "SKILL.md");
  assert.match(memory, /code but no `docs\/technical\.md`[^\n]*typing `\/pulse:tech`/, "memory creer : tech avant les conventions");
  // Mémoire pas encore branchée : la brancher d'abord (pulse-aidd etat répond R6 tant qu'elle ne l'est pas), puis tech.
  assert.match(memory, /\*\*Project with code but no `docs\/technical\.md`\*\*: create the missing files \(step 2\) and connect the memory \(step 5\); then propose typing `\/pulse:tech`/);
  // creer qui ne trouve aucune convention le note, pour que pulse-aidd etat passe à la suite (R8d ne revient pas).
  assert.match(memory, /`- Aucune convention propre relevée \(AAAA-MM-JJ\)\.`/);
  // R8d lit le repère que tech écrit pour un projet existant (pulse-aidd etat, fait pileObservee).
  assert.ok(lire(RACINE, "skills", "tech", "SKILL.md").includes("« Projet existant : pile observée »"));
  // Changement de pile décidé : le repère reste (R8d toujours proposé).
  assert.ok(lire(RACINE, "skills", "tech", "SKILL.md").includes("« Projet existant : pile observée, changement décidé »"));
  assert.ok(lire(RACINE, "scripts", "etat.js").includes("Projet existant : pile observée"));
  assert.match(memory, /the created files, and those still the bare template/, "creer remplit aussi les fichiers restés au modèle");
  assert.match(memory, /the stack stays in `docs\/technical\.md` and the « Stack technique » block/);
  assert.doesNotMatch(memory, /pile et conventions depuis|stack and conventions from/);
  const memoire = lire(RACINE, "references", "memoire.md");
  assert.match(memoire, /\| Project-specific code conventions, specific security, technical pitfalls and lessons, technical decisions \(the stack: « Stack technique » block of `CLAUDE\.md` and `docs\/technical\.md`\) \| `aidd_docs\/memory\/technical\.md` \|/);
  assert.match(lire(RACINE, "skills", "init", "SKILL.md"), /`\/pulse:tech` \(document the tools observed in the code\), then `\/pulse:memory creer`/);
  // Les seuils de taille sont écrits dans les règles de la mémoire et dans l'action compacter, pas ailleurs dans la commande.
  assert.strictEqual((memory.match(/140/g) || []).length, 1, "cible écrite une fois dans memory");
  assert.strictEqual((memory.match(/95 ?%/g) || []).length, 1, "seuil écrit une fois dans memory");
});

test("qualite et tests : aucun texte livré ne les lance sans famille, morceau, --tout ni --checklists", () => {
  const sansNom = /pulse-aidd (qualite|tests)`/;
  const textes = [];
  for (const plugin of PLUGINS) for (const ext of [".md", ".js"]) textes.push(...fichiers(plugin, ext).filter((f) => !f.endsWith(".test.js") && !f.includes("node_modules")));
  for (const f of textes) assert.doesNotMatch(lire(f), sansNom, `${path.relative(DEPOT, f)} : « pulse-aidd qualite » ou « tests » sans famille`);
});

// Une famille tient sous 30 000 caractères, pas deux : « clean-code composants » fait 31 720, « clean-code securite » 35 288.
// Au-delà, Claude Code enregistre la sortie dans un fichier et n'en montre qu'un aperçu. Les textes livrés citent donc une commande par famille
// (l'outil accepte toujours plusieurs familles, mais aucune consigne ne le demande).
test("qualite : aucun texte livré ne lance deux familles entières dans le même appel (leurs checklists, oui : 6 000 caractères)", () => {
  const famille = "(?:clean-code|composants|securite|organisation)";
  const combine = new RegExp(`pulse-aidd qualite ${famille}(?: ${famille})+(?!(?: ${famille})* --checklists)`);
  assert.ok(!combine.test("`pulse-aidd qualite clean-code composants organisation --checklists`"), "auto-test : checklists réunies permises");
  const textes = [];
  for (const plugin of PLUGINS) textes.push(...fichiers(plugin, ".md").filter((f) => !f.includes(`${path.sep}tests${path.sep}`) && !f.includes("node_modules")));
  assert.ok(textes.length > 100, "textes relevés : " + textes.length);
  assert.ok(combine.test("lancer `pulse-aidd qualite clean-code composants` ici"), "auto-test du repérage");
  assert.ok(!combine.test("`pulse-aidd qualite clean-code`, then `pulse-aidd qualite composants`"), "auto-test : une famille par appel");
  for (const f of textes) assert.doesNotMatch(lire(f), combine, `${path.relative(DEPOT, f)} : plusieurs familles dans un appel`);
});

test("agents de la boucle : chacun charge seulement les règles utiles", () => {
  const agent = (nom) => lire(RACINE, "agents", `${nom}.md`);
  const implementer = agent("implementer");
  assert.match(implementer, /one command per family/);
  assert.match(implementer, /Read each output in full, uncut/);
  const choix = lire(RACINE, "references", "qualite", "README.md");
  for (const famille of ["clean-code", "composants", "experience", "securite", "organisation"]) assert.match(choix, new RegExp(`\`${famille}\``), famille);
  assert.match(agent("reviewer"), /`pulse-aidd qualite composants organisation --checklists`/);
  assert.match(agent("test-writer"), /`pulse-aidd tests ecrire gherkin/);
  assert.match(agent("test-runner"), /`pulse-aidd tests ecrire/);
  for (const nom of ["implementer", "reviewer", "test-writer", "test-runner"]) assert.match(agent(nom), /\bin full\b/, `${nom} : règles lues en entier`);
  for (const nom of ["implementer", "reviewer", "test-writer", "test-runner"]) {
    assert.doesNotMatch(agent(nom), /`pulse-aidd (?:qualite|tests)`/, `${nom} : chargement complet`);
  }
  assert.match(lire(RACINE, "references", "tests-dabord.md"), /`pulse-aidd tests ecrire gherkin/);
});

test("règles de Pulse lues en entier : consigne dans travail-sobre.md, aucun agent ne coupe la sortie", () => {
  assert.match(lire(RACINE, "references", "travail-sobre.md"), /\bin full\b/);
  for (const f of fichiers(RACINE, ".md").filter((x) => x.includes(`${path.sep}agents${path.sep}`))) {
    assert.doesNotMatch(lire(f), /pulse-aidd (?:qualite|reference|tests|pile)[^\n]*\|\s*(?:head|grep|tail|sed)\b/, `${path.relative(DEPOT, f)} : sortie de règles coupée`);
  }
});

// Chaque sortie d'une famille ou d'un morceau reste lisible en entier (sous la limite d'affichage de 30 000 caractères).
// Garde les tâches de raccourcissement des familles (2.3b et 2.3c du refactoring d'optimisation).
test("qualite <famille> et tests <morceau> : chaque sortie fait moins de 30 000 caractères", () => {
  const { spawnSync } = require("child_process");
  const sorties = [["qualite", ["clean-code", "organisation", "composants", "experience", "securite"]], ["tests", ["strategie", "ecrire", "unitaire", "integration", "bout-en-bout", "tdd", "gherkin"]]];
  for (const [type, noms] of sorties) {
    for (const nom of noms) {
      const r = spawnSync("bash", ["bin/pulse-aidd", type, nom], { cwd: RACINE, encoding: "utf8" });
      assert.strictEqual(r.status, 0, `${type} ${nom} : échec ${r.stderr}`);
      assert.ok(r.stdout.length > 0, `${type} ${nom} : sortie vide`);
      assert.ok(r.stdout.length < 30000, `${type} ${nom} : ${r.stdout.length}`);
    }
  }
});

test("correction ciblée : l'implementer reçoit les constats et charge leurs familles de qualité", () => {
  for (const [nom, texte] of [
    ["examen.md", lire(RACINE, "references", "examen.md")],
    ["spirc", lire(RACINE, "skills", "spirc", "references", "boucle.md")],
    ["deleguer.md", lire(RACINE, "references", "deleguer.md")],
  ]) assert.match(texte, /quality families (?:they concern|concerned)/, nom);
  assert.match(lire(RACINE, "agents", "reviewer.md"), /`pulse-aidd qualite composants organisation --checklists`/, "le reviewer charge lui-même les checklists de qualité");
  // Le message de délégation est écrit une fois (deleguer.md) ; les deux commandes y renvoient.
  assert.match(lire(RACINE, "references", "deleguer.md"), /the task's quality families/);
  for (const fichier of [["implement", "SKILL.md"], ["spirc", "references", "boucle.md"]]) assert.match(lire(RACINE, "skills", ...fichier), /per `deleguer\.md`/, fichier.join("/"));
});

// Aucune commande n'en lance une autre : les commandes /pulse:* ont disable-model-invocation: true.
// Une commande enchaîne une étape avec `pulse-aidd etape <commande> --sans-communes`, ou écrit « tapez `/pulse:…` ».
// Formes interdites (un verbe d'action adressé au modèle devant la commande) ; permis : une ligne qui dit « tapez »/« taper »,
// et les lignes « Prochaine étape ».
const LIGNE_PERMISE = /tapez|taper|Prochaine étape|\btyping\b|\b(?:types?|typed) `\/pulse:|`, typed by the user|Next step/i;
const RENVOIS_INTERDITS = [
  [/\b(?:lancer|enchaînez sur|run|(?<!the )launch|chain (?:on )?to)\b[^`\n.]{0,25}`\/pulse:/, "lancer / enchaîner sur une commande", "Voulez-vous lancer `/pulse:spec US-003` d'abord ?"],
  [/\b(?:avec|with) `\/pulse:(?:fix|auto-fix|get-help)\b/, "corriger ou demander de l'aide « avec /pulse:… »", "un par un, avec `/pulse:fix`"],
  [/\b(?:corriger|(?<!a )fix)[^`\n]{0,20}\((?:ou |or )?`\/pulse:(?:fix|auto-fix)\b/, "corriger par /pulse:fix ou /pulse:auto-fix", "corriger (ou `/pulse:fix`)"],
  [/(?:erreurs :|errors:) `\/pulse:auto-fix\b/, "beaucoup d'erreurs : /pulse:auto-fix", "s'il reste beaucoup d'erreurs : `/pulse:auto-fix`"],
  [/\b(?:puis|then) ?: ?`\/pulse:commit`/, "puis /pulse:commit", "puis : `/pulse:commit`, `git push`"],
  [/\bpropos(?:er|ez) d'abord `\/pulse:review`|\b(?:propose|offer|suggest) `\/pulse:review` first\b|\bfirst (?:propose|offer|suggest) `\/pulse:review`/, "proposer d'abord /pulse:review", "proposer d'abord `/pulse:review` puis"],
  [/« [^»\n]*`\/pulse:[^`\n]*` \(Recommandé\)/, "réponse proposée qui contient la commande", "« Reprendre avec `/pulse:init` (Recommandé) »"],
  [/Recommandé\) » \(`\/pulse:/, "réponse proposée suivie de la commande", "« La reprendre (Recommandé) » (`/pulse:spirc US-XXX`)"],
  [/(?:\bproposez|enchaînez sur|\bpropose|\boffer|\bsuggest|\bchain (?:on )?to) `\/pulse:secrets fuite\b|\b(?:propos(?:er|ez)|propose|offer|suggest) `\/pulse:memory retenir\b/, "fuite ou mémoire lancée par une commande", "proposez `/pulse:secrets fuite`"],
  [/\b(?:proposer|proposez|appliquer|appliquez|enchaîner sur|enchaînez sur|traite avec|enregistrer avec|propose|offer|suggest|apply|chain (?:on )?to|handled? with|commit (?:it )?with|save (?:it )?with)\s+(?:(?:d'abord|first)\s+)?`\/pulse:(?:commit|fix|auto-fix|review|secrets fuite|get-help|memory retenir)\b/, "verbe d'action devant une commande que le modèle ne peut pas lancer", "l'enregistrer avec `/pulse:commit`"],
  [/\(`\/pulse:memory retenir`\)/, "mémoire lancée par une commande", "fichier de décision (`/pulse:memory retenir`)"],
  [/\b(?:enregistrer|mettre en ligne|enregistrez|mettez en ligne|(?<!the )commit|save|go live|put online|publish)\b[^`\n]{0,60}\(`\/pulse:(?:commit|deploy)\b|\b(?:Enregistrer et mettre en ligne|(?:Commit|Save) and (?:go live|put online|publish)) ?: ?`\/pulse:/i, "enregistrer ou mettre en ligne par une commande que le modèle ne peut pas lancer", "enregistrer (`/pulse:commit`), mettre en ligne (`/pulse:deploy`) ; Enregistrer et mettre en ligne : `/pulse:commit`"],
];
test("aucune commande n'en lance une autre : elle enchaîne une étape ou fait taper la suivante", () => {
  for (const [forme, nom, exemple] of RENVOIS_INTERDITS) assert.match(exemple, forme, `la forme « ${nom} » reconnaît son exemple`); for (const exemple of ["run `/pulse:spec US-003` first", "one by one, with `/pulse:fix`", "fix (or `/pulse:fix`)", "many errors: `/pulse:auto-fix`", "then: `/pulse:commit`", "propose `/pulse:review` first", "propose `/pulse:secrets fuite`", "commit it with `/pulse:commit`", "commit (`/pulse:commit`)", "Commit and publish: `/pulse:commit`"]) assert.ok(!LIGNE_PERMISE.test(exemple) && RENVOIS_INTERDITS.some(([forme]) => forme.test(exemple)), `exemple anglais reconnu : ${exemple}`);
  const fautifs = [];
  for (const { fichier, texte } of TEXTES) {
    if (!/(^|[\\/])(skills|agents|references)[\\/]/.test(fichier)) continue;
    texte.split("\n").forEach((ligne, i) => {
      if (LIGNE_PERMISE.test(ligne)) return;
      for (const [forme, nom] of RENVOIS_INTERDITS) if (forme.test(ligne)) fautifs.push(`${fichier}:${i + 1} (${nom})`);
    });
  }
  assert.deepStrictEqual(fautifs, []);
});

test("une correction garde clean-code et la sécurité du code dès qu'elle touche le serveur", () => {
  assert.match(lire(RACINE, "agents", "implementer.md"), /For a fix: `clean-code`, the families of the received findings, and `securite` as soon as the fix touches/);
});

test("spirc : le bout en bout se lance aussi en autonome, le rythme rapide est transmis, le profil « rapide » vaut -f", () => {
  const spirc = lire(RACINE, "skills", "spirc", "SKILL.md");
  // Test groupé et Fin : lus en fin de plan seulement (skills/spirc/references/fin.md).
  assert.match(spirc, /### Grouped test and End\n\n[^\n]*`pulse-aidd reference spirc\/fin\.md`/);
  const fin = lire(RACINE, "skills", "spirc", "references", "fin.md");
  const groupe = fin.slice(fin.indexOf("## Grouped test"), fin.indexOf("## End"));
  assert.match(groupe, /\*\*At full pace\*\*: first the final security audit \(§ "Final security audit" of `\/pulse:spirc`\), then « Tester de bout en bout »/, "Test groupé");
  assert.match(fin.slice(fin.indexOf("## End")), /Full pace outside autonomous mode, US done: the final security audit \(§ "Final security audit" of `\/pulse:spirc`\), then « Tester de bout en bout »/, "Fin");
  assert.doesNotMatch(spirc, /^(?:Hors autonome, US faite|(?:Full pace )?outside autonomous mode, US done)/im);
  // Le rythme rapide est transmis à l'implementer par le texte de délégation, écrit une fois.
  assert.match(lire(RACINE, "skills", "spirc", "references", "boucle.md"), /Delegate to \*\*`pulse:implementer`\*\* per `deleguer\.md`/);
  assert.match(lire(RACINE, "references", "deleguer.md"), /at fast pace: (?:the )?"essential tests"(?: instruction)? \(reference "Automated tests", § 2 bis\)/);
  assert.match(spirc, /the pace is the profile's \(« rapide » means `-f`\)/);
});

test("implementer : [I] Implémenter, en coulisse ; un secret à inventer est rendu à l'appelant", () => {
  const texte = lire(RACINE, "agents", "implementer.md");
  const description = texte.match(/^description:.*$/m)[0];
  assert.doesNotMatch(description, /phase Exécuter|mode sous-agent|Execute phase|sub-?agent mode/i);
  assert.match(texte, /un secret à inventer : son NOM, que l'appelant génère avec l'accord de la personne/);
});

test("explorer sans numéro de checklist inventé, implementer sans doublon de la méthode", () => {
  const explorer = lire(RACINE, "agents", "explorer.md");
  assert.doesNotMatch(explorer, /point S… de la checklist|(?:item|point) S… of the checklist|\bS\d+\b/, "l'explorer ne charge pas la checklist : pas de numéro");
  assert.match(explorer, /sécurité \(donnée personnelle, accès réservé, saisie affichée, clé secrète\), régression possible, cas limite/);
  const implementer = lire(RACINE, "agents", "implementer.md");
  assert.doesNotMatch(implementer, /Toujours appliquer les règles de qualité de code, chargées par famille \(étape 3 de la méthode\)|Always apply the code quality rules, loaded (?:by|per) family \(step 3 of the method\)/i);
  assert.match(implementer, /code-concepts\.md/, "le pointeur vers les concepts de code reste, avec son quand");
});

test("agents : aucun ne cite les gestes qui touchent la production comme un geste à faire lui-même", () => {
  for (const f of AGENTS_PAR_PLUGIN) assert.doesNotMatch(lire(f), /pulse-aidd secrets (generer|envoyer|elaguer|redeployer)/, path.relative(DEPOT, f));
});

test("pulse-aidd : SK n'est affecté qu'une fois", () => {
  assert.strictEqual((lire(RACINE, "bin", "pulse-aidd").match(/^SK=/gm) || []).length, 1);
});

test("aucun motif allowed-tools ne finit par un guillemet isolé", () => {
  const problemes = [];
  for (const fichier of SKILLS_PAR_PLUGIN) {
    for (const motif of motifsBash(fichier)) {
      // Un guillemet en trop (nombre impair dans le motif) : Bash(start "" *.html") ne correspond à rien.
      if ((motif.match(/"/g) || []).length % 2 === 1) problemes.push(`${path.relative(DEPOT, path.dirname(fichier))} : Bash(${motif})`);
    }
  }
  assert.deepStrictEqual(problemes, []);
});

// ---------------------------------------------------------------- Preuve unique (pulse-aidd preuve)

test("preuve unique : le verifier et le test-runner la produisent, l'implementer et le reviewer la laissent, le test-runner juge avec les checklists", () => {
  const agent = (nom) => lire(RACINE, "agents", `${nom}.md`);
  for (const nom of ["verifier", "test-runner"]) assert.match(agent(nom), /`pulse-aidd preuve lancer --portee us <US-XXX>/, `${nom} produit la preuve`);
  assert.match(agent("verifier"), /`pulse-aidd preuve etat --exiger us <US-XXX>/, "le verifier lit d'abord la preuve");
  assert.match(agent("verifier"), /`--construire` if « Construire » exists[^.]*page, a route or the configuration/, "construction seulement pour une page, une route ou la configuration");
  assert.doesNotMatch(agent("verifier"), /lancé pendant cette vérification|run during this verification/, "un test compte s'il a été lancé sur le contenu actuel des fichiers");
  for (const nom of ["implementer", "reviewer"]) assert.doesNotMatch(agent(nom), /preuve lancer/, `${nom} ne produit pas la preuve`);
  assert.match(agent("test-runner"), /`pulse-aidd tests ecrire --checklists/, "le test-runner juge avec les checklists");
  assert.doesNotMatch(agent("test-runner"), /(?:surtout|especially|above all) `tests\/ecrire-un-test\.md`/);
  assert.match(agent("test-writer"), /in « corriger » mode: `pulse-aidd tests ecrire <niveau> --checklists`/, "test-writer : mode corriger avec les checklists");
  for (const nom of ["verifier", "test-runner", "test-writer"]) assert.doesNotMatch(agent(nom).match(/^description:.*$/m)[0], /Utilisé par|Used by/i, `${nom} : description sans « Utilisé par »`);
  const auto = lire(RACINE, "references", "filet.md");
  assert.match(auto, /read it per "Read the proof" of `pulse-aidd reference examen\.md`/);
  assert.match(lire(RACINE, "references", "examen.md"), /\*\*Read the proof\*\*: `pulse-aidd preuve etat --exiger us <US-XXX>`/, "le filet lit la preuve");
  assert.match(auto, /`pulse-aidd preuve lancer --portee us <US-XXX>`/, "le filet relance la preuve si besoin");
  assert.doesNotMatch(auto, /après la dernière modification de fichier|after the last (?:file (?:change|modification)|(?:change|modification) (?:to|of) (?:a|the) files?)/, "l'empreinte décide, plus le jugement du modèle");
  const dabord = lire(RACINE, "references", "tests-dabord.md");
  assert.doesNotMatch(dabord, /\(recopiés\)|\(recopiées\)|\(copied(?: verbatim)?\)/, "délégation au test-writer sans recopie");
  assert.match(dabord, /The agent reads [^.]*`docs\/technical\.md` itself/);
  assert.match(dabord, /rerun the test-runner in « vert attendu » phase \*\*before\*\* the control review/);
});

test("examen : rapport au modèle chargé à l'étape, délégations sans recopie de docs/technical.md, preuve unique lue et exigée", () => {
  const examen = lire(RACINE, "references", "examen.md");
  assert.match(examen, /`pulse-aidd modele revue\.md`/, "le modèle de rapport se charge à l'étape du rapport");
  assert.match(examen, /`pulse-aidd preuve etat --exiger us <US-XXX>`/, "la ligne « Filet anti-régression » vient de la preuve");
  assert.match(examen, /🟠 Haute finding/, "un échec de la preuve devient un constat Haute");
  const ligne = (agent) => examen.split("\n").find((l) => l.startsWith(`- **\`pulse:${agent}\`**:`)) || "";
  for (const agent of ["reviewer", "verifier"]) {
    assert.ok(ligne(agent), agent);
    assert.doesNotMatch(ligne(agent), /sections? « (Pile retenue|Commandes du projet) »|« (Pile retenue|Commandes du projet) »(?: and « [^»]+ »)? sections?/, `${agent} : docs/technical.md non recopié`);
    assert.match(ligne(agent), /The agent reads [^.]*(?:\.md[^.]*)* itself/, `${agent} lit lui-même ses documents`);
  }
  assert.match(ligne("reviewer"), /without verifier \(fast pace\), the instruction to write the « Test manuel » section/);
  assert.match(examen, /the test-runner in « vert attendu » phase first/, "relecture de contrôle : le test-runner d'abord");
  for (const skill of ["review", "spirc"]) {
    assert.match(skillTexte(skill), /`pulse-aidd modele revue\.md`/, `${skill} : pointeur du modèle de rapport`);
    assert.ok(motifsBash(path.join(RACINE, "skills", skill, "SKILL.md")).some((m) => couvre(m, "pulse-aidd preuve etat --exiger us US-003")), `${skill} : preuve autorisée`);
  }
  assert.doesNotMatch(skillTexte("review"), /Les références et modèles cités dans cette commande figurent dans ce contexte|references and templates cited in this command are (?:all )?in this context/i);
  const reviewer = lire(RACINE, "agents", "reviewer.md");
  assert.doesNotMatch(reviewer, /Lancer les contrôles automatiques|\bRun the automatic checks/, "le reviewer ne relance pas les contrôles");
  for (const phrase of reviewer.split(/(?<=[.;])\s/).filter((x) => /automatic checks of « Commandes du projet »/.test(x)))
    assert.match(phrase, /^Without a verifier in the examination/, "le reviewer lance les contrôles seulement sans verifier dans l'examen");
  assert.doesNotMatch(reviewer.match(/^description:.*$/m)[0], /Utilisé par|Used by/i);
  assert.match(reviewer, /## Test manuel à faire par la personne \(seulement si le message l'indique : examen sans verifier\)/);
  assert.match(lire(RACINE, "skills", "spirc", "references", "examen-us.md"), /1\. \*\*Tests\*\*: run the US's tests once[^\n]*`pulse-aidd preuve lancer --portee us <US-XXX>`/);
  assert.match(lire(RACINE, "skills", "spirc", "references", "examen-us.md"), /`pulse-aidd modele revue\.md`/);
});

test("test : références des tests chargées à la demande, délégation au test-writer sans recopie de docs/technical.md", () => {
  const t = skillTexte("test");
  assert.match(t, /When it is « aucune »: apply `pulse-aidd reference tests-outil\.md`/);
  assert.match(t, /Only for a spec without scenarios[^\n]*`pulse-aidd tests gherkin`/);
  assert.match(t, /To write tests \*\*before\*\* the code of a new task: `\/pulse:implement -t` or `\/pulse:spirc -t`\.\n/);
  const delegation = t.split("\n").find((l) => l.startsWith("2. Delegate to **`pulse:test-writer`**")) || "";
  assert.ok(delegation, "délégation au test-writer");
  assert.doesNotMatch(delegation, /« Pile retenue »|contrat recopié|copied contract|contract copied/);
  assert.match(delegation, /The agent reads `docs\/technical\.md` itself/);
  assert.doesNotMatch(t, /Les références citées dans cette commande figurent dans ce contexte|references cited in this command are (?:all )?in this context/i);
  assert.match(t, /`pulse-aidd etape fix --sans-communes`/, "échec dû au code : l'étape fix enchaînée");
  assert.ok(!motifsBash(path.join(RACINE, "skills", "test", "SKILL.md")).some((m) => m.startsWith("git add")), "test n'autorise pas git add");
});

test("preuve : relance seulement pour périmée, aucune ou portée insuffisante ; rouge à jour = échecs à corriger ; filet limité sans boucle", () => {
  const examen = lire(RACINE, "references", "examen.md");
  const auto = lire(RACINE, "references", "filet.md");
  const verifier = lire(RACINE, "agents", "verifier.md");
  for (const [nom, texte] of [["examen.md", examen], ["verifier.md", verifier]]) {
    assert.match(texte, /« à jour » ❌[^.]*without a rerun/, `${nom} : une preuve rouge à jour se corrige, sans relance`);
    assert.match(texte, /the rerun (?:its line indicates|given by its line)/, `${nom} : la relance vient de la ligne de la preuve`);
    assert.match(texte, /--portee tache|task-scope proof/, `${nom} : le filet limité se lit en portée tâche`);
    assert.doesNotMatch(texte, /ne prouve rien : relancer|« à jour » et ✅ ; sinon, relancer|proves nothing: rerun|« à jour » (?:and|with) ✅[^.;]*; otherwise,? rerun/, `${nom} : pas de relance d'une preuve rouge`);
  }
  assert.match(examen, /limited net/, "examen : le message au verifier dit le filet limité");
  assert.match(auto, /the US's tests run once at the end of the US/, "filet limité : les tests de l'US à sa fin");
  assert.doesNotMatch(lire(RACINE, "agents", "reviewer.md"), /extraits du message de délégation|(?:excerpts|extracts) (?:from|of|in) the delegation message/);
  assert.match(lire(RACINE, "agents", "test-runner.md"), /failing automatic check[^.]*« code »/, "test-runner : un contrôle rouge se classe code");
  assert.match(lire(RACINE, "README.md"), /produite par le test-runner, le verifier ou, à défaut, la conversation au moment de décider ; jamais par l'implementer/);
  assert.doesNotMatch(lire(DEPOT, "docs", "commandes", "review.html"), /Deux assistants qui n'ont pas écrit le code vont l'examiner/);
});

test("filet limité : le test-runner est prévenu, la portée tâche se lance (pas une option de etat), tâche sans test : contrôles seuls", () => {
  assert.match(lire(RACINE, "references", "tests-dabord.md"), /phase « vert attendu »[^\n]*limited net/, "délégation vert : le filet limité est transmis");
  assert.doesNotMatch(lire(RACINE, "references", "examen.md"), /`--portee tache`, (?:lue sans|read without)/, "--portee tache appartient à preuve lancer");
  assert.match(lire(RACINE, "references", "filet.md"), /task without a test: `pulse-aidd preuve lancer --portee tache` with no file/);
});

test("preuve : délai de l'outil Bash donné à chaque lancement ; preuve rouge due à l'environnement relancée une fois la cause réparée ; aucun test écrit non bloquant", () => {
  const textes = {
    "verifier.md": lire(RACINE, "agents", "verifier.md"),
    "test-runner.md": lire(RACINE, "agents", "test-runner.md"),
    "filet.md": lire(RACINE, "references", "filet.md"),
    "examen.md": lire(RACINE, "references", "examen.md"),
    "examen-us.md": lire(RACINE, "skills", "spirc", "references", "examen-us.md"),
  };
  for (const [nom, texte] of Object.entries(textes)) assert.match(texte, /Bash tool[^\n]*`timeout` 600000/, `${nom} : délai de l'outil Bash`);
  for (const nom of ["verifier.md", "test-runner.md", "filet.md"]) assert.match(textes[nom], /600 s[^\n]*in the background \(`run_in_background`\) and wait for its end/, `${nom} : délai long en arrière-plan`);
  assert.match(textes["examen.md"], /without a rerun, unless a cause outside the files was repaired \(rerun given by the proof\)/);
  assert.match(textes["verifier.md"], /due to the environment[^.]*once the cause is repaired, is rerun once/);
  assert.match(lire(RACINE, "references", "tests-dabord.md"), /due to the environment\*\*[^\n]*guide step by step, then rerun the test-runner once/);
  assert.match(textes["examen.md"], /aucun test écrit pour l'instant/);
  assert.match(lire(RACINE, "templates", "revue.md"), /— \(aucun test écrit pour l'instant\)/);
  assert.match(textes["examen.md"], /limited net: (with )?this task's test files/, "examen.md : relance du filet limité avec les tests de la tâche");
  assert.match(textes["filet.md"], /`pulse-aidd preuve lancer --portee tache <fichiers de test>`/);
});

test("examen sans verifier (rythme rapide, tout) : le reviewer lance les contrôles qui laissent les fichiers intacts ; rythme rapide : l'audit de sécurité de fin en même temps ; examens parallèles : une seule preuve", () => {
  const reviewer = lire(RACINE, "agents", "reviewer.md");
  assert.match(reviewer, /Without a verifier in the examination \(the message says so: fast pace, or `tout`\), also run the automatic checks of « Commandes du projet » that leave the files intact \(not the tests\) and report their errors/);
  const examen = lire(RACINE, "references", "examen.md");
  assert.match(examen, /without verifier \(fast pace\), the instruction to write the « Test manuel » section and run the checks/);
  const review = skillTexte("review");
  assert.match(review, /With `tout`: only `pulse:reviewer`[^\n]*examination without verifier/, "tout : le message dit l'examen sans verifier");
  assert.match(review, /before parallel examinations[^\n]*`pulse-aidd preuve etat --exiger us <US-XXX>`[^\n]*a single proof/, "une US : une seule preuve avant les examens parallèles");
  const us = lire(RACINE, "skills", "spirc", "references", "examen-us.md");
  assert.match(us, /`pulse:security-auditor`, scope `realisation`: the final security audit/, "rythme rapide : l'audit de fin part avec l'examen de l'US");
  assert.match(us, /two in a series, whose audit comes at the end/, "série : un seul audit, à la fin");
  assert.match(lire(RACINE, "skills", "spirc", "references", "serie.md"), /\*\*Security audit, only once\*\*[^\n]*`pulse-aidd reference audit-fin\.md`/);
  assert.doesNotMatch(lire(RACINE, "templates", "revue.md"), /^## (?:Audit de sécurité|Sécurité)$/m, "le rapport d'une tâche laisse la sécurité à l'audit de fin");
});

test("commit : le filet anti-régression se lit dans la preuve, sans référence absente de son contexte ; filet limité : les tests de l'US au commit de sa dernière tâche hors spirc", () => {
  const commit = skillTexte("commit");
  const ligne = commit.split("\n").find((l) => l.startsWith("- `commit`:")) || "";
  assert.match(ligne, /At full pace: `pulse-aidd preuve etat --exiger us <US-XXX>`/, "commit lit la preuve");
  assert.match(ligne, /❌: stop, state the failures and suggest typing `\/pulse:review <Tn>`/);
  assert.match(ligne, /the rerun it indicates, once \(Bash tool: `timeout` 600000, or in the background if it says so\)/);
  assert.match(ligne, /last task of the US outside `\/pulse:spirc`/, "filet limité : les tests de l'US à la dernière tâche");
  assert.doesNotMatch(commit, /référence « Tests automatiques »|reference "Automated tests"|"Automated tests" reference/, "aucune référence hors du contexte de commit");
  assert.ok(motifsBash(path.join(RACINE, "skills", "commit", "SKILL.md")).some((m) => couvre(m, "pulse-aidd preuve etat --exiger us US-003")), "commit : preuve autorisée");
});

test("commit : clés et règles contrôlées par pulse-aidd verifier --index après git add ; push envoie seulement et propose /pulse:deploy pour un site en ligne", () => {
  const commit = skillTexte("commit");
  const controles = commit.slice(commit.indexOf("### 1."), commit.indexOf("### 2."));
  assert.doesNotMatch(controles, /git diff/, "plus de lecture du diff à la recherche d'une clé");
  assert.match(controles, /are checked at commit time \(step 6\)/);
  assert.match(controles, /only then, run `pulse-aidd modele gitignore\.template`/, "modèle .gitignore à la demande");
  const enregistrer = commit.slice(commit.indexOf("### 6."), commit.indexOf("### 7."));
  assert.match(enregistrer, /`git add <fichiers du sujet>`[^\n]*, then `pulse-aidd verifier --index`[^\n]*"When a check refuses the commit"[^\n]*, then `git commit`/);
  assert.ok(motifsBash(path.join(RACINE, "skills", "commit", "SKILL.md")).includes("pulse-aidd verifier --index"), "commit : verifier --index autorisé");
  const envoyer = commit.slice(commit.indexOf("### 7."), commit.indexOf("### 8."));
  assert.match(envoyer, /Push refused: Git conventions § 4\./);
  assert.doesNotMatch(envoyer, /--force/, "le garde-fou refuse l'envoi forcé : consigne morte");
  assert.match(envoyer, /site already live[^\n]*common rule 17[^\n]*outside a `\/pulse:spirc` or `\/pulse:implement` loop, then suggest `\/pulse:deploy`/);
  assert.match(commit.slice(commit.indexOf("### Next")), /plan is finished and sent to the main branch of a live site: next step `\/pulse:deploy`/);
  assert.match(lire(DEPOT, "docs", "commandes", "commit.html"), /Pour publier et vérifier le site : <a href="deploy\.html"><code>\/pulse:deploy<\/code><\/a>/);
  assert.match(lire(DEPOT, "docs", "memo-commandes.md"), /`\/pulse:commit push` l'envoie sur le dépôt en ligne, après votre accord ; `\/pulse:deploy` publie et vérifie/);
});

test("pr : commits déplacés par pulse-aidd deplacer-commits après accord, secrets de chaque commit envoyé contrôlés, /pulse:deploy après la fusion", () => {
  const pr = skillTexte("pr");
  const verifier = pr.slice(pr.indexOf("#### 1. Check"), pr.indexOf("#### 2."));
  assert.match(verifier, /After explicit approval \(AskUserQuestion\)[^\n]*Claude Code va vous demander l'accord pour déplacer[^\n]*`pulse-aidd deplacer-commits <nom>[^`]*`[^\n]*show its output/);
  assert.doesNotMatch(pr, /git branch -f|git switch -c <nom>`,? (?:puis|then)/, "plus de déplacement par gestes libres");
  assert.match(verifier, /`git fetch origin`, then `git log --oneline origin\/<principale>\.\.HEAD`/, "état du dépôt distant récupéré avant de compter et de déplacer");
  assert.match(verifier, /`pulse-aidd deplacer-commits <nom> --principale <principale>`/, "principale toujours passée : une seule demande d'accord");
  assert.match(verifier, /`etat: etat-incertain`[^\n]*\/pulse:get-help/, "code 3 incertain : la principale est à vérifier");
  const rassembler = pr.slice(pr.indexOf("#### 2."), pr.indexOf("#### 3."));
  assert.doesNotMatch(rassembler, /simplement envoyer les nouveaux commits \(`git push`\)|simply (?:send|push) the new commits \(`git push`\)/, "un envoi passe toujours par le contrôle des secrets");
  assert.match(rassembler, /§ 4, points 1 and 2/);
  const envoyer = pr.slice(pr.indexOf("#### 4."), pr.indexOf("#### 5."));
  assert.match(envoyer, /`pulse-aidd secrets historique --depuis origin\/<base>` \(no value displayed\); a ⛔ stops the push and goes through `\/pulse:secrets fuite`/);
  assert.match(envoyer, /a ❌ \(unreadable history[^\n]*also stops the push/);
  assert.doesNotMatch(envoyer, /(?:étape 1 de|step 1 of) `\/pulse:commit`/, "plus de renvoi à une étape non chargée");
  assert.match(envoyer, /Push refused: Git conventions § 4\./);
  assert.doesNotMatch(pr, /--force/, "le garde-fou refuse l'envoi forcé : consigne morte");
  assert.match(pr, /This command \*\*always leaves the merge to the user\*\* and leaves the project's code and documents as they are\./);
  assert.match(pr, /\*\*Template\*\*, when writing: the repository's own if it exists \(Git conventions § 6\), otherwise `pulse-aidd modele pr\/pull-request\.md`/);
  assert.doesNotMatch(pr, /Fichiers de cette commande|Files of this command/);
  assert.match(pr, /`git switch <principale>` then `git pull`; to publish and check the version online: `\/pulse:deploy`/);
  const motifs = motifsBash(path.join(RACINE, "skills", "pr", "SKILL.md"));
  assert.ok(motifs.some((m) => couvre(m, "pulse-aidd secrets historique --depuis origin/main")), "pr : contrôle de l'historique autorisé");
  assert.ok(!motifs.some((m) => couvre(m, "pulse-aidd deplacer-commits feat/x")), "pr : le déplacement passe par la demande d'accord");
  assert.match(lire(DEPOT, "docs", "commandes", "pr.html"), /<a href="deploy\.html"><code>\/pulse:deploy<\/code><\/a>/);
});

test("cicd : règles communes seules dans son contexte, vitesse par perf/ci-vitesse.md, étapes du modèle copié, commit contrôlé, essai local par la preuve", () => {
  const contexte = contexteCharge("cicd");
  for (const titre of ["Le dépôt distant", "The remote repository", "Exemple de CI à adapter", "CI example to adapt", "Example CI to adapt", "Conventions Git", "Git conventions"]) assert.ok(!contexte.includes(`===== ${titre} =====`), `contexte cicd sans « ${titre} »`);
  const cicd = lire(RACINE, "skills", "cicd", "SKILL.md");
  assert.match(cicd, /`pulse-aidd reference perf\/ci-vitesse\.md`/);
  assert.doesNotMatch(cicd, /etape perf|contexte perf/, "plus l'étape perf entière pour une option");
  assert.match(cicd, /`scripts\/ci-verifications\.exemple\.yml`[^\n]*in its order/);
  assert.match(cicd, /`git add`[^\n]*`pulse-aidd verifier --index`[^\n]*`git commit -m/);
  assert.match(cicd, /`pulse-aidd preuve lancer --portee suite --construire`, then the dependency audit and `node scripts\/verifier\.js`/);
  assert.doesNotMatch(cicd, /--force/, "le garde-fou refuse l'envoi forcé : consigne morte");
  const perf = lire(RACINE, "skills", "perf", "SKILL.md");
  assert.match(perf, /Offer the automatic speed check: `pulse-aidd reference perf\/ci-vitesse\.md`, run when offering it\./);
  assert.doesNotMatch(perf, /Proposer la vérification automatique\. Vérification automatique|(?:Offer|Propose) the automatic (?:speed )?check\. Automatic (?:speed )?check/, "une seule fois");
  assert.doesNotMatch(perf, /node scripts\/perf\.js mesurer/, "la vérification automatique vit dans ci-vitesse.md");
  const vitesse = lire(RACINE, "skills", "perf", "references", "ci-vitesse.md");
  for (const attendu of ["pulse-aidd perf installer", "--source psi", "--source local", "PULSE_PSI_CLE", "informative mode"]) assert.ok(vitesse.includes(attendu), `ci-vitesse.md : ${attendu}`);
  const motifs = motifsBash(path.join(RACINE, "skills", "cicd", "SKILL.md"));
  for (const retire of ["pulse-aidd contexte perf", "pulse-aidd etape perf --sans-communes", "pulse-aidd perf *", "git branch --list *", "git branch -r *", "git branch --merged*"])
    assert.ok(!motifs.includes(retire), `cicd : Bash(${retire}) sans emploi`);
  assert.ok(motifs.some((m) => couvre(m, "pulse-aidd perf installer")), "cicd : la copie du script de mesure (ci-vitesse.md)");
});

test("contexte annoncé : chaque titre dit « this context » ou « end of the file » est affiché par pulse-aidd contexte <commande>", () => {
  const ecarts = [];
  for (const skill of [...SKILLS].sort()) {
    const texte = lire(RACINE, "skills", skill, "SKILL.md");
    const charge = contexteCharge(skill);
    const affiche = (titre) => charge.includes(`===== ${titre} =====`);
    // « Command references » : chaque phrase qui annonce le contenu du contexte nomme ses titres entre " " ou « ».
    const references = texte.split(/^## Command references\s*$/m)[1] || "";
    for (const phrase of references.split(/(?<=[.;])\s+/)) {
      if (!/this context/i.test(phrase) || /If this context is (?:absent|missing)/.test(phrase)) continue;
      const titres = [...phrase.matchAll(/«\s*([^»]+?)\s*»|"([^"]+)"/g)].map((m) => m[1] || m[2]);
      if (!titres.length) ecarts.push(`skills/${skill} : « ${phrase} » annonce le contexte sans nommer ce qu'il contient (ses titres entre " " ou « »)`);
      for (const titre of titres) if (!affiche(titre)) ecarts.push(`skills/${skill} : « ${titre} » annoncé dans ce contexte, absent de pulse-aidd contexte ${skill}`);
    }
    // Dans le corps : "<titre>" (loaded at the end of the file…), "<titre>", loaded at the end of this file, ou "<titre>" reference (end of file).
    for (const m of texte.matchAll(/["«]\s*([^"«»\n]+?)\s*["»](?: references?)?(?:\s*\(|, )(?:loaded )?(?:at the )?end of (?:(?:the|this) )?file/g))
      if (!affiche(m[1])) ecarts.push(`skills/${skill} : « ${m[1]} » dit en fin de fichier, absent de pulse-aidd contexte ${skill}`);
  }
  assert.deepStrictEqual(ecarts, []);
});

test("reports des phases 6 à 8 : marqueurs de pile, notes du pack, US d'une demande libre, R24, envoi après fusion", () => {
  // CLAUDE.md sans marqueurs pulse_pile : tech ajoute d'abord la section du modèle (relecture finale de la phase 6, m1).
  assert.match(lire(RACINE, "skills", "tech", "SKILL.md"), /markers absent: first add the template's « Stack technique » section with its markers \(`pulse-aidd modele CLAUDE\.md`, only at that point\)/);
  // Les notes du pack se lisent avec les autres contrôles, quand l'un d'eux est proposé (m2) : le wiki ne promet pas plus.
  const initHtml = lire(DEPOT, "docs", "commandes", "init.html");
  assert.doesNotMatch(initHtml, /la bonne commande, notes du pack\)/);
  assert.match(initHtml, /lit alors aussi les notes de mise à niveau du pack de pile/);
  // Une US créée par une demande libre suit les règles des user stories (report de la phase 6).
  assert.match(lire(RACINE, "skills", "spirc", "references", "analyser.md"), /create a \*\*new US\*\*[^\n]*`pulse-aidd reference us\/regles-us\.md` and `pulse-aidd modele us\.md`/);
  // init propose /pulse:status après la mise en ligne, suivi du référencement compris (m6 de la phase 8).
  assert.match(lire(RACINE, "skills", "init", "SKILL.md"), /\*\*After go-live\*\* \(`regle` R21 to R24\)/);
  // Commentaire du contexte status : le cycle n'est plus dans le contexte d'init (m7 de la phase 8).
  assert.match(OUTIL, /status\) ;; # le cycle Pulse : dans le contexte de \/pulse:guide ;/);
  // envoi.md : l'envoi forcé renvoie à git.md § 4 une seule fois ; après la fusion, /pulse:deploy (m5, m6 de la phase 7).
  const envoi = lire(RACINE, "references", "envoi.md");
  assert.doesNotMatch(envoi, /jamais `--force`|jamais d'envoi forcé|never `--force`|never (?:a |use )?(?:force[ -]push|forced (?:push|send))/i);
  // annuler, implement et refine lisent envoi.md sans git.md dans leur contexte : la ligne dit comment le lire (phase 9, B-m1).
  assert.match(envoi, /Send refused \(the remote repository has newer changes\): Git conventions § 4 \(absent from the conversation: `pulse-aidd reference git\.md`\)\./);
  for (const skill of ["annuler", "implement", "refine"]) assert.ok(motifsBash(path.join(RACINE, "skills", skill, "SKILL.md")).some((m) => couvre(m, "pulse-aidd reference git.md")), `${skill} : reference git.md autorisé`);
  assert.match(envoi.split("## 3. End of the plan")[1], /3\. After the merge:[^\n]*to publish and check the live version: `\/pulse:deploy`\./);
});

// pulse 0.60 : l'expérience de l'interface, famille de qualité chargée à l'implémentation, relue une fois en fin de réalisation.
test("expérience de l'interface : famille chargée pour une tâche d'interface, relue une seule fois en fin de réalisation par ux-reviewer", () => {
  const exp = lire(RACINE, "references", "qualite", "experience.md");
  for (const attendu of ["## 1. The states of each view", "| Partial |", "## 2. Error messages", "300 ms", "**Optimistic update**", "## 4. Undo rather than confirm", "first field in error", "**Escape**", "`Intl`", "`docs/voix.md`", "« vous » form", "`/pulse:ui`"])
    assert.ok(exp.includes(attendu), attendu);
  assert.match(lire(RACINE, "agents", "implementer.md"), /`pulse-aidd qualite experience --checklists` if the task touches the interface/);
  const agent = lire(RACINE, "agents", "ux-reviewer.md");
  assert.match(agent, /^tools: Read, Grep, Glob, Bash$/m);
  assert.match(agent, /^model: opus$/m);
  for (const attendu of ["`pulse-aidd qualite experience`", "✅ Rien à signaler", "when it fails", "when it is empty", "when it is slow", "`pulse-aidd pile reference fiche.md`"])
    assert.ok(agent.includes(attendu), `ux-reviewer : ${attendu}`);
  const fin = lire(RACINE, "references", "audit-fin.md");
  for (const attendu of ["## 2 bis. Run the experience review", "**`pulse:ux-reviewer`**", "`pulse-aidd agent ux-reviewer`", "experience-<AAAA-MM-JJ>.md", "« relecture de l'expérience de fin", "`fix(experience): …`", "À vérifier à la main"])
    assert.ok(fin.includes(attendu), `audit-fin.md : ${attendu}`);
  assert.match(lire(RACINE, "references", "audit-fin.md"), /\*\*Fast pace\*\* \(Implementation rules\): only the security audit runs/);
  assert.doesNotMatch(lire(RACINE, "skills", "spirc", "references", "examen-us.md"), /ux-reviewer|simplicity-reviewer/);
  assert.match(lire(RACINE, "skills", "spirc", "references", "serie.md"), /the experience review of each US/);
  assert.match(lire(RACINE, "skills", "spirc", "SKILL.md"), /`pulse:ux-reviewer`/);
  // Une seule fois par US : ni l'examen d'une tâche, ni le reviewer ne relisent l'expérience.
  assert.doesNotMatch(lire(RACINE, "references", "examen.md"), /ux-reviewer/);
  assert.doesNotMatch(lire(RACINE, "agents", "reviewer.md"), /qualite experience/);
  // Le pack donne l'outil de chaque règle.
  const fiche = fs.readFileSync(path.join(RACINE, "..", "pulse-vibe-next", "references", "fiche.md"), "utf8");
  for (const attendu of ["revalidateLogic", "onSubmitInvalid", "useOptimistic", "`experience` § 1"]) assert.ok(fiche.includes(attendu), `fiche du pack : ${attendu}`);
});

// pulse 0.61 : la simplicité, relue une fois en fin de réalisation ; §5 bis assoupli ; « rien à signaler » pour le reviewer aussi.
// Mesuré : 18 commandes refusées par essai, surtout chez les agents, qui ne chargent pas les règles communes.
test("agents de réalisation et de relecture : une commande pulse-aidd par appel, dite dans l'agent", () => {
  for (const nom of ["implementer", "reviewer", "test-writer", "test-runner", "verifier", "fixer", "security-auditor", "ux-reviewer", "simplicity-reviewer"])
    assert.match(lire(RACINE, "agents", `${nom}.md`), /^- \*\*Bash: each `pulse-aidd` command alone in its call\*\*, whole output/m, nom);
  assert.match(lire(RACINE, "agents", "verifier.md"), /With `run_in_background` if the Bash tool offers it; otherwise start and query in one call/);
});

// 14 essais sur 14 : le test-writer fixait une fonction libre, le reviewer la refusait (Haute), et la tâche repassait par un cycle complet.
test("tests d'abord : l'interface attendue met la logique dans une classe, comme le reviewer l'exige", () => {
  assert.match(lire(RACINE, "agents", "test-writer.md"), /\*\*method of a class\*\*[^\n]*never as a free function/);
  // Second motif mesuré : le composant d'affichage calculait le total, refusé par composants § 1.
  assert.match(lire(RACINE, "agents", "test-writer.md"), /display component receives \*\*ready values\*\* as props/);
  assert.match(lire(RACINE, "references", "qualite", "composants.md"), /Business logic \| None: sorting, filtering and rules done upstream/);
  assert.match(lire(RACINE, "agents", "reviewer.md"), /Severity \*\*Haute\*\* for: logic \([^)]*\) written outside a class/);
  assert.match(lire(RACINE, "references", "tests-dabord.md"), /\*\*expected interface\*\* reported by the test-writer \(classes and methods/);
});

test("spirc : une US dont toutes les tâches sont cochées reprend à sa fin tant que l'audit ou le test manque", () => {
  const spirc = lire(RACINE, "skills", "spirc", "SKILL.md");
  assert.match(spirc, /None left: the US is coded, not finished, as long as the plan's journal has no « audit de sécurité de fin » line/);
  assert.match(lire(RACINE, "references", "audit-fin.md"), /« audit de sécurité de fin : /, "la ligne de journal que spirc cherche");
});

// clean-code (16 800 caractères) se charge au moment d'écrire du code, par qui l'écrit ; les relecteurs portent leur propre grille.
test("clean-code : chargé seulement par ce qui écrit du code", () => {
  const ECRIVENT = new Set([
    "agents/implementer.md",
    "references/qualite/README.md",
    "skills/perf/references/corriger.md",
    "skills/rediger/SKILL.md",
    "skills/seo/SKILL.md",
    "skills/ui/SKILL.md",
    "skills/ui/references/identite.md",
  ]);
  const CHARGE = /pulse-aidd qualite (?:[a-z-]+ )*clean-code/;
  const trouves = ["agents", "references", "skills", "templates"].flatMap((d) =>
    fs.readdirSync(path.join(RACINE, d), { recursive: true })
      .map((f) => `${d}/${String(f).replace(/\\/g, "/")}`)
      .filter((f) => f.endsWith(".md") && CHARGE.test(lire(RACINE, f))));
  assert.deepStrictEqual(trouves.filter((f) => !ECRIVENT.has(f)), []);
  for (const f of ECRIVENT) assert.ok(trouves.includes(f), `${f} écrit du code sans charger clean-code`);
  // Chaque critère de relecture retiré de clean-code § 16 reste dans un relecteur.
  const relecteur = lire(RACINE, "agents", "reviewer.md");
  for (const critere of ["no more, no less", "in a single place", "debug trace", "outside display, routes and queries", "touches a single module", "one reason to change per class", "no concrete dependency created in a use case", "out of screens and logs (S11)"])
    assert.ok(relecteur.includes(critere), `reviewer : ${critere}`);
});

test("simplicité : clean-code §5 bis assoupli, simplicity-reviewer une seule fois en fin de réalisation, reviewer sans fausse alerte", () => {
  const cc = lire(RACINE, "references", "qualite", "clean-code.md");
  assert.match(cc, /\| Problem \| Pattern \| Justified when \| Otherwise \|/);
  assert.match(cc, /third real repetition/);
  assert.match(cc, /when a business rule, a second implementation or a test requires it/);
  assert.doesNotMatch(cc, /reçoit chaque accès extérieur \(stockage, envoi, horloge, service externe\) sous forme d'interface \(port\)\. Au-delà|receives (?:each|every|its) outside access(?:es)? \(storage, sending, clock, external service\)[^.]* as an interface \(port\)\. Beyond/);
  const agent = lire(RACINE, "agents", "simplicity-reviewer.md");
  assert.match(agent, /^tools: Read, Grep, Glob, Bash$/m);
  for (const attendu of ["| Pattern | Justified when | Otherwise |", "✅ Rien à signaler", "**simpler version**", "a single implementation", "swallowed error", "`pulse-aidd pile reference architecture.md`"])
    assert.ok(agent.includes(attendu), `simplicity-reviewer : ${attendu}`);
  const fin = lire(RACINE, "references", "audit-fin.md");
  for (const attendu of ["## 2 ter. Run the simplicity review", "**`pulse:simplicity-reviewer`**", "`pulse-aidd agent simplicity-reviewer`", "simplicite-<AAAA-MM-JJ>.md", "`refactor(simplicite): …`"])
    assert.ok(fin.includes(attendu), `audit-fin.md : ${attendu}`);
  assert.match(lire(RACINE, "skills", "spirc", "SKILL.md"), /`pulse:simplicity-reviewer`/);
  const reviewer = lire(RACINE, "agents", "reviewer.md");
  assert.match(reviewer, /a review without findings is a valid result/);
  assert.doesNotMatch(reviewer, /une fausse alerte coûte moins cher|a false alarm costs less/);
  assert.match(reviewer, /`pulse:simplicity-reviewer`: set them aside here/);
  // React : dans le pack seulement, chargé par la réalisation et la relecture.
  const pack = (...p) => fs.readFileSync(path.join(RACINE, "..", "pulse-vibe-next", ...p), "utf8");
  const react = pack("references", "react.md");
  for (const attendu of ["## 1. Server by default, client as low as possible", "`key={id}`", "## 3. Effects", "React Compiler", "`cva`", "## 7. Checklist"]) assert.ok(react.includes(attendu), `react.md : ${attendu}`);
  assert.match(pack("references", "contexte", "implement.md"), /`pulse-aidd pile reference react\.md`/);
  assert.match(pack("references", "contexte", "review.md"), /`pulse-aidd pile reference react\.md`/);
  assert.ok(!fs.existsSync(path.join(RACINE, "references", "qualite", "react.md")), "le cœur reste agnostique");
});

// pulse 0.62 : les cas limites au plan, prouvés à la réalisation ; la vitesse du code mesurée avant et après.
test("cas limites : section du plan contrôlée, transmise à la réalisation et relue ; perf-auditor : mesure d'abord, seuil, une optimisation", () => {
  const ref = lire(RACINE, "references", "tests", "cas-limites.md");
  for (const famille of ["**Inputs**", "**Time**", "**Concurrency**", "**Network and services**", "**Rights**", "**Journey**"]) assert.ok(ref.includes(famille), famille);
  assert.match(ref, /observable behavior/);
  assert.match(lire(RACINE, "templates", "plan.md"), /### Cas limites et états à couvrir\n[\s\S]*\| Cas \| Ce que vit la personne \| Tâche \| Preuve \|/);
  assert.match(lire(RACINE, "skills", "plan", "SKILL.md"), /`pulse-aidd reference tests\/cas-limites\.md`/);
  assert.match(lire(RACINE, "scripts", "verifier-plan.js"), /function casLimites/);
  assert.match(lire(RACINE, "references", "deleguer.md"), /the task's edge cases/);
  for (const agent of ["implementer", "test-writer", "reviewer", "ux-reviewer"]) assert.match(lire(RACINE, "agents", `${agent}.md`), /[Ee]dge cases?|« Cas limites et états à couvrir »/, agent);
  const code = lire(RACINE, "skills", "perf", "references", "code.md");
  for (const attendu of ["**no optimization without a baseline measurement**", "**median**", "**20% of the metric, or 50 ms on a user action**", "**One optimization at a time**", "docs/performance/code-<AAAA-MM-JJ>.md"]) assert.ok(code.includes(attendu), attendu);
  const agent = lire(RACINE, "agents", "perf-auditor.md");
  assert.match(agent, /^tools: (?!.*\b(?:Write|Edit)\b).*$/m);
  for (const attendu of ["`pulse-aidd reference perf/code.md`", "`mktemp -d`", "never on the production database", "**a single** optimization", "`pulse-aidd pile contexte perf-code`", "↩️ Retirer"]) assert.ok(agent.includes(attendu), `perf-auditor : ${attendu}`);
  const perf = lire(RACINE, "skills", "perf", "SKILL.md");
  assert.match(perf, /^argument-hint: "\[mesurer \| corriger \| suivre \| code <cible>\]/m);
  assert.match(perf, /### code\n/);
  assert.match(perf, /At the start[^\n]*`pulse-aidd reference perf\/mode-code\.md perf\/code\.md`/);
  const modeCode = lire(RACINE, "skills", "perf", "references", "mode-code.md");
  assert.match(modeCode, /`pulse:perf-auditor` subagent, mode `mesurer`/);
  assert.match(modeCode, /`pulse:perf-auditor`, mode `controler`/);
  const outil = fs.readFileSync(path.join(RACINE, "..", "pulse-vibe-next", "bin", "pulse-pile-next"), "utf8");
  assert.match(outil, /perf-code\)\n\s+afficher "To measure code speed" "\$REF\/contexte\/perf-code\.md"/);
});

test("tests : ceux de l'US en cours pendant la réalisation ; toute la suite quand toutes les US sont finalisées et avant une mise en ligne", () => {
  const auto = lire(RACINE, "references", "filet.md");
  assert.match(auto, /\*\*The whole suite, at two moments only\*\*[^\n]*all US are finalized[^\n]*before a go-live \(`\/pulse:deploy`\)/);
  assert.match(skillTexte("deploy"), /`pulse-aidd preuve etat --exiger suite --exiger construction`/, "la mise en ligne exige toute la suite");
  const realisation = [["skills", "commit", "SKILL.md"], ["skills", "review", "SKILL.md"], ["skills", "spirc", "SKILL.md"], ["skills", "implement", "SKILL.md"], ["skills", "spirc", "references", "examen-us.md"], ["skills", "spirc", "references", "boucle.md"], ["references", "examen.md"], ["references", "tests-automatiques.md"], ["references", "filet.md"], ["agents", "verifier.md"], ["agents", "implementer.md"]];
  for (const f of realisation) assert.doesNotMatch(lire(RACINE, ...f), /--(?:portee|exiger) suite/, f.join("/"));
});
