// Pulse – les tables de la base et leurs colonnes, pour le lecteur commun de la visite, quelle que soit la façon de les
// déclarer : SQL (fichiers .sql, migrations, et chaînes « CREATE TABLE » écrites dans le code de n'importe quel
// langage ; ALTER TABLE … ADD et DROP TABLE suivis dans l'ordre des fichiers), Prisma, Django, SQLAlchemy, Drizzle,
// Diesel (table!), SeaORM, entités JPA, TypeORM et Doctrine, EF Core (DbSet<T> d'un DbContext, colonnes lues dans la
// classe T), migrations Laravel (Schema::create), Rails (create_table) et Knex (createTable), Sequelize (define),
// Mongoose (Schema + model), GORM (struct avec gorm.Model). Colonnes : type en mots, obligatoire, clé, unique, choix
// (CHECK … IN, ENUM, CREATE TYPE … AS ENUM, enum Prisma, choices Django, enum du code), table visée par une clé
// étrangère. Une classe de modèle (Eloquent, SQLAlchemy, Django, JPA, EF, TypeORM, Sequelize, Mongoose, GORM, Prisma,
// table Drizzle) est reliée à sa table.
// Usages : chaque fichier dont une chaîne écrit (INSERT, UPDATE, DELETE) ou lit (FROM, JOIN) une table connue, ou qui
// nomme une classe de modèle : écrit si l'instruction la crée (new X, X(…), X.create, X::create, prisma.x.create…) ou
// appelle une écriture (save, add, persist, update, delete, SaveChanges…), lit sinon.
//
// Module : new Tables() ; .lire(f, langage, texte, nettoye) ; .finir(codes) (codes : [{ f, code, ligneDe }] des
// fichiers lus hors tests) → { elements, usages: { fichier: [{ table, nature, ligne }] }, modeles: [noms de classe] } ; lireSql(texte) →
// { tables, enums } (pour les essais).
"use strict";

const { fermante } = require("./structure");

/** Un type de colonne en mots de tous les jours. */
function motsDuType(type, choix) {
  if (choix && choix.length) return "choix";
  const t = String(type || "").toLowerCase();
  if (/char|text|string|citext|clob|varchar|nvarchar/.test(t)) return "texte";
  if (/bool/.test(t)) return "oui ou non";
  if (/timestamp|datetime|date|time/.test(t)) return "date";
  if (/uuid|guid/.test(t)) return "identifiant";
  if (/json/.test(t)) return "données";
  if (/blob|bytea|binary|bytes/.test(t)) return "fichier";
  if (/int|serial|numeric|decimal|real|float|double|number|money|bigint|smallint|tinyint|long|short|byte|^[iuf](8|16|32|64|128|size)$/.test(t)) return "nombre";
  return t || undefined;
}

const nu = (nom) => String(nom || "").replace(/^[`"[]|[`"\]]$/g, "").split(".").pop().replace(/^[`"[]|[`"\]]$/g, "");

/** Les morceaux d'une liste séparée par des virgules au premier niveau. */
function morceaux(texte) {
  const res = [];
  let n = 0;
  let courant = "";
  for (const c of texte) {
    if (c === "(") n++;
    else if (c === ")") n--;
    if (c === "," && n === 0) (res.push(courant), (courant = ""));
    else courant += c;
  }
  if (courant.trim()) res.push(courant);
  return res.map((x) => x.trim()).filter(Boolean);
}

const valeursEntreGuillemets = (s) => (s.match(/'((?:[^']|'')*)'/g) || []).map((v) => v.slice(1, -1).replace(/''/g, "'"));

/** Le SQL d'un texte : tables créées, modifiées, supprimées ; types énumérés. Positions rendues (pour la ligne). */
function lireSql(sqlBrut) {
  const sql = sqlBrut.replace(/--[^\n]*/g, (m) => " ".repeat(m.length)).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const tables = [];
  const enums = new Map();
  for (const m of sql.matchAll(/\bcreate\s+type\s+([\w."`]+)\s+as\s+enum\s*\(([^)]*)\)/gi)) enums.set(nu(m[1]).toLowerCase(), valeursEntreGuillemets(m[2]));
  for (const m of sql.matchAll(/\bcreate\s+(?:(?:global\s+|local\s+)?(?:temporary|temp)\s+|unlogged\s+|virtual\s+)?table\s+(?:if\s+not\s+exists\s+)?([\w."`[\]]+)\s*(?:using\s+\w+\s*)?\(/gi)) {
    const ouvre = m.index + m[0].length - 1;
    const corps = sql.slice(ouvre + 1, fermante(sql, ouvre));
    const t = { nom: nu(m[1]), position: m.index, colonnes: [], etrangeres: [] };
    const primaires = new Set();
    const uniques = new Set();
    for (const item of morceaux(corps)) {
      const contrainte = /^(?:constraint\s+[\w"`]+\s+)?(primary\s+key|foreign\s+key|unique|check|index|key|exclude)\b/i.exec(item);
      if (contrainte) {
        const sorte = contrainte[1].toLowerCase().replace(/\s+/g, " ");
        const cols = ((/\(([^)]*)\)/.exec(item) || [])[1] || "").split(",").map(nu).filter(Boolean);
        if (sorte === "primary key" && cols.length === 1) primaires.add(cols[0]);
        if (sorte === "unique" && cols.length === 1) uniques.add(cols[0]);
        if (sorte === "foreign key") {
          const vers = (/references\s+([\w."`[\]]+)/i.exec(item) || [])[1];
          if (vers) t.etrangeres.push({ colonnes: cols, vers: nu(vers), suppression: ((/on\s+delete\s+(cascade|set\s+null|restrict|set\s+default)/i.exec(item) || [])[1] || "").toLowerCase() || undefined });
        }
        if (sorte === "check") {
          const c = /\(?\s*([\w"`]+)\s+in\s*\(([^)]*)\)/i.exec(item);
          if (c) t.choixPlus = { ...(t.choixPlus || {}), [nu(c[1])]: valeursEntreGuillemets(c[2]) };
        }
        continue;
      }
      const col = /^([\w"`[\]]+)\s+([\w]+(?:\s*\([^)]*\))?(?:\s+varying(?:\s*\(\d+\))?)?(?:\s*\[\])?)(.*)$/is.exec(item);
      if (!col) continue;
      const nom = nu(col[1]);
      const reste = col[3] || "";
      const enumMy = /^enum\s*\(/i.test(col[2]) ? valeursEntreGuillemets(col[2]) : null;
      const check = /\bcheck\s*\(\s*[\w"`]*\s*in\s*\(([^)]*)\)/i.exec(reste);
      const vers = (/\breferences\s+([\w."`[\]]+)/i.exec(reste) || [])[1];
      t.colonnes.push({
        nom,
        typeBrut: col[2].replace(/\s+/g, " "),
        choix: enumMy || (check ? valeursEntreGuillemets(check[1]) : null),
        obligatoire: /\bnot\s+null\b/i.test(reste) || /\bprimary\s+key\b/i.test(reste),
        cle: /\bprimary\s+key\b/i.test(reste),
        unique: /\bunique\b/i.test(reste),
        vers: vers ? nu(vers) : undefined,
      });
    }
    for (const c of t.colonnes) {
      if (primaires.has(c.nom)) (c.cle = true), (c.obligatoire = true);
      if (uniques.has(c.nom)) c.unique = true;
      if (t.choixPlus && t.choixPlus[c.nom]) c.choix = t.choixPlus[c.nom];
      if (!c.choix && enums.has(nu(c.typeBrut).toLowerCase())) c.choix = enums.get(nu(c.typeBrut).toLowerCase());
    }
    for (const e of t.etrangeres) for (const c of t.colonnes) if (e.colonnes.length === 1 && e.colonnes[0] === c.nom) c.vers = e.vers;
    tables.push(t);
  }
  const modifications = [];
  for (const m of sql.matchAll(/\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?([\w."`[\]]+)\s+add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?([\w"`[\]]+)\s+([\w]+(?:\s*\([^)]*\))?)([^;,]*)/gi)) {
    modifications.push({ table: nu(m[1]), colonne: { nom: nu(m[2]), typeBrut: m[3], obligatoire: /\bnot\s+null\b/i.test(m[4]), vers: ((/\breferences\s+([\w."`[\]]+)/i.exec(m[4]) || [])[1] && nu(/\breferences\s+([\w."`[\]]+)/i.exec(m[4])[1])) || undefined, choix: enums.get(nu(m[3]).toLowerCase()) || null }, position: m.index });
  }
  const supprimees = [...sql.matchAll(/\bdrop\s+table\s+(?:if\s+exists\s+)?([\w."`[\]]+)/gi)].map((m) => nu(m[1]));
  return { tables, enums, modifications, supprimees };
}

/** « Article » → « articles » ; « Category » → « categories » ; « LigneCommande » → « ligne_commandes ». */
function pluriel(nom) {
  const s = String(nom).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  if (/[^aeiou]y$/.test(s)) return s.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh)$/.test(s)) return s + "es";
  return s + "s";
}

// Une instruction qui écrit : création (new X, X(…), X.create, X::create, X.objects.create) ou appel d'écriture.
const ECRITURE = /\b(?:save\w*|saveAll|create\w*|insert\w*|update\w*|upsert|delete\w*|destroy|remove\w*|persist|merge|add|Add|AddRange|Remove\w*|Update\w*|Insert\w*|Delete\w*|SaveChanges\w*|commit|bulk_create|increment|decrement|flush|put|store|execute)\s*\(/;

/** Les champs d'un corps de classe (Java, C#, Kotlin, TypeScript, PHP) : { nom, type, attributs }. */
function champsDeClasse(corpsTexte, langage) {
  const res = [];
  const vus = new Set();
  const ajouter = (nom, type, attributs, pos) => {
    if (!nom || vus.has(nom) || /^(static|final|const|readonly|override|abstract)$/.test(nom)) return;
    vus.add(nom);
    res.push({ nom, type: (type || "").trim(), attributs, pos });
  };
  const attributsAvant = (pos) => {
    const avant = corpsTexte.slice(Math.max(0, pos - 400), pos);
    const coupe = Math.max(avant.lastIndexOf(";"), avant.lastIndexOf("}"), avant.lastIndexOf("{"));
    return avant.slice(coupe + 1);
  };
  if (langage === "csharp") {
    for (const m of corpsTexte.matchAll(/(?:^|[;{}\]\n])\s*public\s+(?:virtual\s+|required\s+)*([\w<>?,.[\]]+)\s+(\w+)\s*\{\s*get;/g)) ajouter(m[2], m[1], attributsAvant(m.index + m[0].indexOf("public")), m.index);
  } else if (langage === "php") {
    for (const m of corpsTexte.matchAll(/(?:private|protected|public)\s+(?:readonly\s+)?(\??[\w\\]+)?\s*\$(\w+)\s*[;=]/g)) ajouter(m[2], m[1], attributsAvant(m.index), m.index);
  } else if (langage === "kotlin") {
    for (const m of corpsTexte.matchAll(/\b(?:val|var)\s+(\w+)\s*:\s*([\w<>?.,\s]+?)\s*(?:=|,|\)|\n)/g)) ajouter(m[1], m[2], attributsAvant(m.index), m.index);
  } else if (langage === "typescript" || langage === "javascript") {
    for (const m of corpsTexte.matchAll(/(?:^|[;{}\n])\s*(?:(?:public|private|protected|readonly)\s+)*(\w+)\s*[!?]?\s*:\s*([\w<>[\]|\s.]+?)\s*[;=\n]/g)) ajouter(m[1], m[2], attributsAvant(m.index + m[0].indexOf(m[1])), m.index);
  } else {
    for (const m of corpsTexte.matchAll(/(?:^|[;{}\n])\s*(?:@[\w.]+(?:\([^)]*\))?\s*)*(?:(?:private|protected|public)\s+)(?!static\b|final\s+static\b)(?:final\s+)?([\w<>?,.[\]\s]+?)\s+(\w+)\s*(?:=[^;]*)?;/g)) ajouter(m[2], m[1], attributsAvant(m.index + m[0].search(/(?:private|protected|public)/)), m.index);
  }
  return res;
}

class Tables {
  constructor() {
    this.tables = new Map(); // nom → { nom, colonnes, sources, enum? }
    this.enums = new Map();
    this.usagesBruts = []; // { fichier, table, nature, ligne }
    this.modeles = new Map(); // nom de classe (ou variable Drizzle, modèle Prisma) → nom de table
    this.enumsCode = new Map(); // enum du code : nom → valeurs
    this.classesCode = new Map(); // nom de classe → { langage, corps } (colonnes EF Core et JPA lues à la fin)
    this.entitesDifferees = []; // { table, classe, source, langage } : colonnes à lire dans la classe
    this.accesPrisma = []; // { fichier, modele, nature, ligne }
    this.modelesPrisma = new Map(); // modèle Prisma en minuscules → table
  }

  modele(classe, table) {
    if (classe && table && !this.modeles.has(classe)) this.modeles.set(classe, table);
  }

  noter(nom, colonnes, source) {
    const cle = nom.toLowerCase();
    const t = this.tables.get(cle) || { nom, colonnes: [], sources: [] };
    for (const c of colonnes) {
      const i = t.colonnes.findIndex((x) => x.nom === c.nom);
      if (i >= 0) t.colonnes[i] = { ...t.colonnes[i], ...c };
      else t.colonnes.push(c);
    }
    if (source && !t.sources.some((s) => s.chemin === source.chemin && s.ligne === source.ligne)) t.sources.push(source);
    this.tables.set(cle, t);
  }

  sql(f, texte, ligneDe, decalage = 0) {
    const r = lireSql(texte);
    for (const [nom, valeurs] of r.enums) this.enums.set(nom, valeurs);
    for (const t of r.tables) this.noter(t.nom, t.colonnes, { chemin: f, ligne: ligneDe(decalage + t.position) });
    for (const m of r.modifications) if (this.tables.has(m.table.toLowerCase())) this.noter(m.table, [m.colonne], null);
    for (const nom of r.supprimees) this.tables.delete(nom.toLowerCase());
  }

  lire(f, l, texte, n) {
    const ligneDe = n.ligneDe;
    if (l.id === "sql") return this.sql(f, texte, ligneDe);
    if (l.id === "prisma") return this.prisma(f, texte, ligneDe);
    for (const s of n.chaines) {
      if (/\bcreate\s+(?:\w+\s+)?table\b/i.test(s.valeur)) this.sql(f, s.valeur, (p) => s.ligne + (s.valeur.slice(0, p).match(/\n/g) || []).length);
      if (s.valeur.length > 6 && s.valeur.length < 5000) {
        for (const m of s.valeur.matchAll(/\b(insert\s+(?:or\s+\w+\s+)?into|replace\s+into|update|delete\s+from|from|join)\s+[`"[]?(\w+)/gi)) {
          const verbe = m[1].toLowerCase();
          this.usagesBruts.push({ fichier: f, table: m[2], nature: /^(insert|replace|update|delete)/.test(verbe) ? "ecrit" : "lit", ligne: s.ligne + (s.valeur.slice(0, m.index).match(/\n/g) || []).length });
        }
      }
    }
    const code = n.code;
    if (l.id === "python") {
      for (const m of code.matchAll(/^class\s+(\w+)\s*\(\s*(?:models\.)?Model\s*\)\s*:/gm)) {
        const bloc = code.slice(m.index, (code.slice(m.index + 1).search(/^\S/m) + m.index + 1) || code.length);
        const colonnes = [];
        for (const c of bloc.matchAll(/^\s+(\w+)\s*=\s*(?:models\.)?(\w+Field|ForeignKey|OneToOneField|ManyToManyField)\s*\(([^)]*)/gm)) {
          const vers = /ForeignKey|OneToOne/.test(c[2]) ? (/^\s*["']?([\w.]+)/.exec(texte.slice(m.index + c.index + c[0].length - c[3].length, m.index + c.index + c[0].length)) || [])[1] : undefined;
          colonnes.push({ nom: c[1], typeBrut: c[2], obligatoire: !/null\s*=\s*True/.test(texte.slice(m.index + c.index, m.index + c.index + c[0].length)), vers: vers && vers.split(".").pop() });
        }
        this.noter(m[1], colonnes, { chemin: f, ligne: ligneDe(m.index) });
        this.modele(m[1], m[1]);
      }
      for (const m of texte.matchAll(/__tablename__\s*=\s*["'](\w+)["']/g)) {
        if (n.code[m.index] !== "_") continue;
        const debut = n.code.lastIndexOf("\nclass ", m.index);
        const fin = n.code.slice(m.index).search(/\n(?=\S)/);
        const bloc = texte.slice(debut < 0 ? 0 : debut, fin < 0 ? texte.length : m.index + fin);
        const colonnes = [];
        for (const c of bloc.matchAll(/^\s+(\w+)\s*(?::\s*Mapped\[([^\]]*)\])?\s*=\s*(?:sa\.|db\.)?(?:Column|mapped_column)\(/gm)) {
          const ouvre = c.index + c[0].length - 1;
          const args = bloc.slice(ouvre + 1, fermante(bloc, ouvre));
          // Enum("a", "b", name="…") : les valeurs écrites ; Enum(Statut) : l'enum du code, lu à la fin.
          const enumArgs = (/\bEnum\s*\(([^)]*)\)/.exec(args) || [])[1];
          const choix = enumArgs ? enumArgs.split(",").map((x) => (/^\s*["']([^"']+)["']\s*$/.exec(x) || [])[1]).filter(Boolean) : [];
          colonnes.push({ nom: c[1], typeBrut: (/^\s*(?:sa\.|db\.)?(\w+)/.exec(args) || [])[1] || c[2], choix: choix.length ? choix : undefined, enumNom: enumArgs && !choix.length ? (/^\s*(\w+)/.exec(enumArgs) || [])[1] : undefined, obligatoire: /nullable\s*=\s*False|primary_key\s*=\s*True/.test(args) || (!!c[2] && !/Optional|None/.test(c[2])), cle: /primary_key\s*=\s*True/.test(args) || undefined, unique: /unique\s*=\s*True/.test(args) || undefined, vers: ((/ForeignKey\(\s*["'](\w+)\./.exec(args) || [])[1]) || undefined });
        }
        this.noter(m[1], colonnes, { chemin: f, ligne: ligneDe(m.index) });
        const classe = (/class\s+(\w+)/.exec(bloc) || [])[1];
        this.modele(classe, m[1]);
      }
    }
    if (["typescript", "javascript"].includes(l.id)) {
      for (const m of texte.matchAll(/\b(?:pg|mysql|sqlite)Table\s*\(\s*["'`](\w+)["'`]\s*,\s*\{/g)) {
        if (n.code[m.index] !== texte[m.index]) continue;
        const ouvre = m.index + m[0].length - 1;
        const corps = texte.slice(ouvre + 1, fermante(n.code, ouvre));
        const colonnes = [...corps.matchAll(/(?:^|[,{]\s*|\n\s*)(\w+)\s*:\s*(\w+)\s*\(([^\n]*)/g)].map((c) => ({ nom: c[1], typeBrut: c[2], obligatoire: /\.notNull\(\)|\.primaryKey\(\)/.test(c[3]), cle: /\.primaryKey\(\)/.test(c[3]) || undefined, unique: /\.unique\(\)/.test(c[3]) || undefined, choix: (/enum\s*:\s*\[([^\]]*)\]/.exec(c[3]) || [])[1] ? (/enum\s*:\s*\[([^\]]*)\]/.exec(c[3])[1].match(/["'`]([^"'`]+)["'`]/g) || []).map((v) => v.slice(1, -1)) : undefined }));
        this.noter(m[1], colonnes, { chemin: f, ligne: ligneDe(m.index) });
        const variable = /(?:const|let|var)\s+(\w+)\s*=\s*$/.exec(texte.slice(Math.max(0, m.index - 80), m.index));
        if (variable) this.modele(variable[1], m[1]);
      }
      // Knex : createTable("x", (t) => { t.string("nom").notNullable(); t.enu("statut", ["a", "b"]) }).
      for (const m of texte.matchAll(/\bcreateTable(?:IfNotExists)?\s*\(\s*["'`](\w+)["'`]\s*,\s*(?:async\s+)?(?:function\s*)?\(?\s*(\w+)\s*\)?\s*(?:=>)?\s*\{/g)) {
        if (n.code[m.index] !== texte[m.index]) continue;
        const ouvre = m.index + m[0].length - 1;
        const corps = texte.slice(ouvre + 1, fermante(n.code, ouvre));
        const colonnes = [];
        for (const c of corps.matchAll(new RegExp(`\\b${m[2]}\\s*\\.\\s*(\\w+)\\s*\\(\\s*["'\`](\\w+)["'\`]([^;\\n]*)`, "g"))) {
          const [, type, nom, suite] = c;
          if (/^(index|unique|primary|foreign|dropColumn|renameColumn)$/.test(type)) continue;
          colonnes.push({ nom, typeBrut: type, obligatoire: /notNullable\(\)/.test(suite) || /^(increments|bigIncrements)$/.test(type), cle: /^(increments|bigIncrements)$/.test(type) || /\.primary\(\)/.test(suite) || undefined, unique: /\.unique\(\)/.test(suite) || undefined, choix: /^(enu|enum)$/.test(type) ? (suite.match(/["'`]([^"'`]+)["'`]/g) || []).map((v) => v.slice(1, -1)) : undefined, vers: (/\.inTable\(\s*["'`](\w+)/.exec(suite) || /\.references\(\s*["'`](\w+)\./.exec(suite) || [])[1] });
        }
        this.noter(m[1], colonnes, { chemin: f, ligne: ligneDe(m.index) });
      }
      // Sequelize : sequelize.define("X", { nom: { type: DataTypes.STRING, allowNull: false } }) ; X.init({…}, { tableName }).
      for (const m of texte.matchAll(/\b(?:(\w+)\s*=\s*)?\w+\.define\s*\(\s*["'`](\w+)["'`]\s*,\s*\{|\b(\w+)\.init\s*\(\s*\{/g)) {
        if (n.code[m.index] !== texte[m.index]) continue;
        const ouvre = m.index + m[0].length - 1;
        const fin = fermante(n.code, ouvre);
        const corps = texte.slice(ouvre + 1, fin);
        if (!/DataTypes\.|Sequelize\.\w+/.test(corps)) continue;
        const options = texte.slice(fin, fin + 300);
        const modele = m[2] || m[3];
        const table = (/tableName\s*:\s*["'`](\w+)/.exec(options) || [])[1] || pluriel(modele);
        const colonnes = [...corps.matchAll(/(?:^|[,{]\s*|\n\s*)(\w+)\s*:\s*(?:\{([^{}]*)\}|((?:DataTypes|Sequelize)\.\w+))/g)].map((c) => {
          const def = c[2] || c[3];
          return { nom: c[1], typeBrut: (/(?:DataTypes|Sequelize)\.(\w+)/.exec(def) || [])[1], obligatoire: /allowNull\s*:\s*false|primaryKey\s*:\s*true/.test(def), cle: /primaryKey\s*:\s*true/.test(def) || undefined, unique: /unique\s*:\s*true/.test(def) || undefined, choix: /ENUM\s*\(([^)]*)\)/.test(def) ? (/ENUM\s*\(([^)]*)\)/.exec(def)[1].match(/["'`]([^"'`]+)["'`]/g) || []).map((v) => v.slice(1, -1)) : undefined };
        });
        this.noter(table, colonnes, { chemin: f, ligne: ligneDe(m.index) });
        this.modele(modele, table);
        if (m[1]) this.modele(m[1], table);
      }
      // Mongoose : const s = new Schema({ nom: { type: String, required: true, enum: […] } }) ; model("X", s).
      const schemas = new Map();
      for (const m of texte.matchAll(/\b(\w+)\s*=\s*new\s+(?:mongoose\.)?Schema\s*(?:<[^>]*>)?\s*\(\s*\{/g)) {
        if (n.code[m.index] !== texte[m.index]) continue;
        const ouvre = m.index + m[0].length - 1;
        const corps = texte.slice(ouvre + 1, fermante(n.code, ouvre));
        schemas.set(m[1], { position: m.index, colonnes: [...corps.matchAll(/(?:^|[,{]\s*|\n\s*)(\w+)\s*:\s*(?:\{([^{}]*)\}|(\[?\w+\]?))/g)].filter((c) => !/^(type|required|enum|default|ref|unique)$/.test(c[1])).map((c) => {
          const def = c[2] || c[3];
          return { nom: c[1], typeBrut: (/type\s*:\s*\[?\s*(\w+)/.exec(def) || [])[1] || def.replace(/[[\]]/g, ""), obligatoire: /required\s*:\s*true/.test(def), unique: /unique\s*:\s*true/.test(def) || undefined, choix: /enum\s*:\s*\[([^\]]*)\]/.test(def) ? (/enum\s*:\s*\[([^\]]*)\]/.exec(def)[1].match(/["'`]([^"'`]+)["'`]/g) || []).map((v) => v.slice(1, -1)) : undefined, vers: (/ref\s*:\s*["'`](\w+)/.exec(def) || [])[1] ? pluriel((/ref\s*:\s*["'`](\w+)/.exec(def) || [])[1]) : undefined };
        }) });
      }
      for (const m of texte.matchAll(/\b(?:(\w+)\s*=\s*)?(?:mongoose\.)?model\s*(?:<[^>]*>)?\s*\(\s*["'`](\w+)["'`]\s*,\s*(\w+)/g)) {
        const schema = schemas.get(m[3]);
        if (!schema) continue;
        const table = pluriel(m[2]);
        this.noter(table, [{ nom: "_id", typeBrut: "ObjectId", obligatoire: true, cle: true }, ...schema.colonnes], { chemin: f, ligne: ligneDe(schema.position) });
        this.modele(m[2], table);
        if (m[1]) this.modele(m[1], table);
      }
      // Prisma : prisma.ticket.create(…) écrit la table du modèle Ticket ; findMany… la lit.
      for (const m of code.matchAll(/\b(?:prisma|db|client|tx)\s*\.\s*(\w+)\s*\.\s*(\w+)\s*\(/g)) {
        if (/^(\$|_)/.test(m[1])) continue;
        this.accesPrisma.push({ fichier: f, modele: m[1], nature: /^(create|update|upsert|delete)/.test(m[2]) ? "ecrit" : "lit", ligne: ligneDe(m.index) });
      }
    }
    if (l.id === "php") {
      // Migrations Laravel : Schema::create('x', function (Blueprint $table) { $table->string('nom'); … }).
      for (const m of texte.matchAll(/Schema::(create|table)\s*\(\s*['"](\w+)['"]\s*,\s*(?:static\s+)?(?:function|fn)\s*\([^)]*\)\s*(?:use\s*\([^)]*\)\s*)?(?:=>\s*)?\{/g)) {
        if (n.code[m.index] !== "S") continue;
        const ouvre = m.index + m[0].length - 1;
        const corps = texte.slice(ouvre + 1, fermante(n.code, ouvre));
        const colonnes = [];
        for (const c of corps.matchAll(/\$\w+->(\w+)\(\s*(?:['"](\w+)['"])?([^;]*);/g)) {
          const [, type, nomEcrit, suite] = c;
          if (/^(index|unique|primary|foreign|dropColumn|renameColumn|dropForeign|engine|charset|collation|comment)$/.test(type) && !nomEcrit) continue;
          if (/^(timestamps|timestampsTz|softDeletes|rememberToken)$/.test(type)) {
            if (type.startsWith("timestamps")) colonnes.push({ nom: "created_at", typeBrut: "timestamp" }, { nom: "updated_at", typeBrut: "timestamp" });
            if (type === "softDeletes") colonnes.push({ nom: "deleted_at", typeBrut: "timestamp" });
            continue;
          }
          const nom = nomEcrit || (type === "id" ? "id" : null);
          if (!nom || /^(index|unique|primary|foreign)$/.test(type)) continue;
          const vers = (/constrained\(\s*['"](\w+)['"]/.exec(suite) || [])[1] || (/->on\(\s*['"](\w+)['"]/.exec(suite) || [])[1] || (/^foreignId|^foreignIdFor/.test(type) && /constrained\(\s*\)/.test(suite) ? pluriel(nom.replace(/_id$/, "")) : undefined);
          colonnes.push({ nom, typeBrut: type, obligatoire: !/->nullable\(/.test(suite), cle: type === "id" || /^(increments|bigIncrements|uuid)$/.test(type) && /primary/.test(suite) || undefined, unique: /->unique\(/.test(suite) || undefined, choix: /^(enum|set)$/.test(type) ? (((/\[([^\]]*)\]/.exec(suite) || [])[1] || "").match(/['"]([^'"]+)['"]/g) || []).map((v) => v.slice(1, -1)) : undefined, vers });
        }
        if (m[1] === "create") this.noter(m[2], colonnes, { chemin: f, ligne: ligneDe(m.index) });
        else if (this.tables.has(m[2].toLowerCase())) this.noter(m[2], colonnes, null);
      }
      for (const m of texte.matchAll(/Schema::drop(?:IfExists)?\s*\(\s*['"](\w+)['"]/g)) if (n.code[m.index] === "S" && !/function\s+down\b[\s\S]*$/.test(code.slice(0, m.index))) this.tables.delete(m[1].toLowerCase());
      // Modèles Eloquent (table : $table ou le pluriel du nom) ; entités Doctrine.
      for (const m of code.matchAll(/\bclass\s+(\w+)\s+extends\s+(?:\\?[\w\\]*\\)?(?:Model|Authenticatable|Pivot)\b/g)) this.modele(m[1], (/protected\s+\$table\s*=\s*['"](\w+)['"]/.exec(texte) || [])[1] || pluriel(m[1]));
      for (const m of texte.matchAll(/(?:#\[ORM\\Entity|@ORM\\Entity)[\s\S]{0,400}?\bclass\s+(\w+)/g)) {
        const table = (/(?:#\[ORM\\Table|@ORM\\Table)\s*\(\s*(?:name\s*[:=]\s*)?['"](\w+)['"]/.exec(m[0]) || [])[1] || pluriel(m[1]);
        const debut = code.indexOf("{", m.index + m[0].length);
        const corps = debut < 0 ? "" : texte.slice(debut, fermante(code, debut));
        const colonnes = champsDeClasse(corps, "php").filter((c) => /ORM\\(Column|Id|ManyToOne|JoinColumn)/.test(c.attributs)).map((c) => ({ nom: /ManyToOne/.test(c.attributs) ? `${c.nom}_id` : c.nom, typeBrut: (/type\s*[:=]\s*['"](\w+)/.exec(c.attributs) || [])[1] || c.type.replace(/^\?/, ""), obligatoire: !/nullable\s*[:=]\s*true/.test(c.attributs) && !c.type.startsWith("?"), cle: /ORM\\Id/.test(c.attributs) || undefined, vers: /ManyToOne/.test(c.attributs) ? pluriel(c.type.replace(/^\?/, "").split("\\").pop()) : undefined }));
        this.noter(table, colonnes, { chemin: f, ligne: ligneDe(m.index) });
        this.modele(m[1], table);
      }
    }
    if (l.id === "ruby") {
      // Rails : create_table :x do |t| t.string :nom, null: false … end (schema.rb et migrations) ; modèles ApplicationRecord.
      for (const m of texte.matchAll(/^([ \t]*)create_table\s+[:"'](\w+)["']?([^\n]*)\bdo\s*\|(\w+)\|/gm)) {
        if (n.code[m.index + m[1].length] !== "c") continue;
        const fin = texte.slice(m.index).search(new RegExp(`\\n${m[1]}end\\b`));
        const corps = texte.slice(m.index, fin < 0 ? texte.length : m.index + fin);
        const colonnes = /id:\s*false/.test(m[3]) ? [] : [{ nom: "id", typeBrut: "integer", obligatoire: true, cle: true }];
        for (const c of corps.matchAll(new RegExp(`\\b${m[4]}\\.(\\w+)\\s+[:"'](\\w+)["']?([^\\n]*)`, "g"))) {
          const [, type, nom, suite] = c;
          if (/^(index)$/.test(type)) continue;
          if (/^(references|belongs_to)$/.test(type)) colonnes.push({ nom: `${nom}_id`, typeBrut: "integer", obligatoire: !/null:\s*true|optional:\s*true/.test(suite), vers: pluriel(nom) });
          else colonnes.push({ nom, typeBrut: type, obligatoire: /null:\s*false/.test(suite), unique: undefined });
        }
        if (/\b\w+\.timestamps\b/.test(corps)) colonnes.push({ nom: "created_at", typeBrut: "datetime", obligatoire: true }, { nom: "updated_at", typeBrut: "datetime", obligatoire: true });
        this.noter(m[2], colonnes, { chemin: f, ligne: ligneDe(m.index) });
      }
      for (const m of code.matchAll(/\bclass\s+(\w+)\s*<\s*(?:ApplicationRecord|ActiveRecord::Base)\b/g)) this.modele(m[1], (/self\.table_name\s*=\s*["'](\w+)["']/.exec(texte) || [])[1] || pluriel(m[1]));
    }
    if (l.id === "go") {
      // GORM : type X struct { gorm.Model ; Nom string `gorm:"not null"` }.
      for (const m of code.matchAll(/\btype\s+(\w+)\s+struct\s*\{/g)) {
        const ouvre = m.index + m[0].length - 1;
        const corps = texte.slice(ouvre + 1, fermante(code, ouvre));
        if (!/\bgorm\.Model\b|`[^`]*gorm:"/.test(corps)) continue;
        const table = (new RegExp(`func\\s*\\(\\s*\\w*\\s*\\*?${m[1]}\\s*\\)\\s*TableName\\s*\\(\\s*\\)\\s*string\\s*\\{\\s*return\\s*"(\\w+)"`).exec(texte) || [])[1] || pluriel(m[1]);
        const colonnes = /\bgorm\.Model\b/.test(corps) ? [{ nom: "id", typeBrut: "uint", obligatoire: true, cle: true }] : [];
        for (const c of corps.matchAll(/^\s*([A-Z]\w*)\s+([\w.*[\]]+)\s*(`[^`]*`)?/gm)) {
          if (c[1] === "Model" || /^\[\]/.test(c[2])) continue;
          const tag = c[3] || "";
          const nom = (/column:(\w+)/.exec(tag) || [])[1] || c[1].replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/ID$/, "_id").toLowerCase().replace(/__/g, "_");
          colonnes.push({ nom, typeBrut: c[2].replace(/^\*/, ""), obligatoire: /not null/.test(tag) || (!c[2].startsWith("*") && /^(int|uint|string|bool|float)/.test(c[2])), cle: /primaryKey/.test(tag) || undefined, unique: /unique/.test(tag) || undefined });
        }
        this.noter(table, colonnes, { chemin: f, ligne: ligneDe(m.index) });
        this.modele(m[1], table);
      }
    }
    if (["java", "kotlin", "typescript", "csharp", "php", "dart", "swift", "python"].includes(l.id)) {
      // Les enums du code, pour les colonnes qui en prennent le type (JPA, EF Core, SQLAlchemy Enum(Statut)).
      for (const m of code.matchAll(/\benum\s+(?:class\s+)?(\w+)\s*(?::\s*[\w.]+\s*)?\{([^}]*)\}/g)) this.enumsCode.set(m[1], m[2].split(/[,;\n]/).map((x) => x.trim().replace(/\s*[=(].*$/, "").replace(/^case\s+/, "")).filter((x) => /^\w+$/.test(x)));
      if (l.id === "python") for (const m of code.matchAll(/^class\s+(\w+)\s*\([^)]*\bEnum\b[^)]*\)\s*:/gm)) {
        const bloc = texte.slice(m.index, (code.slice(m.index + 1).search(/^\S/m) + m.index + 1) || texte.length);
        this.enumsCode.set(m[1], [...bloc.matchAll(/^\s+\w+\s*=\s*["']([^"']+)["']/gm)].map((x) => x[1]));
      }
    }
    if (l.id === "csharp") {
      // EF Core : DbSet<T> Nom dans un DbContext ; les colonnes viennent de la classe T (lue à la fin).
      for (const m of code.matchAll(/\bclass\s+(\w+)\s*(?:\([^)]*\))?\s*(?::\s*([^{]+))?\{/g)) {
        const ouvre = m.index + m[0].length - 1;
        this.classesCode.set(m[1], { langage: "csharp", corps: texte.slice(ouvre + 1, fermante(code, ouvre)), chemin: f, ligne: ligneDe(m.index) });
      }
      for (const m of code.matchAll(/\bDbSet\s*<\s*(\w+)\s*>\s+(\w+)/g)) {
        const table = (new RegExp(`Entity<${m[1]}>\\s*\\(\\s*\\)[^;]*?ToTable\\(\\s*"(\\w+)"`).exec(texte) || [])[1] || m[2];
        this.entitesDifferees.push({ table, classe: m[1], source: { chemin: f, ligne: ligneDe(m.index) }, langage: "csharp" });
        this.modele(m[1], table);
        this.modele(m[2], table);
      }
    }
    if (l.id === "rust") {
      for (const m of code.matchAll(/\btable!\s*\{\s*(\w+)\s*(?:\([^)]*\))?\s*\{/g)) {
        const ouvre = m.index + m[0].length - 1;
        const colonnes = [...code.slice(ouvre + 1, fermante(code, ouvre)).matchAll(/(\w+)\s*->\s*([\w<>]+)/g)].map((c) => ({ nom: c[1], typeBrut: c[2], obligatoire: !/^Nullable/.test(c[2]) }));
        this.noter(m[1], colonnes, { chemin: f, ligne: ligneDe(m.index) });
      }
    }
    if (l.id === "rust") {
      // SeaORM : #[sea_orm(table_name = "x")] sur la structure Model.
      for (const m of texte.matchAll(/#\[sea_orm\(\s*table_name\s*=\s*"(\w+)"[^\]]*\]\s*pub\s+struct\s+\w+\s*\{/g)) {
        if (n.code[m.index] !== "#") continue;
        const ouvre = m.index + m[0].length - 1;
        const corps = texte.slice(ouvre + 1, fermante(code, ouvre));
        this.noter(m[1], [...corps.matchAll(/(#\[sea_orm\([^\]]*\)\]\s*)?pub\s+(\w+)\s*:\s*([\w<>:]+)/g)].map((c) => ({ nom: c[2], typeBrut: c[3].replace(/^Option<(.*)>$/, "$1"), obligatoire: !/^Option</.test(c[3]), cle: /primary_key/.test(c[1] || "") || undefined, unique: /unique/.test(c[1] || "") || undefined })), { chemin: f, ligne: ligneDe(m.index) });
      }
    }
    if (["java", "kotlin", "typescript", "csharp"].includes(l.id)) {
      // Entités JPA, TypeORM : colonnes lues à la fin (le type d'une colonne peut être un enum d'un autre fichier).
      for (const m of texte.matchAll(/@Entity\s*(?:\(\s*(?:name\s*=\s*|\{\s*name\s*:\s*)?["'](\w+)["'][^)]*\))?[\s\S]{0,300}?\bclass\s+(\w+)/g)) {
        if (n.code[m.index] !== "@") continue;
        const nomTable = (/@Table\s*\(\s*(?:name\s*=\s*)?"(\w+)"/.exec(texte.slice(m.index, m.index + m[0].length)) || [])[1] || m[1] || m[2];
        const debut = n.code.indexOf(l.id === "kotlin" ? "(" : "{", m.index + m[0].length);
        const corps = debut < 0 ? "" : texte.slice(debut + 1, fermante(n.code, debut));
        this.classesCode.set(m[2], { langage: l.id, corps, chemin: f, ligne: ligneDe(m.index) });
        this.entitesDifferees.push({ table: nomTable, classe: m[2], source: { chemin: f, ligne: ligneDe(m.index) }, langage: l.id, annotations: true });
        this.modele(m[2], nomTable);
      }
    }
    return undefined;
  }

  prisma(f, texte, ligneDe) {
    const enums = new Map();
    for (const m of texte.matchAll(/^enum\s+(\w+)\s*\{([^}]*)\}/gm)) enums.set(m[1], m[2].split(/\s+/).filter((x) => /^\w+$/.test(x)));
    for (const m of texte.matchAll(/^model\s+(\w+)\s*\{([^}]*)\}/gm)) {
      const nomTable = (/@@map\(\s*"(\w+)"\s*\)/.exec(m[2]) || [])[1] || m[1];
      const colonnes = [];
      for (const c of m[2].matchAll(/^\s*(\w+)\s+(\w+)(\[\])?(\?)?([^\n]*)/gm)) {
        if (c[1].startsWith("@@")) continue;
        const relation = /@relation\(/.test(c[5]);
        if (c[3] || (relation && !/fields:/.test(c[5]))) continue;
        if (relation) {
          const champ = (/fields:\s*\[(\w+)\]/.exec(c[5]) || [])[1];
          const col = colonnes.find((x) => x.nom === champ);
          if (col) col.vers = c[2];
          continue;
        }
        colonnes.push({ nom: c[1], typeBrut: c[2], obligatoire: !c[4], cle: /@id\b/.test(c[5]) || undefined, unique: /@unique\b/.test(c[5]) || undefined, choix: enums.get(c[2]) || undefined });
      }
      this.noter(nomTable, colonnes, { chemin: f, ligne: ligneDe(m.index) });
      this.modelesPrisma.set(m[1].toLowerCase(), nomTable);
    }
  }

  /** Les colonnes d'une entité JPA, TypeORM ou EF Core, lues dans sa classe. */
  colonnesEntite(e) {
    const c = this.classesCode.get(e.classe);
    if (!c) return [];
    const res = [];
    for (const champ of champsDeClasse(c.corps, c.langage)) {
      const a = champ.attributs || "";
      const type = champ.type.replace(/\s+/g, "").replace(/^(?:final|readonly)/, "");
      const base = type.replace(/[?!]$/, "").replace(/^Optional<(.*)>$/, "$1");
      if (/@(Transient|OneToMany|ManyToMany)\b|\[NotMapped\]/.test(a) || /^(?:I?Collection|I?List|List|Set|HashSet|IEnumerable|ICollection)</.test(base) || /\[\]$/.test(base)) continue;
      if (e.langage === "typescript" && !/@(Column|PrimaryGeneratedColumn|PrimaryColumn|ManyToOne|CreateDateColumn|UpdateDateColumn)\b/.test(a)) continue;
      const versModele = this.modeles.get(base);
      if (e.langage === "csharp" && versModele) continue; // propriété de navigation : la clé XId est déclarée à côté
      const plusieursVersUn = /@(ManyToOne|OneToOne)\b/.test(a);
      const nomColonne = (/@(?:Column|JoinColumn)\s*\([^)]*\bname\s*[=:]\s*["'](\w+)["']/.exec(a) || [])[1] || (plusieursVersUn ? `${champ.nom}_id` : champ.nom);
      const choix = this.enumsCode.get(base);
      const fk = e.langage === "csharp" && /^(\w+)Id$/.exec(champ.nom);
      res.push({
        nom: nomColonne,
        typeBrut: choix ? "enum" : base,
        choix,
        cle: /@(Id|PrimaryGeneratedColumn|PrimaryColumn)\b|\[Key\]/.test(a) || /^(id|Id|ID)$/.test(champ.nom) || champ.nom === `${e.classe}Id` || undefined,
        obligatoire: /nullable\s*[=:]\s*false|optional\s*[=:]\s*false|@Id\b|@NotNull|@NotBlank|@NotEmpty|\[Required\]|\brequired\b/.test(a) || /^(int|long|short|byte|double|float|boolean|bool|decimal|char|Guid|DateTime)$/.test(base) || (e.langage === "csharp" && !type.endsWith("?") && !/^string$/i.test(base)),
        unique: /unique\s*[=:]\s*true/.test(a) || undefined,
        vers: plusieursVersUn && versModele ? versModele : fk && this.modeles.get(fk[1]) ? this.modeles.get(fk[1]) : undefined,
      });
    }
    return res;
  }

  /** Les usages d'une table par le nom de sa classe de modèle, instruction par instruction. */
  usagesParModele(codes, ajouterUsage) {
    const noms = [...this.modeles.keys()].filter((x) => /^[A-Z]\w{2,}$/.test(x) && this.tables.has(this.modeles.get(x).toLowerCase()));
    if (!noms.length) return;
    const re = new RegExp(`(?<![\\w$])(${noms.sort((a, b) => b.length - a.length).join("|")})\\b`, "g");
    for (const { f, code, ligneDe } of codes) {
      const parPointVirgule = (code.match(/;/g) || []).length * 8 > (code.match(/\n/g) || []).length;
      for (const m of code.matchAll(re)) {
        if (/\b(?:class|struct|interface|enum|record|type)\s+$/.test(code.slice(Math.max(0, m.index - 12), m.index))) continue;
        const debut = parPointVirgule ? Math.max(code.lastIndexOf(";", m.index), code.lastIndexOf("{", m.index), code.lastIndexOf("}", m.index)) + 1 : code.lastIndexOf("\n", m.index) + 1;
        const finBrute = parPointVirgule ? [";", "{", "}"].map((c) => code.indexOf(c, m.index)).filter((x) => x >= 0) : [code.indexOf("\n", m.index)].filter((x) => x >= 0);
        const fin = Math.min(code.length, m.index + 400, ...finBrute);
        const instruction = code.slice(debut, fin);
        if (/^\s*(?:import|using|use|from|require|package|namespace|#include)\b/.test(instruction)) continue;
        const nom = m[1];
        const cree = new RegExp(`\\bnew\\s+${nom}\\b|(?<![\\w.:<])${nom}\\s*\\(|\\b${nom}\\s*(?:\\.|::|->)\\s*(?:objects\\s*\\.\\s*)?(?:create|insert|update|delete|destroy|upsert|firstOrCreate|updateOrCreate|bulk_create|save)\\w*\\s*\\(`).test(instruction);
        ajouterUsage(f, this.modeles.get(nom), cree || ECRITURE.test(instruction) ? "ecrit" : "lit", ligneDe(m.index));
      }
      // Drizzle : db.insert(table), .update(table), .delete(table) ; .from(table), join(table, …).
      for (const m of code.matchAll(/\b(insert|update|delete|from|(?:inner|left|right|full)?[jJ]oin)\s*\(\s*(\w+)\s*[,)]/g)) {
        const table = /^[a-z]/.test(m[2]) && this.modeles.get(m[2]);
        if (table) ajouterUsage(f, table, /^(insert|update|delete)$/.test(m[1]) ? "ecrit" : "lit", ligneDe(m.index));
      }
    }
  }

  /** codes : [{ f, code, ligneDe }] des fichiers lus hors tests (usages par les classes de modèle). */
  finir(codes = []) {
    for (const e of this.entitesDifferees) this.noter(e.table, this.colonnesEntite(e), e.source);
    for (const t of this.tables.values()) for (const c of t.colonnes) if (!c.choix && c.enumNom && this.enumsCode.has(c.enumNom)) c.choix = this.enumsCode.get(c.enumNom);
    const connues = new Map([...this.tables.values()].map((t) => [t.nom.toLowerCase(), t.nom]));
    const usages = {};
    const ajouterUsage = (fichier, table, nature, ligne) => {
      const nom = connues.get(String(table).toLowerCase());
      if (!nom) return;
      const liste = (usages[fichier] = usages[fichier] || []);
      const deja = liste.find((u) => u.table === nom && u.nature === nature);
      if (!deja) liste.push({ table: nom, nature, ligne });
    };
    for (const u of this.usagesBruts) ajouterUsage(u.fichier, u.table, u.nature, u.ligne);
    for (const u of this.accesPrisma) if (this.modelesPrisma.has(u.modele.toLowerCase())) ajouterUsage(u.fichier, this.modelesPrisma.get(u.modele.toLowerCase()), u.nature, u.ligne);
    this.usagesParModele(codes, ajouterUsage);
    const elements = [...this.tables.values()].map((t) => {
      const colonnes = t.colonnes.map((c) => ({
        nom: c.nom,
        type: motsDuType(c.typeBrut, c.choix),
        obligatoire: !!c.obligatoire,
        cle: c.cle || undefined,
        unique: c.unique || undefined,
        choix: c.choix && c.choix.length ? c.choix : undefined,
        vers: c.vers && connues.has(c.vers.toLowerCase()) ? connues.get(c.vers.toLowerCase()) : undefined,
      }));
      const liensTables = colonnes.filter((c) => c.vers).map((c) => ({ vers: `table:${c.vers}`, colonnes: [c.nom], multiplicite: c.unique ? "un-vers-un" : "plusieurs-vers-un", obligatoire: c.obligatoire }));
      return {
        id: `table:${t.nom}`,
        type: "table",
        titre: t.nom,
        niveau: "repere",
        sources: t.sources.length ? t.sources : [],
        liens: [],
        relations: liensTables.map((x) => ({ vers: x.vers, nature: "reference" })),
        details: { colonnes, liensTables },
      };
    });
    return { elements, usages, modeles: [...this.modeles.keys()] };
  }
}

module.exports = { Tables, lireSql, motsDuType, pluriel, champsDeClasse };
