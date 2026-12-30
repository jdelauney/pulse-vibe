#!/usr/bin/env node
// Pulse – l'état du dépôt avant un commit, en un seul appel (`pulse-aidd avant-commit [--sans-textes]`), pour /pulse:commit : branche,
// dépôt distant, derniers commits, fichiers changés et préparés, .gitignore, README, et chaque tâche « [~] » des plans
// avec sa relecture (`reprendre`). Ensuite les textes que la suite emploie, seulement quand elle les emploie :
// docs/technical.md, le modèle de .gitignore s'il est à compléter ; pour la dernière tâche d'une US, readme-projet.md et
// docs/brief.md. Lecture seule. Les contrôles restent à part, lancés par l'étape qui les
// exige : `menage`, `verifier-plan --apres`, `preuve`, `verifier --index`. Un texte trop long est nommé « à lire avec Read », jamais coupé. `--sans-textes` : l'état seul, dans une boucle qui les a déjà lus.
// Les fichiers spéciaux que pose le bac à sable de Claude Code (.bashrc, .mcp.json…) ne sont pas listés.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { LIMITE: LIMITE_AFFICHAGE } = require("./parties.js");
const { lireTachesDetaillees, horsFichier } = require("./verifier-plan.js");
const { revueDeTache, formaterRevue } = require("./etat.js");

const LIGNES_MAX = 80;
const LIMITE = LIMITE_AFFICHAGE - 500;
const PLUGIN = path.join(__dirname, "..");

const couper = (lignes, max = LIGNES_MAX) => (lignes.length > max ? [...lignes.slice(0, max), `… et ${lignes.length - max} de plus (git status --short)`] : lignes);

/** Les plans qui ont une tâche en cours : { chemin, us, envoi, enCours: [id], reste: nombre de tâches pas encore terminées }. */
function plansEnCours(racine) {
  const base = path.join(racine, "aidd_docs", "tasks");
  if (!fs.existsSync(base)) return [];
  const plans = [];
  for (const epic of fs.readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    for (const f of fs.readdirSync(path.join(base, epic)).sort()) {
      const m = /^PLAN-SPEC-(US-\d+)-.+\.md$/i.exec(f);
      if (!m) continue;
      const texte = fs.readFileSync(path.join(base, epic, f), "utf8");
      const taches = lireTachesDetaillees(texte);
      const enCours = taches.filter((t) => t.statut === "en-cours").map((t) => t.id);
      if (!enCours.length) continue;
      plans.push({ chemin: `aidd_docs/tasks/${epic}/${f}`, us: m[1].toUpperCase(), envoi: ((/^- \*\*Envoi\*\*\s*:\s*(.+)$/m.exec(texte) || [])[1] || "absent").trim(), enCours, reste: taches.filter((t) => t.statut !== "terminee").length });
    }
  }
  return plans;
}

function avantCommit(racine, { textes: avecTextes = true } = {}) {
  const git = (...args) => spawnSync("git", ["-c", "core.quotepath=off", ...args], { cwd: racine, encoding: "utf8", windowsHide: true });
  const lignesDe = (...args) => (git(...args).stdout || "").split(/\r?\n/).filter(Boolean);
  if (git("rev-parse", "--is-inside-work-tree").status !== 0) return "depot: absent";
  // Un chemin renommé (« ancien -> nouveau ») ou entre guillemets reste listé : seul un fichier spécial s'écarte.
  const etat = lignesDe("status", "--short", "--untracked-files=all").filter((l) => !horsFichier(path.join(racine, l.slice(3))));
  const ici = lignesDe("rev-parse", "--git-dir", "--git-common-dir").map((d) => path.resolve(racine, d));
  const suivisEnv = lignesDe("ls-files").filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/\.example$/.test(f));
  const lignes = [
    "depot: présent",
    `branche: ${lignesDe("branch", "--show-current")[0] || "aucune (HEAD détachée)"}`,
    `worktree: ${ici[0] !== ici[1] ? "oui" : "non"}`,
    `depot-distant: ${lignesDe("remote", "-v").filter((l) => /\(push\)$/.test(l)).map((l) => l.replace(/\/\/[^/@\s]+@/, "//").replace(/\s+\(push\)$/, "").replace("\t", " ")).join(", ") || "aucun"}`,
    `gitignore: ${fs.existsSync(path.join(racine, ".gitignore")) ? "présent" : "absent"} · .env ${git("check-ignore", "-q", "--no-index", ".env").status === 0 ? "exclu" : "non exclu"}`,
    `env-suivis: ${suivisEnv.join(", ") || "aucun"}`,
    `readme: ${fs.existsSync(path.join(racine, "README.md")) ? "présent" : "absent"}`,
    `lexique: ${fs.existsSync(path.join(racine, "docs", "lexique.md")) ? "présent" : "absent"}`,
    "derniers-commits:", ...lignesDe("log", "--oneline", "-3"),
    `modifications: ${etat.length || "aucune"}`, ...couper(etat),
  ];
  const stat = lignesDe("diff", "--stat");
  const prepares = lignesDe("diff", "--cached", "--stat");
  if (stat.length) lignes.push("diff:", ...couper(stat));
  if (prepares.length) lignes.push("deja-prepare:", ...couper(prepares));
  const plans = plansEnCours(racine);
  if (!plans.length) lignes.push("taches-en-cours: aucune");
  for (const p of plans) {
    for (const id of p.enCours) {
      lignes.push("", `us: ${p.us}`, `envoi: ${p.envoi}`, `derniere-tache: ${p.reste === 1 ? "oui" : "non"}`, formaterRevue(revueDeTache(racine, id)));
    }
  }
  const textes = [["docs/technical.md", path.join(racine, "docs", "technical.md")]];
  if (/· \.env non exclu|gitignore: absent/.test(lignes.join("\n"))) textes.push(["modèle gitignore.template", path.join(PLUGIN, "templates", "gitignore.template")]);
  if (plans.some((p) => p.reste === 1)) textes.push(["référence readme-projet.md", path.join(PLUGIN, "references", "readme-projet.md")], ["docs/brief.md", path.join(racine, "docs", "brief.md")]);
  let sortie = lignes.join("\n");
  if (!avecTextes) return sortie;
  for (const [nom, fichier] of textes) {
    if (!fs.existsSync(fichier)) sortie += `\n\n${nom} : absent`;
    else {
      const bloc = `\n\n===== ${nom} =====\n${fs.readFileSync(fichier, "utf8").replace(/\r\n/g, "\n").trim()}`;
      sortie += sortie.length + bloc.length > LIMITE ? `\n\nà lire avec Read (trop long pour cet appel) : ${nom}` : bloc;
    }
  }
  return sortie;
}

if (require.main === module) {
  try {
    console.log(avantCommit(process.cwd(), { textes: !process.argv.includes("--sans-textes") }));
  } catch (e) {
    console.log(`depot: illisible\nraison: ${e.message}`);
  }
}

module.exports = { avantCommit, plansEnCours };
