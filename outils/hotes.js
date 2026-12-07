#!/usr/bin/env node
// Versions des outils d'IA couvertes par les entrées de hooks rejouées (cli/tests/fixtures/hotes/<outil>-<version>/),
// comparées à la dernière version publiée de chaque outil (CI : chaque semaine, .github/workflows/hotes.yml).
//
//   node outils/hotes.js [--issue]
//
// Une version publiée plus récente que la dernière couverte est un écart : ses entrées sont à enregistrer de nouveau
// (PULSEIA_ENREGISTRER, voir lib/gardes.js du paquet). --issue ouvre une issue GitHub par écart (gh, GH_TOKEN), sauf
// si une issue ouverte porte déjà ce titre. Une version illisible est signalée, sans écart.
// Code 0, que des écarts soient trouvés ou non : l'issue sert d'alerte ; code 1 si gh échoue.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const HOTES = path.join(__dirname, "..", "cli", "tests", "fixtures", "hotes");
const WINDOWS = process.platform === "win32";

/** Dernière version publiée de chaque outil : paquet npm, ou script d'installation de Cursor (version datée). */
const SOURCES = {
  codex: { npm: "@openai/codex" },
  copilot: { npm: "@github/copilot" },
  opencode: { npm: "opencode-ai" },
  cursor: { script: "https://cursor.com/install", motif: /lab\/(\d{4}\.\d{2}\.\d{2})-/ },
};

async function versionPubliee(outil) {
  const s = SOURCES[outil];
  if (s.npm) {
    const r = spawnSync(WINDOWS ? `npm view ${s.npm} version` : "npm", WINDOWS ? [] : ["view", s.npm, "version"], { shell: WINDOWS, encoding: "utf8", timeout: 60000 });
    const v = (r.stdout || "").trim();
    return r.status === 0 && /^\d+\.\d+\.\d+/.test(v) ? v : null;
  }
  try {
    const texte = await (await fetch(s.script, { signal: AbortSignal.timeout(30000) })).text();
    const m = s.motif.exec(texte);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

/** Comparaison de versions faites de nombres séparés par des points (0.174.0, 2026.12.04). */
function comparer(a, b) {
  const pa = a.split(/[.-]/).map(Number);
  const pb = b.split(/[.-]/).map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/** Dernière version couverte de chaque outil, lue dans le nom des dossiers <outil>-<version>. */
function versionsCouvertes() {
  const couvertes = {};
  for (const d of fs.readdirSync(HOTES)) {
    const i = d.indexOf("-");
    if (i < 0 || !fs.statSync(path.join(HOTES, d)).isDirectory()) continue;
    const [outil, version] = [d.slice(0, i), d.slice(i + 1)];
    if (!couvertes[outil] || comparer(version, couvertes[outil]) > 0) couvertes[outil] = version;
  }
  return couvertes;
}

function gh(args) {
  return spawnSync("gh", args, { encoding: "utf8", timeout: 60000 });
}

async function principal() {
  const issue = process.argv.includes("--issue");
  const couvertes = versionsCouvertes();
  let echec = false;
  for (const outil of Object.keys(SOURCES)) {
    const publiee = await versionPubliee(outil);
    const couverte = couvertes[outil];
    if (!publiee) {
      console.log(`? ${outil} : dernière version illisible (couverte : ${couverte || "aucune"})`);
      continue;
    }
    if (couverte && comparer(publiee, couverte) <= 0) {
      console.log(`✓ ${outil} ${publiee} : couvert`);
      continue;
    }
    const titre = `Hooks : entrées de ${outil} ${publiee} à enregistrer`;
    console.log(`✗ ${outil} ${publiee} : dernière version couverte ${couverte || "aucune"}`);
    if (!issue) continue;
    const ouvertes = gh(["issue", "list", "--state", "open", "--search", `"${titre}" in:title`, "--json", "title"]);
    if (ouvertes.status === 0 && JSON.parse(ouvertes.stdout || "[]").some((i) => i.title === titre)) {
      console.log("  issue déjà ouverte");
      continue;
    }
    const corps = [
      `${outil} ${publiee} est publié ; les entrées de hooks rejouées s'arrêtent à ${couverte || "aucune version"}.`,
      "",
      "1. Installer cette version, puis lancer une session dans un projet Pulse avec `PULSEIA_ENREGISTRER=<dossier>` dans l'environnement de l'outil.",
      "2. Dans la session : une commande refusée (`git push --force`), un fichier écrit, une fin de tour, et une ouverture de session avec `aidd_docs/tasks/in-progress.md` rempli.",
      `3. Copier les entrées dans \`cli/tests/fixtures/hotes/${outil}-${publiee}/\` (avant.json, fin.json, debut.json), écrire leur décision attendue, et lancer \`node --test cli/tests/hotes.test.js\`.`,
      "4. Un écart avec la version précédente : adapter `cli/lib/cibles/` et noter le changement de format.",
    ].join("\n");
    const r = gh(["issue", "create", "--title", titre, "--body", corps]);
    if (r.status !== 0) {
      echec = true;
      console.log(`  issue non ouverte : ${(r.stderr || "").trim()}`);
    } else console.log(`  issue ouverte : ${r.stdout.trim()}`);
  }
  process.exitCode = echec ? 1 : 0;
}

principal();
