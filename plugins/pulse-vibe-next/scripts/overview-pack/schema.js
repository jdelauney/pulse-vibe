// Pulse Next.js – la base de données de la visite (/pulse:overview), lue dans le dernier instantané de Drizzle
// (drizzle/meta/<idx>_snapshot.json, d'après drizzle/meta/_journal.json), sans connexion à la base.
//
// Formats lus : PostgreSQL (version "7" : tables « public.<nom> », énumérations à part) et MySQL/MariaDB (version "5" :
// énumérations dans le type de la colonne, clé primaire dans compositePrimaryKeys). Un autre numéro de version : les
// tables du code restent, « à confirmer », avec la raison.
// Multiplicité d'une clé étrangère : « plusieurs vers un », ou « un vers un » si ses colonnes forment à elles seules une
// contrainte ou un index unique.
// Concordance avec le code : chaque table est reliée à son fichier (pgTable("<nom>" / mysqlTable("<nom>"), ligne
// comprise) ; un fichier de tables modifié après l'instantané, ou une table du code absente de l'instantané, rend la
// table « à confirmer » (lancer npm run db:generate).
// Index : ceux de l'instantané (nom, colonnes dans l'ordre, unique ou non), contraintes d'unicité comprises ; une
// colonne calculée garde son expression. Tables de Better Auth et colonnes id, cree_le, modifie_le
// (created_at, updated_at) marquées techniques : la page les replie.
//
// Module : lireSchema(racine, fichiers, { lire, dateDe }) → { elements, illisibles } ; motsDuType(type) ; TABLES_TECHNIQUES.
"use strict";

const path = require("path");
const { jetons } = require("./lexique");

const TABLES_TECHNIQUES = new Set(["user", "session", "account", "verification", "users", "sessions", "accounts", "verifications", "rate_limit", "ratelimit", "jwks", "passkey", "two_factor"]);
const COLONNES_TECHNIQUES = new Set(["id", "cree_le", "modifie_le", "created_at", "updated_at", "createdat", "updatedat"]);
const GENERER = "lancez npm run db:generate pour mettre l'instantané à jour";

/** Le type d'une colonne en mots de tous les jours. */
function motsDuType(type, choix) {
  const t = String(type || "").toLowerCase();
  if (choix || /^enum\(/.test(t)) return "choix parmi une liste";
  if (/uuid|varchar\(36\)|char\(36\)/.test(t)) return "identifiant";
  if (/timestamp|datetime/.test(t)) return "date et heure";
  if (/^date/.test(t)) return "date";
  if (/^time/.test(t)) return "heure";
  if (/bool|tinyint\(1\)/.test(t)) return "oui ou non";
  if (/serial|int|bigint|smallint/.test(t)) return "nombre entier";
  if (/numeric|decimal|real|double|float/.test(t)) return "nombre à virgule";
  if (/json/.test(t)) return "données groupées";
  if (/text|char|citext/.test(t)) return "texte";
  if (/bytea|blob|binary/.test(t)) return "fichier ou données brutes";
  return t || "à confirmer";
}

const nomCourt = (cle) => String(cle).replace(/^[a-z_]+\./, "");
const cleNom = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/(es|s|e)$/, "");

/** Les identifiants d'objets du glossaire qui peuvent désigner cette table (singulier et pluriel, x final). */
function objetsCandidats(nom) {
  const n = String(nom).replace(/_/g, "-");
  return [...new Set([cleNom(n), cleNom(n.replace(/x$/, "")), cleNom(n.replace(/aux$/, "al"))])].filter(Boolean).map((c) => `objet:${c}`);
}

/** Les tables déclarées dans le code : nom → { chemin, ligne, variable }. */
function tablesDuCode(fichiers, lire) {
  const res = new Map();
  for (const f of fichiers) {
    if (!/\.(ts|js|mts)$/.test(f) || !/(^|\/)src\/db\//.test(f)) continue;
    const texte = lire(f);
    if (!texte || !/(pg|mysql|sqlite)Table\s*\(/.test(texte)) continue;
    const j = jetons(texte);
    for (let k = 0; k < j.length; k++) {
      if (j[k].type === "mot" && /^(pg|mysql|sqlite)Table$/.test(j[k].valeur) && j[k + 1] && j[k + 1].valeur === "(" && j[k + 2] && j[k + 2].type === "chaine") {
        const variable = j[k - 2] && j[k - 1] && j[k - 1].valeur === "=" ? j[k - 2].valeur : null;
        if (!res.has(j[k + 2].valeur)) res.set(j[k + 2].valeur, { chemin: f, ligne: j[k + 2].ligne, variable });
      }
    }
  }
  return res;
}

/** Le chemin du dernier instantané, ou null. */
function dernierInstantane(fichiers, lire) {
  const journal = fichiers.find((f) => /(^|\/)drizzle\/meta\/_journal\.json$/.test(f));
  if (journal) {
    try {
      const entrees = (JSON.parse(lire(journal)).entries || []).slice().sort((a, b) => a.idx - b.idx);
      const dernier = entrees[entrees.length - 1];
      if (dernier) {
        const f = `${path.posix.dirname(journal)}/${String(dernier.idx).padStart(4, "0")}_snapshot.json`;
        if (fichiers.includes(f)) return f;
      }
    } catch {
      // Journal illisible : le dernier instantané par son numéro.
    }
  }
  const tous = fichiers.filter((f) => /(^|\/)drizzle\/meta\/\d+_snapshot\.json$/.test(f)).sort();
  return tous.length ? tous[tous.length - 1] : null;
}

function lireSchema(racine, fichiers, { lire, dateDe }) {
  const elements = [];
  const illisibles = [];
  const code = tablesDuCode(fichiers, lire);
  const instantane = dernierInstantane(fichiers, lire);
  let snap = null;
  if (instantane) {
    try {
      snap = JSON.parse(lire(instantane));
    } catch {
      illisibles.push(`${instantane} (JSON illisible)`);
    }
  }
  const versionConnue = snap && ((snap.dialect === "postgresql" && snap.version === "7") || (snap.dialect === "mysql" && snap.version === "5"));
  const dateInstantane = instantane ? dateDe(instantane) : 0;

  const sourceCode = (nom) => {
    const c = code.get(nom);
    return c ? [{ chemin: c.chemin, ligne: c.ligne, extrait: `${c.variable || nom} = …Table("${nom}"` }] : [];
  };
  const perime = (nom) => {
    const c = code.get(nom);
    return c && dateInstantane && dateDe(c.chemin) > dateInstantane;
  };

  if (!snap || !versionConnue) {
    const raison = !instantane
      ? `Table déclarée dans le code, sans instantané de la base (drizzle/meta/) : ${GENERER}.`
      : snap
        ? `Format de migration inconnu (version ${snap.version || "?"} ${snap.dialect || ""}) : la base n'a pas pu être lue dans l'instantané.`
        : "Instantané de la base illisible.";
    for (const [nom] of code) {
      elements.push({ id: `table:${nom}`, type: "table", titre: nom, niveau: "a-confirmer", raison, sources: sourceCode(nom), liens: objetsCandidats(nom), details: { technique: TABLES_TECHNIQUES.has(nom) || undefined, colonnes: [] } });
    }
    return { elements, illisibles };
  }

  const pg = snap.dialect === "postgresql";
  const enums = new Map();
  for (const [cle, e] of Object.entries(snap.enums || {})) {
    enums.set(e.name || nomCourt(cle), e.values || []);
    elements.push({ id: `enumeration:${e.name || nomCourt(cle)}`, type: "enumeration", titre: e.name || nomCourt(cle), niveau: "repere", sources: [{ chemin: instantane }], details: { valeurs: e.values || [] } });
  }

  const vus = new Set();
  for (const [cle, t] of Object.entries(snap.tables || {})) {
    const nom = t.name || nomCourt(cle);
    vus.add(nom);
    const uniques = [
      ...Object.values(t.uniqueConstraints || {}).map((u) => u.columns || []),
      ...Object.values(t.indexes || {}).filter((i) => i.isUnique).map((i) => (i.columns || []).map((c) => (typeof c === "string" ? c : c.expression))),
    ];
    const colonnesIndex = (i) => (i.columns || []).map((c) => (typeof c === "string" ? c : c.expression));
    const index = [
      ...Object.values(t.indexes || {}).map((i) => ({ nom: i.name, colonnes: colonnesIndex(i), unique: !!i.isUnique || undefined })),
      ...Object.values(t.uniqueConstraints || {}).map((u) => ({ nom: u.name, colonnes: u.columns || [], unique: true })),
    ];
    const primaires = new Set(Object.values(t.compositePrimaryKeys || {}).flatMap((p) => (p.columns && p.columns.length === 1 ? p.columns : [])));
    const etrangeres = Object.values(t.foreignKeys || {});
    const colonnes = Object.values(t.columns || {}).map((c) => {
      const choixPg = pg && enums.has(c.type) ? enums.get(c.type) : null;
      const choixMy = !pg && /^enum\(/i.test(c.type) ? (c.type.match(/'([^']*)'/g) || []).map((v) => v.slice(1, -1)) : null;
      const choix = choixPg || choixMy;
      const fk = etrangeres.find((f) => (f.columnsFrom || []).length === 1 && f.columnsFrom[0] === c.name);
      return {
        nom: c.name,
        type: motsDuType(c.type, choix),
        obligatoire: !!c.notNull,
        cle: c.primaryKey || primaires.has(c.name) || undefined,
        unique: uniques.some((u) => u.length === 1 && u[0] === c.name) || undefined,
        choix: choix || undefined,
        vers: fk ? fk.tableTo : undefined,
        technique: COLONNES_TECHNIQUES.has(String(c.name).toLowerCase()) || undefined,
      };
    });
    const relations = etrangeres.map((f) => ({ vers: `table:${f.tableTo}`, nature: "reference" }));
    const liensTables = etrangeres.map((f) => {
      const cols = (f.columnsFrom || []).slice().sort().join(",");
      const unVersUn = uniques.some((u) => u.slice().sort().join(",") === cols);
      return { vers: `table:${f.tableTo}`, colonnes: f.columnsFrom || [], multiplicite: unVersUn ? "un-vers-un" : "plusieurs-vers-un", obligatoire: (f.columnsFrom || []).every((c) => colonnes.some((x) => x.nom === c && x.obligatoire)), suppression: f.onDelete && f.onDelete !== "no action" ? f.onDelete : undefined };
    });
    const e = {
      id: `table:${nom}`,
      type: "table",
      titre: nom,
      niveau: "repere",
      sources: [...sourceCode(nom), { chemin: instantane }],
      liens: objetsCandidats(nom),
      relations: [...relations, ...(pg ? colonnes.filter((c) => c.choix).map((c) => ({ vers: `enumeration:${(Object.values(t.columns).find((x) => x.name === c.nom) || {}).type}`, nature: "reference" })) : [])],
      details: { colonnes, liensTables, index, technique: TABLES_TECHNIQUES.has(nom) || undefined },
    };
    if (perime(nom)) {
      e.niveau = "a-confirmer";
      e.raison = `Le fichier de cette table (${code.get(nom).chemin}) a changé après le dernier instantané de la base : ${GENERER}.`;
    }
    elements.push(e);
  }
  for (const [nom] of code) {
    if (vus.has(nom)) continue;
    elements.push({ id: `table:${nom}`, type: "table", titre: nom, niveau: "a-confirmer", raison: `Table déclarée dans le code, absente du dernier instantané : ${GENERER}.`, sources: sourceCode(nom), liens: objetsCandidats(nom), details: { technique: TABLES_TECHNIQUES.has(nom) || undefined, colonnes: [] } });
  }
  return { elements, illisibles, instantane, dialecte: snap.dialect };
}

module.exports = { lireSchema, motsDuType, tablesDuCode, dernierInstantane, objetsCandidats, TABLES_TECHNIQUES };
