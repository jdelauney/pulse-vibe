#!/usr/bin/env node
// Pulse – la carte d'une tâche (`pulse-aidd carte <US-XXX> <Tn>`) : ce qu'un agent doit savoir du code avant de la
// réaliser, de la relire ou de la vérifier, en quelques lignes, au lieu de le redécouvrir par des recherches.
// Lancée par la commande qui délègue (/pulse:spirc, /pulse:implement : « Déléguer à l'implementer ») ; sa sortie
// rejoint le message de délégation de l'implementer, du reviewer et du verifier. Lecture seule.
//
// Tirée du plan (ligne « Fichiers » de la tâche ; un motif « dossier/* » y désigne les fichiers de code du dossier), du
// calcul de `pulse-aidd impact` (imports à l'envers, tables, tests, US voisines), des tests suivis par Git qui citent un
// fichier de la tâche par son nom (import dynamique, tests hors des conventions du pack) et des décisions de la mémoire
// à la demande (aidd_docs/memory/internal/) qui citent ces fichiers ou leur dossier.
// Affiche des lignes « clé: valeur » :
//   tache, objectif          la tâche du plan
//   a-modifier               chaque fichier, puis ceux qui l'importent (à garder compatibles)
//   a-creer                  chaque fichier, et un voisin existant du même dossier dont suivre le style
//   meme-table               le code relié par une table que la tâche écrit
//   tests-existants          les tests qui couvrent déjà ce code : à relancer, à compléter plutôt qu'à doubler
//   us-voisines              les autres fonctionnalités qui passent par ce code
//   decisions                les décisions de la mémoire qui citent ces fichiers ou leur dossier
//   bilan, raison            comme impact : « partiel » ou « inconnu » demandent une recherche par Grep en plus
// Sort toujours avec le code 0 : un échec annulerait la délégation qui l'appelle.
// Module : carte(racine, us, tache, { pack }) → { tache, objectif, aModifier, aCreer, memeTable, tests, us, decisions, bilan, raison } ; formater(c).
"use strict";

const fs = require("fs");
const path = require("path");
const { Impact } = require("./impact");
const { spawnSync } = require("child_process");
const { FICHIER_DE_TEST } = require("./preuve");
const { normaliserUs } = require("./constats");
const { trouverUs, lireTachesDetaillees, fichiersDeTache } = require("./verifier-plan");

const IMPORTEURS_MAX = 4;
const LISTE_MAX = 8;
const DECISIONS_MAX = 5;
const US_MAX = 5;
const CODE = /\.(tsx?|jsx?|mjs|mts|cjs|vue|svelte|astro|php|py|rb)$/i;

const versSlash = (f) => f.replace(/\\/g, "/");

/** Les fichiers d'un dossier du projet, récursivement, en chemins relatifs. */
function lister(racine, dossier) {
  const abs = path.join(racine, dossier);
  if (!fs.existsSync(abs)) return [];
  return fs.readdirSync(abs, { withFileTypes: true }).flatMap((e) => {
    const rel = path.posix.join(dossier, e.name);
    return e.isDirectory() ? lister(racine, rel) : [rel];
  });
}

/** Un fichier existant du même genre dont suivre le style, cherché en remontant de trois dossiers au plus : même nom
 *  (« page.tsx »), puis même suffixe (« .action.ts »), puis même nom dans un dossier voisin, puis même extension ; sinon "". */
function voisin(racine, fichier, exclus) {
  const nom = path.posix.basename(fichier);
  const ext = path.posix.extname(fichier);
  const fin = (/\.[a-z-]+\.[a-z]+$/i.exec(nom) || [])[0];
  const garder = (f) => !exclus.has(f) && !FICHIER_DE_TEST.test(f) === !FICHIER_DE_TEST.test(fichier);
  for (let dossier = path.posix.dirname(fichier), n = 0; n < 3 && dossier !== "."; dossier = path.posix.dirname(dossier), n++) {
    const abs = path.join(racine, dossier);
    if (!fs.existsSync(abs)) continue;
    const entrees = fs.readdirSync(abs, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    const fichiers = entrees.filter((e) => e.isFile()).map((e) => path.posix.join(dossier, e.name)).filter(garder);
    const cousins = entrees.filter((e) => e.isDirectory()).map((e) => path.posix.join(dossier, e.name, nom)).filter((f) => garder(f) && fs.existsSync(path.join(racine, f)));
    const choix = fichiers.find((f) => path.posix.basename(f) === nom) || (fin && fichiers.find((f) => f.endsWith(fin))) || cousins[0] || fichiers.find((f) => path.posix.extname(f) === ext);
    if (choix) return choix;
  }
  return "";
}

/** Un motif du plan (« src/features/factures/* », « app/factures/** ») : les fichiers de code du dossier, sous-dossiers
 *  compris (le plan nomme ainsi une fonctionnalité entière), tests à part. */
function deplier(racine, motif) {
  if (!motif.includes("*")) return [motif];
  const dossier = motif.slice(0, motif.indexOf("*")).replace(/\/[^/]*$/, "");
  const trouves = lister(racine, dossier).filter((f) => CODE.test(f) && !FICHIER_DE_TEST.test(f)).sort();
  return trouves.length ? trouves : [motif];
}

/** Les tests suivis par Git qui citent un fichier de la tâche par son nom (« audit-file.service ») : le secours quand
 *  le graphe des imports ne les relie pas (import dynamique, dossier de tests hors des conventions du pack). */
function testsParNom(racine, fichiers) {
  const noms = [...new Set(fichiers.map((f) => path.posix.basename(f).replace(/\.[^.]+$/, "")).filter((n) => n.length >= 6 && !/^(page|index|layout|route)$/.test(n)))];
  if (!noms.length) return [];
  const r = spawnSync("git", ["ls-files", "-z"], { cwd: racine, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return [];
  return r.stdout.split("\0").filter((f) => f && FICHIER_DE_TEST.test(f) && CODE.test(f) && !/(^|\/)node_modules\//.test(f)).filter((f) => {
    try {
      const texte = fs.readFileSync(path.join(racine, f), "utf8");
      return noms.some((n) => texte.includes(n));
    } catch {
      return false;
    }
  }).sort();
}

/** Les décisions de la mémoire à la demande qui citent un fichier de la tâche ou son dossier. */
function decisions(racine, fichiers) {
  const dossiers = [...new Set(fichiers.map((f) => path.posix.dirname(f)).filter((d) => d.split("/").length >= 2))];
  const cles = [...new Set([...fichiers, ...dossiers])];
  const trouvees = [];
  for (const f of lister(racine, "aidd_docs/memory/internal").filter((x) => x.endsWith(".md") && !/archive\.md$/.test(x)).sort()) {
    const texte = fs.readFileSync(path.join(racine, f), "utf8");
    const cite = cles.find((c) => texte.includes(c));
    if (cite) trouvees.push({ chemin: f, cite });
  }
  return trouvees;
}

const rang = (u) => (/plan nomme/.test(u.raison) ? 0 : /testée/.test(u.raison) ? 1 : 2);

function carte(racine, usBrut, tacheBrute, { pack = "" } = {}) {
  racine = path.resolve(racine);
  const us = normaliserUs(usBrut);
  const id = String(tacheBrute || "").toUpperCase();
  const f = trouverUs(racine, us);
  if (!f) return { erreur: `${us} n'a pas de plan dans aidd_docs/tasks/` };
  const t = lireTachesDetaillees(fs.readFileSync(f.plan, "utf8")).find((x) => x.id === id);
  if (!t) return { erreur: `le plan de ${us} n'a pas de tâche ${id || "indiquée"}` };
  const { creer, modifier } = fichiersDeTache(t.details.fichiers);
  const aModifier = [...new Set(modifier.map(versSlash).flatMap((m) => deplier(racine, m)))];
  const aCreer = [...new Set(creer.map(versSlash))];
  const base = { tache: `${t.id} – ${t.titre} · ${us}`, objectif: t.details.objectif || "", decisions: decisions(racine, [...aModifier, ...aCreer]) };

  let impact = null;
  try {
    impact = new Impact(racine, { pack });
  } catch (e) {
    const raison = `le projet n'a pas pu être lu (${e.message}) : chercher les usages avec Grep`;
    return { ...base, aModifier: aModifier.map((chemin) => ({ chemin, importeurs: [] })), aCreer: aCreer.map((chemin) => ({ chemin, modele: voisin(racine, chemin, new Set(aCreer)) })), memeTable: [], tests: [], us: [], bilan: "inconnu", raison };
  }
  const code = aModifier.filter((x) => CODE.test(x));
  const r = code.length ? impact.analyser(code) : { memeTable: [], tests: [], us: [], bilan: aModifier.length ? "inconnu" : "aucun", raison: aModifier.length ? "aucun fichier de code à modifier" : "" };
  const importeurs = (x) => [...(impact.importeurs.get(x) || [])].filter((g) => !FICHIER_DE_TEST.test(g) && !aModifier.includes(g)).sort();
  return {
    ...base,
    aModifier: aModifier.map((chemin) => ({ chemin, importeurs: importeurs(chemin), absent: !fs.existsSync(path.join(racine, chemin)) })),
    aCreer: aCreer.map((chemin) => ({ chemin, modele: voisin(racine, chemin, new Set(aCreer)) })),
    memeTable: r.memeTable,
    tests: [...new Set([...r.tests, ...testsParNom(racine, aModifier)])],
    // Les US dont le plan nomme ces fichiers ou qu'un test relie d'abord : un écran voisin (gabarit commun) en dit moins.
    us: r.us.filter((u) => u.id !== us).sort((a, b) => rang(a) - rang(b) || a.id.localeCompare(b.id)),
    bilan: r.bilan,
    raison: r.raison,
  };
}

function formater(c) {
  if (c.erreur) return `bilan: inconnu\nraison: ${c.erreur}`;
  const lignes = [`tache: ${c.tache}`];
  if (c.objectif) lignes.push(`objectif: ${c.objectif}`);
  const liste = (cle, elements, dire, max = LISTE_MAX) => {
    lignes.push(`${cle}: ${elements.length}`);
    for (const e of elements.slice(0, max)) lignes.push(`- ${dire(e)}`);
    if (elements.length > max) lignes.push(`- et ${elements.length - max} autres`);
  };
  const inconnu = c.bilan === "inconnu";
  liste("a-modifier", c.aModifier, (e) => {
    if (e.absent) return `${e.chemin} · absent du projet`;
    if (inconnu) return e.chemin;
    const n = e.importeurs.length;
    if (!n) return `${e.chemin} · rien d'autre ne l'importe`;
    const vus = e.importeurs.slice(0, IMPORTEURS_MAX).join(", ");
    return `${e.chemin} · importé par ${vus}${n > IMPORTEURS_MAX ? ` et ${n - IMPORTEURS_MAX} autres` : ""}`;
  });
  liste("a-creer", c.aCreer, (e) => `${e.chemin}${e.modele ? ` · style de ${e.modele}` : ""}`);
  if (c.memeTable.length) liste("meme-table", c.memeTable, (e) => `${e.chemin} · table ${e.table}`);
  // Sans calcul possible, un « 0 » se lirait « aucun test » : seules les listes qui ont un contenu s'affichent.
  if (!inconnu || c.tests.length) liste("tests-existants", c.tests, (x) => x);
  if (!inconnu || c.us.length) liste("us-voisines", c.us, (u) => `${u.id} – ${u.titre} · ${u.raison}`, US_MAX);
  if (c.decisions.length) liste("decisions", c.decisions, (d) => `${d.chemin} · cite ${d.cite}`, DECISIONS_MAX);
  lignes.push(`bilan: ${c.bilan}`);
  if (c.raison) lignes.push(`raison: ${c.raison}`);
  return lignes.join("\n");
}

function principal(args, racine = process.cwd()) {
  const pack = args.includes("--pack") ? args[args.indexOf("--pack") + 1] || "" : "";
  const [us, tache] = args.filter((a, k) => !a.startsWith("--") && args[k - 1] !== "--pack");
  if (!us || !/^US-?\d+$/i.test(us) || !tache || !/^T\d+$/i.test(tache)) return "erreur: indiquez l'US et la tâche, par exemple : pulse-aidd carte US-003 T2";
  try {
    return formater(carte(racine, us, tache, { pack }));
  } catch (e) {
    return `bilan: inconnu\nraison: la carte n'a pas pu être construite (${e.message}) : lire le plan et chercher les usages avec Grep`;
  }
}

if (require.main === module) console.log(principal(process.argv.slice(2)));

module.exports = { carte, formater, principal, voisin };
