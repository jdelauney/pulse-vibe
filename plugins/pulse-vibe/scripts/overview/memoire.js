// Pulse – les décisions et les pièges de la mémoire du projet, pour la visite (/pulse:overview) : pourquoi c'est comme ça.
//
// Lus, sans rien modifier : les sections « Décisions… » de aidd_docs/memory/project.md et technical.md, la section « Pièges
// et leçons » de technical.md, et chaque fichier de aidd_docs/memory/internal/decisions/ (format : references/memoire.md).
// Une ligne qui renvoie à un fichier de décision ne fait qu'un avec lui : le fichier donne le titre et les détails, la ligne
// ajoute sa source et ses ancrages.
// Ancrages : « (fichiers : a, b ; date) », un chemin entre backticks, une US citée. Rien n'est deviné : un fait sans ancrage
// reste dans la vue générale. Laissés de côté : commentaires et champs du modèle, et toute ligne qui contient une clé secrète.
//
// Module : lireMemoire({ lire(chemin) → texte ou null, fichiers }) →
//   [{ type: "decision" | "piege", cle, titre, sources, details, fichiers: [chemin], us: ["US-XXX"] }].
"use strict";

const { trouverSecrets } = require("../motifs");
const { normaliserUs } = require("../constats");
const { normaliser } = require("./format");

const DOSSIER = "aidd_docs/memory";
const DECISIONS = `${DOSSIER}/internal/decisions/`;
const TITRE_MAX = 160;
const DATE = /\b\d{4}-\d{2}-\d{2}\b/;
const ANCRAGE = /\s*\(fichiers\s*:\s*([^)]*)\)/i;

const nettoyer = (s) => String(s || "").replace(/\*\*/g, "").replace(/`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim();
/** Un titre : majuscule en tête (sauf un mot de code, qui garde sa casse), longueur bornée. */
const court = (s) => {
  const t = /^[a-zà-ÿ][a-zà-ÿ'’]*(\s|$)/.test(s) ? s[0].toUpperCase() + s.slice(1) : s;
  return t.length > TITRE_MAX ? `${t.slice(0, TITRE_MAX - 1)}…` : t;
};
const estEntree = (l) => /^\s*[-*]\s+\S/.test(l);
const aEcarter = (l) => /\{\{/.test(l) || trouverSecrets(l).length > 0;

/** Les lignes d'un texte avec leur numéro et leur section (« ## … »), hors commentaires et blocs de code. */
function lignes(texte) {
  const sans = String(texte).replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?(-->|$)/g, (c) => c.replace(/[^\n]/g, ""));
  const sortie = [];
  let code = false;
  let section = "";
  sans.split("\n").forEach((l, i) => {
    if (/^\s*```/.test(l)) code = !code;
    else if (!code) {
      if (/^##\s/.test(l)) section = l.replace(/^##\s+/, "").trim();
      sortie.push({ n: i + 1, texte: l, section });
    }
  });
  return sortie;
}

/** Les fichiers et les US qu'un texte cite. */
function ancrages(texte) {
  const fichiers = new Set();
  const m = ANCRAGE.exec(texte);
  if (m) for (const f of m[1].split(";")[0].split(",")) if (f.trim()) fichiers.add(f.trim().replace(/^`|`$/g, "").replace(/^\.\//, ""));
  for (const c of texte.matchAll(/`([^`\s]+\/[^`\s]+\.[a-z]{1,5})`/gi)) fichiers.add(c[1].replace(/^\.\//, ""));
  for (const f of fichiers) if (f.startsWith(`${DOSSIER}/`) || f.startsWith("internal/")) fichiers.delete(f);
  return { fichiers: [...fichiers], us: [...new Set((texte.match(/\bUS-\d+\b/gi) || []).map(normaliserUs))] };
}

/** Une ligne « - AAAA-MM-JJ · <décision>. Pourquoi : <raison>. (<source>) ». */
function lireEntree(texte) {
  let corps = texte.replace(ANCRAGE, "").replace(/^\s*[-*]\s+/, "").trim();
  const date = (/^(\d{4}-\d{2}-\d{2})\s*[·:–-]?\s*/.exec(corps) || [])[0];
  if (date) corps = corps.slice(date.length);
  const [fait, ...reste] = corps.split(/\s*Pourquoi\s*:\s*/i);
  const raison = reste.join(" ");
  const origine = (/\(([^()]*)\)\s*\.?\s*$/.exec(raison || fait) || [])[1];
  const sansOrigine = (s) => nettoyer(origine ? s.replace(/\s*\([^()]*\)\s*\.?\s*$/, "") : s);
  return { date: (DATE.exec(texte) || [])[0], titre: raison ? nettoyer(fait).replace(/\.$/, "") : sansOrigine(fait).replace(/\.$/, ""), pourquoi: raison ? sansOrigine(raison) : "", origine: nettoyer(origine) };
}

const sansVides = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => (Array.isArray(v) ? v.length : v)));

/** Un fichier de internal/decisions/ (modèle aidd-memory-decision.md), ou null s'il n'a pas de titre. */
function lireFichier(chemin, texte) {
  const utiles = lignes(texte).filter((l) => !aEcarter(l.texte));
  const t = utiles.find((l) => /^#\s+\S/.test(l.texte));
  if (!t) return null;
  const entete = utiles.find((l) => /^>/.test(l.texte));
  const liste = (re) => utiles.filter((l) => re.test(l.section) && estEntree(l.texte)).map((l) => nettoyer(l.texte.replace(/^\s*[-*]\s+/, "")));
  const contexte = utiles.filter((l) => !l.section && l !== t && l !== entete && l.texte.trim()).map((l) => nettoyer(l.texte.replace(/^\s*[-*]\s+/, ""))).join(" ");
  return {
    type: "decision",
    cle: chemin.slice(DECISIONS.length).replace(/\.md$/, ""),
    titre: court(nettoyer(t.texte.replace(/^#\s+/, "").replace(/^\d{4}\s*[–—:-]\s*/, ""))),
    sources: [{ chemin, ligne: t.n }],
    details: sansVides({ date: entete && (DATE.exec(entete.texte) || [])[0], statut: entete && nettoyer((/Statut\s*:\s*(.+)$/i.exec(entete.texte) || [])[1]), pourquoi: contexte, ecartees: liste(/^Options [ée]cart[ée]es/i), consequences: liste(/^Cons[ée]quences/i) }),
    ...ancrages(utiles.map((l) => l.texte).join("\n")),
  };
}

function lireMemoire({ lire, fichiers }) {
  const parFichier = new Map();
  for (const f of fichiers.filter((x) => x.startsWith(DECISIONS) && x.endsWith(".md")).sort()) {
    const d = lireFichier(f, lire(f) || "");
    if (d) parFichier.set(f.slice(DECISIONS.length), d);
  }
  const res = [...parFichier.values()];
  const cles = new Set();
  for (const nom of ["project.md", "technical.md"]) {
    const chemin = `${DOSSIER}/${nom}`;
    const texte = lire(chemin);
    if (texte === null) continue;
    for (const l of lignes(texte)) {
      const type = /^D[ée]cisions\b/i.test(l.section) ? "decision" : /^Pi[èe]ges\b/i.test(l.section) ? "piege" : null;
      if (!type || !estEntree(l.texte) || aEcarter(l.texte) || /^\s*[-*]\s+Aucune?\b/i.test(l.texte)) continue;
      const source = { chemin, ligne: l.n, extrait: l.texte };
      const a = ancrages(l.texte);
      const renvoi = parFichier.get((/([\w.-]+\.md)\b/.exec((/internal\/decisions\/\S+/.exec(l.texte) || [""])[0]) || [])[1]);
      if (type === "decision" && renvoi) {
        renvoi.sources.push(source);
        renvoi.fichiers = [...new Set([...renvoi.fichiers, ...a.fichiers])];
        renvoi.us = [...new Set([...renvoi.us, ...a.us])];
        continue;
      }
      const e = lireEntree(l.texte);
      const cle = normaliser(`${e.date || ""} ${e.titre}`).slice(0, 80);
      if (!e.titre || cles.has(`${type}:${cle}`)) continue;
      cles.add(`${type}:${cle}`);
      res.push({ type, cle, titre: court(e.titre), sources: [source], details: sansVides({ date: e.date, pourquoi: e.pourquoi, origine: e.origine }), ...a });
    }
  }
  return res;
}

module.exports = { lireMemoire };
