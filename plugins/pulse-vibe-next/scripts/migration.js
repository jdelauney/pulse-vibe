#!/usr/bin/env node
// Pulse Next.js – annule les migrations de drizzle/ générées depuis le dernier commit (`pulse-aidd pile migration annuler`).
//
// Une correction de table pendant une tâche laisse une migration de trop, ou un registre qui nomme un fichier disparu. La
// défaire à la main passe par `git checkout --` et `rm`, pour lesquels le garde-fou du cœur demande l'accord de la personne :
// en mode autonome, personne ne répond et la tâche s'arrête. Cette commande ne touche que ce qui se régénère :
//  - les migrations (drizzle/*.sql) et leurs instantanés (drizzle/meta/*_snapshot.json) absents du dernier commit ;
//  - le registre drizzle/meta/_journal.json, remis à sa version du dernier commit.
// Les fichiers déjà enregistrés restent tels quels. Une copie de tout ce qui change est gardée dans le dossier Git
// (pulse-migrations-annulees/<date>/). Rien n'est annulé en l'absence de commit.
//
//   pulse-pile-next migration annuler     affiche « annulees: <n> », les fichiers, la copie, puis la suite
//
// Module : annuler(racine) → { code, texte }.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const REGISTRE = "drizzle/meta/_journal.json";
const GENERE = /^drizzle\/([^/]+\.sql|meta\/[^/]+_snapshot\.json)$/i;

const git = (racine, ...args) => spawnSync("git", args, { cwd: racine, encoding: "buffer", windowsHide: true, maxBuffer: 1 << 28 });
const lignes = (r) => r.stdout.toString("utf8").split("\0").filter(Boolean);

function annuler(racine) {
  if (git(racine, "rev-parse", "-q", "--verify", "HEAD").status !== 0) return { code: 1, texte: "annulees: 0\nraison: aucun commit dans ce dossier, rien ne dit quelles migrations sont nouvelles" };
  const surDisque = [["drizzle"], ["drizzle", "meta"]].flatMap((d) => {
    const dossier = path.join(racine, ...d);
    return fs.existsSync(dossier) ? fs.readdirSync(dossier).map((f) => [...d, f].join("/")) : [];
  });
  const arbre = git(racine, "ls-tree", "-r", "-z", "--name-only", "HEAD", "--", "drizzle");
  if (arbre.status !== 0) return { code: 1, texte: "annulees: 0\nraison: Git n'a pas pu lire le dernier commit" };
  const enregistres = new Set(lignes(arbre));
  const nouveaux = surDisque.filter((f) => GENERE.test(f) && !enregistres.has(f));

  const chemin = (f) => path.join(racine, ...f.split("/"));
  const actuel = fs.existsSync(chemin(REGISTRE)) ? fs.readFileSync(chemin(REGISTRE)) : null;
  let ancien = null;
  if (enregistres.has(REGISTRE)) {
    const r = git(racine, "cat-file", "--filters", `HEAD:./${REGISTRE}`); // mêmes fins de ligne qu'un git checkout
    if (r.status !== 0) return { code: 1, texte: "annulees: 0\nraison: Git n'a pas pu relire le registre du dernier commit" };
    ancien = r.stdout;
  }
  const texteLF = (b) => b.toString("utf8").replace(/\r\n/g, "\n"); // Drizzle écrit en LF, Git peut rendre du CRLF
  const registreChange = ancien ? !actuel || texteLF(actuel) !== texteLF(ancien) : Boolean(actuel);
  if (!nouveaux.length && !registreChange) return { code: 0, texte: "annulees: 0\nraison: aucune migration générée depuis le dernier commit" };

  const dossierGit = path.resolve(racine, git(racine, "rev-parse", "--git-dir").stdout.toString("utf8").trim());
  const copie = path.join(dossierGit, "pulse-migrations-annulees", new Date().toISOString().replace(/[:.]/g, "-"));
  const changes = [...nouveaux, ...(registreChange && actuel ? [REGISTRE] : [])];
  for (const f of changes) {
    const cible = path.join(copie, ...f.split("/"));
    fs.mkdirSync(path.dirname(cible), { recursive: true });
    fs.copyFileSync(chemin(f), cible);
  }
  for (const f of nouveaux) fs.rmSync(chemin(f));
  if (registreChange) {
    if (ancien) {
      fs.mkdirSync(path.dirname(chemin(REGISTRE)), { recursive: true });
      fs.writeFileSync(chemin(REGISTRE), ancien);
    } else fs.rmSync(chemin(REGISTRE));
  }
  // Déjà préparés pour un commit : l'index revient lui aussi au dernier commit, pour ces seuls fichiers.
  const prepares = new Set(lignes(git(racine, "diff", "--cached", "--relative", "--name-only", "-z", "--", "drizzle")));
  const aRetirer = [...nouveaux, REGISTRE].filter((f) => prepares.has(f));
  if (aRetirer.length) git(racine, "reset", "-q", "HEAD", "--", ...aRetirer);

  return {
    code: 0,
    texte: [
      `annulees: ${nouveaux.filter((f) => f.endsWith(".sql")).length}`,
      ...nouveaux.map((f) => `retire: ${f}`),
      ...(registreChange ? [`registre: ${ancien ? "remis à sa version du dernier commit" : "retiré (absent du dernier commit)"}`] : []),
      `copie: ${path.relative(racine, copie).split(path.sep).join("/")}`,
      "suite: npm run db:generate – une seule migration décrit alors l'état des tables",
      "si l'une d'elles a déjà été appliquée à une base (npm run db:migrate), le dire à la personne : cette base garde ses changements",
    ].join("\n"),
  };
}

if (require.main === module) {
  const [action] = process.argv.slice(2);
  if (action !== "annuler") {
    console.log("Usage : pulse-aidd pile migration annuler");
    process.exitCode = 1;
  } else {
    const { code, texte } = annuler(process.cwd());
    console.log(texte);
    process.exitCode = code;
  }
}

module.exports = { annuler };
