// Pulse Next.js – le sens des dépendances, pour la vue Dépendances de la visite (/pulse:overview, lot K).
//
// Les règles sont tirées du tableau « Sens des dépendances » de references/architecture.md (§ 3), pas réécrites ici :
// pour chaque ligne, le dossier (colonne « Dossier ») et ce qu'il laisse de côté (colonne « Laisse de côté »). Les
// exceptions écrites sous le tableau (« Exception : `src/adapters/auth/` importe aussi `src/db/` ») sont reprises.
//   `db/`, `features/`… → dossier du projet (src/db/, src/features/ ; `app/` reste app/) ;
//   Next, React, Drizzle, `server-only` → paquets (next, react et react-dom, drizzle-orm, server-only) ;
//   « … de `core/` (ses types restent permis) » → un import de types seulement reste permis.
//
// Module : lireSens(texte) → [{ depuis, interdit: [{ dossier | paquets, saufTypes?, libelle }], sauf: [{ depuis, dossier }] }] ;
// groupeDe(chemin) : le groupe d'un fichier pour la vue (src/<arbre>/<domaine>, app, e2e…) ; FOURNI (code fourni par Pulse).
"use strict";

const fs = require("fs");
const path = require("path");

const PAQUETS = { next: ["next"], react: ["react", "react-dom"], drizzle: ["drizzle-orm"] };
/** Dossiers posés par le squelette et les recettes : repliés dans la visite (« Code fourni par Pulse »). */
const FOURNI = [/^src\/lib\//, /^src\/components\/ui\//, /^src\/adapters\/auth\//, /^src\/config\//, /^src\/core\/shared\//];

function dossierDe(nom) {
  const net = nom.replace(/^\/|\/$/g, "");
  return net === "app" || net.startsWith("src/") ? `${net}/` : `src/${net}/`;
}

/** Une cellule « Laisse de côté » → interdits. */
function interdits(cellule) {
  const res = [];
  for (const morceau of cellule.split(/,(?![^(]*\))/)) {
    const m = morceau.trim();
    if (!m || m === "—") continue;
    const code = m.match(/`([^`]+)`/);
    const saufTypes = /types?\b[^)]*(?:permis|allowed)/.test(m);
    if (code && /\/$/.test(code[1])) res.push({ dossier: dossierDe(code[1]), saufTypes: saufTypes || undefined, libelle: m.replace(/`/g, "") });
    else if (code) res.push({ paquets: [code[1]], libelle: code[1] });
    else {
      const p = PAQUETS[m.toLowerCase()];
      if (p) res.push({ paquets: p, libelle: m });
    }
  }
  return res;
}

function lireSens(texte) {
  const lignes = String(texte || "").split(/\r?\n/);
  const debut = lignes.findIndex((l) => /^##\s+\d+\.\s+(?:Sens des dépendances|Dependency direction)/.test(l));
  if (debut < 0) return [];
  const regles = [];
  const sauf = [];
  for (let i = debut + 1; i < lignes.length && !/^##\s/.test(lignes[i]); i++) {
    const l = lignes[i];
    const ex = l.match(/^-\s*Exception\s*:\s*`([^`]+)`\s+(?:importe aussi|also imports)\s+`([^`]+)`/);
    if (ex) sauf.push({ depuis: ex[1], dossier: dossierDe(ex[2]) });
    const cellules = l.split("|").slice(1, -1).map((c) => c.trim());
    if (cellules.length !== 3 || /^-+$/.test(cellules[0]) || ["Dossier", "Folder"].includes(cellules[0])) continue;
    const d = cellules[0].match(/`([^`]+)`/);
    if (d) regles.push({ depuis: dossierDe(d[1]), interdit: interdits(cellules[2]) });
  }
  for (const s of sauf) {
    const r = regles.find((x) => s.depuis.startsWith(x.depuis));
    if (r) (r.sauf = r.sauf || []).push(s);
  }
  return regles;
}

/** Les règles du pack, lues dans sa référence d'architecture. */
function reglesDuPack() {
  try {
    return lireSens(fs.readFileSync(path.join(__dirname, "..", "..", "references", "architecture.md"), "utf8"));
  } catch {
    return [];
  }
}

/** Le groupe d'un fichier : src/<arbre>/<domaine> (core, db, features), src/adapters/<service>, src/<dossier>, app… */
function groupeDe(chemin) {
  const p = chemin.split("/");
  if (p[0] === "src") {
    if (["core", "db", "features", "adapters"].includes(p[1]) && p.length > 3) return p.slice(0, 3).join("/");
    return p.length > 2 ? p.slice(0, 2).join("/") : "src";
  }
  return p.length > 1 ? p[0] : "(racine)";
}

const estFourni = (chemin) => FOURNI.some((m) => m.test(chemin));

module.exports = { lireSens, reglesDuPack, groupeDe, estFourni, FOURNI };
