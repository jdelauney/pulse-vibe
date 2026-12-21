#!/usr/bin/env node
// Pulse – contrôle automatique de la mémoire projet (`pulse-aidd memoire --controle`) et faits à revoir quand le code
// change (`pulse-aidd memoire --a-revoir`), sans rien modifier.
//
// --controle : les fichiers chargés à chaque session (aidd_docs/memory/*.md, hors README.md), règle par règle :
//   M1 à corriger   ligne de plus de LIGNE_MAX caractères (une entrée = un fait)
//   M2 à corriger   chemin cité entre backticks introuvable, alors que son premier dossier existe dans le projet
//   M3 à corriger   champ du modèle resté à remplir (« {{…}} »)
//   M4 à corriger   clé secrète (motifs.js)
//   M5 avertissement même phrase de plus de 12 mots dans deux fichiers de mémoire, ou dans la mémoire et docs/technical.md
//   M6 avertissement numéro de version d'un outil (« Next 16.4 ») hors des sections Décisions
//   M7 avertissement commentaire du modèle (« Supprimer ce commentaire… ») encore là alors que sa section a une entrée
//   M8 avertissement décision sans date (AAAA-MM-JJ) ou sans « Pourquoi : » (Règles de la mémoire, « Les décisions »)
//   M9 avertissement lien Markdown de docs/ ou de aidd_docs/ vers un fichier introuvable (tout le projet, hors de la fin de tour)
// --a-revoir : les entrées ancrées à des fichiers (« (fichiers : a, b ; AAAA-MM-JJ) », ou une décision datée qui cite
//   « (fichiers : …) ») dont un fichier a changé dans Git après la date de l'entrée, ou a disparu ; un seul appel à Git.
// Affiche des lignes « clé: valeur », puis un constat par ligne (« - à corriger · technical.md:12 · M2 … »).
// Module : regles(), constatsFichier(racine, rel), liensCasses(racine), controler(racine), aRevoir(racine). Sort toujours avec le code 0.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { formaterConstats } = require("./constats.js");

const DOSSIER = "aidd_docs/memory";
const EXCLUS = new Set(["README.md"]);
const LIGNE_MAX = 300;
const MOTS_DOUBLON = 12;
const LIENS_MAX = 10;
// Un nom d'outil suivi d'une version à point (« Next 16.4 », « Node v22.12 ») ; « React 19 » seul reste permis.
const VERSION = /\b[A-Z][\w.-]*\s+v?\d+\.\d+(?:\.\d+)?\b/;

/** Les règles, avec leur raison (pour le dépôt) et leur correction (le seul texte montré à Claude). */
const REGLES = {
  M1: { gravite: "à corriger", pourquoi: "une entrée longue mêle plusieurs faits et pèse à chaque session", correction: `couper en entrées d'un fait chacune (${LIGNE_MAX} caractères au plus), ou déplacer le détail vers internal/` },
  M2: { gravite: "à corriger", pourquoi: "un chemin introuvable envoie l'IA chercher un fichier qui n'existe plus", correction: "corriger le chemin, ou retirer l'entrée si le fichier a disparu" },
  M3: { gravite: "à corriger", pourquoi: "un champ du modèle laissé tel quel passe pour un fait", correction: "remplir le champ d'après le projet, ou retirer la ligne" },
  M4: { gravite: "à corriger", pourquoi: "la mémoire est enregistrée dans Git et relue à chaque session", correction: "retirer la clé de la mémoire (elle se range dans .env), puis prévoir sa rotation avec /pulse:secrets" },
  M5: { gravite: "avertissement", pourquoi: "un fait à deux endroits finit par se contredire", correction: "garder le fait à un seul endroit et renvoyer vers lui" },
  M6: { gravite: "avertissement", pourquoi: "un numéro de version vieillit vite ; la version vit dans le fichier de dépendances", correction: "garder le nom de l'outil sans sa version" },
  M7: { gravite: "avertissement", pourquoi: "le commentaire du modèle sert seulement tant que la section est vide", correction: "retirer le commentaire du modèle" },
  M8: { gravite: "avertissement", pourquoi: "une décision sans raison se défait à tort, ou se garde après être devenue fausse", correction: "écrire la décision au format « - AAAA-MM-JJ · <décision>. Pourquoi : <raison>. (<source>) »" },
  M9: { gravite: "avertissement", pourquoi: "un lien mort envoie la personne et l'IA vers un document qui n'existe plus", correction: "corriger l'adresse du lien, ou le retirer si le document a disparu" },
};

const lire = (f) => {
  try {
    return fs.readFileSync(f, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
  } catch {
    return null;
  }
};

/** Les fichiers de mémoire chargés à chaque session, relatifs à la racine du projet. */
function fichiersCharges(racine) {
  try {
    return fs
      .readdirSync(path.join(racine, DOSSIER), { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith(".md") && !EXCLUS.has(e.name))
      .map((e) => `${DOSSIER}/${e.name}`)
      .sort();
  } catch {
    return [];
  }
}

/** Les lignes d'un texte avec leur numéro, hors blocs de code, et le titre de section (« ## … ») de chacune. */
function lignesUtiles(texte) {
  const sortie = [];
  let code = false;
  let section = "";
  texte.split("\n").forEach((l, i) => {
    if (/^\s*```/.test(l)) code = !code;
    else if (!code) {
      if (/^##\s/.test(l)) section = l.replace(/^##\s+/, "").trim();
      sortie.push({ n: i + 1, texte: l, section });
    }
  });
  return sortie;
}

const estDecisions = (section) => /^D[ée]cisions\b/i.test(section);
const estEntree = (l) => /^\s*[-*]\s+\S/.test(l);

/** Les phrases d'au moins MOTS_DOUBLON mots d'un texte, normalisées (casse, ponctuation, espaces). */
function phrases(texte) {
  return texte
    .split(/\n|(?<=[.!?])\s+/)
    .map((p) => p.replace(/^\s*[-*]\s+/, "").toLowerCase().replace(/[`*_«»"“”'’.,;:!?()]/g, " ").replace(/\s+/g, " ").trim())
    .filter((p) => p.split(" ").length >= MOTS_DOUBLON);
}

/** Les chemins cités entre backticks qui ressemblent à un chemin du projet (avec au moins un « / »). */
function chemins(ligne) {
  return [...ligne.matchAll(/`([^`\s]+)`/g)]
    .map((m) => m[1].replace(/[),.;:]+$/, ""))
    .filter((c) => /^[\w.-]+(\/[\w.@[\]()-]+)+\/?$/.test(c) && !/[*{}<>]/.test(c) && !c.startsWith("."));
}

/** Les constats d'un fichier de mémoire (`rel`, relatif à `racine`) : [{ gravite, ou, message, regle }]. */
function constatsFichier(racine, rel) {
  const texte = lire(path.join(racine, rel));
  if (texte === null) return [];
  const nom = path.posix.basename(rel);
  const constats = [];
  const noter = (regle, n, detail) => constats.push({ gravite: REGLES[regle].gravite, ou: `${nom}:${n}`, regle, message: `${regle} ${detail} → ${REGLES[regle].correction}` });
  const lignes = lignesUtiles(texte);
  const { trouverSecrets } = require("./motifs");

  for (const l of lignes) {
    if (l.texte.length > LIGNE_MAX) noter("M1", l.n, `ligne de ${l.texte.length} caractères`);
    for (const c of chemins(l.texte)) {
      const premier = c.split("/")[0];
      if (fs.existsSync(path.join(racine, premier)) && !fs.existsSync(path.join(racine, c))) noter("M2", l.n, `« ${c} » est introuvable`);
    }
    if (/\{\{/.test(l.texte)) noter("M3", l.n, "champ du modèle à remplir");
    const secrets = trouverSecrets(l.texte);
    if (secrets.length) noter("M4", l.n, `contient une ${secrets.join(", ")}`);
    const version = estDecisions(l.section) ? null : VERSION.exec(l.texte);
    if (version) noter("M6", l.n, `numéro de version (« ${version[0]} »)`);
    if (estDecisions(l.section) && estEntree(l.texte) && !/Aucune\b/i.test(l.texte)) {
      if (!/\b\d{4}-\d{2}-\d{2}\b/.test(l.texte)) noter("M8", l.n, "décision sans date");
      else if (!/Pourquoi\s*:/i.test(l.texte) && !/internal\/decisions\//.test(l.texte)) noter("M8", l.n, "décision sans « Pourquoi : »");
    }
  }

  // M7 : commentaire du modèle dans une section qui a déjà une entrée.
  const parSection = new Map();
  for (const l of lignes) {
    if (!parSection.has(l.section)) parSection.set(l.section, { commentaire: 0, entree: false });
    const s = parSection.get(l.section);
    if (/<!--.*Supprimer ce commentaire/i.test(l.texte) && !s.commentaire) s.commentaire = l.n;
    if (estEntree(l.texte)) s.entree = true;
  }
  for (const [section, s] of parSection) if (s.commentaire && s.entree) noter("M7", s.commentaire, `dans « ${section} »`);

  // M5 : même phrase dans un autre fichier de mémoire, ou dans docs/technical.md.
  const autres = [...fichiersCharges(racine).filter((f) => f !== rel), "docs/technical.md"];
  const ailleurs = new Map();
  for (const f of autres) for (const p of phrases(lire(path.join(racine, f)) || "")) if (!ailleurs.has(p)) ailleurs.set(p, f);
  const vues = new Set();
  for (const l of lignes)
    for (const p of phrases(l.texte))
      if (ailleurs.has(p) && !vues.has(p)) {
        vues.add(p);
        noter("M5", l.n, `phrase aussi dans ${ailleurs.get(p)}`);
      }
  return constats.sort((a, b) => Number(a.ou.split(":")[1]) - Number(b.ou.split(":")[1]));
}

/** Les documents Markdown d'un dossier du projet, chemins relatifs. */
function documents(racine, dossier) {
  let entrees = [];
  try {
    entrees = fs.readdirSync(path.join(racine, dossier), { withFileTypes: true });
  } catch {
    return [];
  }
  return entrees.flatMap((e) => (e.isDirectory() ? documents(racine, `${dossier}/${e.name}`) : e.isFile() && e.name.endsWith(".md") ? [`${dossier}/${e.name}`] : [])).sort();
}

/** Une adresse de lien décodée (« %20 »), ou telle quelle si elle est mal formée. */
function decoder(adresse) {
  try {
    return decodeURIComponent(adresse);
  } catch {
    return adresse;
  }
}

/** M9 : les liens relatifs des documents du projet vers un fichier introuvable (hors code, commentaires et modèles). */
function liensCasses(racine) {
  const constats = [];
  for (const rel of [...documents(racine, "docs"), ...documents(racine, "aidd_docs")]) {
    const texte = (lire(path.join(racine, rel)) || "").replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ""));
    for (const l of lignesUtiles(texte)) {
      for (const m of l.texte.replace(/`[^`]*`/g, "").matchAll(/\]\((?:<([^>]+)>|([^)\s]+))(?:\s+"[^"]*")?\)/g)) {
        const cible = (m[1] || m[2]).split(/[?#]/)[0];
        if (!cible || /^[a-z][a-z\d+.-]*:|^\/|[{}]/i.test(cible)) continue;
        if (fs.existsSync(path.join(racine, path.dirname(rel), decoder(cible)))) continue;
        constats.push({ gravite: REGLES.M9.gravite, ou: `${rel}:${l.n}`, regle: "M9", message: `M9 lien vers « ${cible} », introuvable → ${REGLES.M9.correction}` });
      }
    }
  }
  return constats;
}

/** Les constats de toute la mémoire chargée, puis les liens morts des documents du projet (LIENS_MAX au plus). */
function controler(racine) {
  const fichiers = fichiersCharges(racine);
  return { fichiers, constats: [...fichiers.flatMap((f) => constatsFichier(racine, f)), ...liensCasses(racine).slice(0, LIENS_MAX)] };
}

// ---------------------------------------------------------------- faits à revoir

/** Les entrées ancrées d'un texte : [{ n, fait, fichiers, date }]. */
function entreesAncrees(texte) {
  const sortie = [];
  for (const l of lignesUtiles(texte)) {
    const m = /\(fichiers\s*:\s*([^;)]+?)\s*(?:;\s*(\d{4}-\d{2}-\d{2}))?\s*\)/i.exec(l.texte);
    if (!m) continue;
    const date = m[2] || ((/\b(\d{4}-\d{2}-\d{2})\b/.exec(l.texte) || [])[1] || null);
    if (!date) continue;
    const fichiers = m[1].split(",").map((f) => f.trim().replace(/^`|`$/g, "")).filter(Boolean);
    const fait = l.texte.replace(m[0], "").replace(/^\s*[-*]\s+/, "").trim();
    sortie.push({ n: l.n, fait, fichiers, date });
  }
  return sortie;
}

/** Date du dernier commit de chaque fichier depuis `depuis` (un seul git log) : Map chemin → AAAA-MM-JJ. */
function derniersChangements(racine, depuis) {
  const r = spawnSync("git", ["log", `--since=${depuis}`, "--format=%x00%cI", "--name-only"], { cwd: racine, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const dates = new Map();
  if (r.status !== 0) return null;
  for (const bloc of r.stdout.split("\0").filter(Boolean)) {
    const [date, ...noms] = bloc.split("\n").map((s) => s.trim()).filter(Boolean);
    const jour = (date || "").slice(0, 10);
    for (const nom of noms) if (!dates.has(nom)) dates.set(nom, jour); // git log va du plus récent au plus ancien
  }
  return dates;
}

/** Les entrées dont un fichier a changé après leur date, ou a disparu : [{ fichier, n, fait, raison }]. */
function aRevoir(racine) {
  const entrees = fichiersCharges(racine).flatMap((f) => entreesAncrees(lire(path.join(racine, f)) || "").map((e) => ({ ...e, memoire: path.posix.basename(f) })));
  if (!entrees.length) return [];
  const plusAncienne = entrees.map((e) => e.date).sort()[0];
  const dates = derniersChangements(racine, plusAncienne);
  if (!dates) return [];
  const sortie = [];
  for (const e of entrees) {
    const raisons = [];
    for (const f of e.fichiers) {
      if (!fs.existsSync(path.join(racine, f))) raisons.push(`${f} supprimé`);
      else if (dates.has(f) && dates.get(f) > e.date) raisons.push(`${f} modifié le ${dates.get(f)}`);
    }
    if (raisons.length) sortie.push({ ou: `${e.memoire}:${e.n}`, fait: e.fait.length > 90 ? `${e.fait.slice(0, 89)}…` : e.fait, raison: raisons.join(", ") });
  }
  return sortie;
}

function main(args, racine) {
  if (args.includes("--a-revoir")) {
    const liste = aRevoir(racine);
    console.log(`a-revoir: ${liste.length}`);
    for (const e of liste) console.log(`- à revoir · ${e.ou} · ${e.fait} (${e.raison})`);
    return;
  }
  const r = controler(racine);
  if (!r.fichiers.length) return console.log("fichiers: 0\nbilan: introuvable\nraison: aucun fichier de mémoire dans aidd_docs/memory/");
  console.log(formaterConstats([`fichiers: ${r.fichiers.length}`], r.constats));
}

module.exports = { REGLES, constatsFichier, liensCasses, controler, aRevoir, entreesAncrees, fichiersCharges, LIGNE_MAX };

if (require.main === module) {
  try {
    main(process.argv.slice(2), process.env.CLAUDE_PROJECT_DIR && fs.existsSync(process.env.CLAUDE_PROJECT_DIR) ? process.env.CLAUDE_PROJECT_DIR : process.cwd());
  } catch (e) {
    console.log(`bilan: introuvable\nraison: la mémoire n'a pas pu être lue (${e.message})`);
  }
  process.exitCode = 0;
}
