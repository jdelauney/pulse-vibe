// Pulse Next.js – découpeur lexical léger du TypeScript et du JavaScript, pour la visite (/pulse:overview).
//
// Sans le compilateur TypeScript : il distingue identifiants, nombres, ponctuation, chaînes, gabarits (`…${…}…`,
// imbriqués), expressions régulières (selon le jeton précédent) et, dans les fichiers .tsx et .jsx, le JSX (texte
// entre balises ignoré : une apostrophe dans « l'agenda » n'ouvre pas de chaîne). Les commentaires sont retirés.
// Assez pour lire les imports, les constantes exportées, les classes et les schémas Zod ; pas pour typer.
//
// Module : jetons(texte, { jsx }) → [{ type, valeur, ligne }] (type : mot, nombre, chaine, gabarit, regex, ponct) ;
// imports(j) → [{ source, noms, typeSeul, ligne }] ; exportsNommes(j) → [{ nom, sorte, ligne, debut }] ;
// appelsEnChaine(j, debut) → [{ nom, args, ligne }] ; classes(j) → [{ nom, etend, implemente, ligne, exportee }] ;
// objetZod(j, nom) → [{ cle, type, optionnel, obligatoire, libelle, choix, choixNom, mots, ligne }] | null ;
// tableauDeChaines(j, nom) → [chaînes] | null ; litteral(args) → valeur des objets et chaînes simples.
"use strict";

const MOTS_AVANT_REGEX = new Set(["return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "yield", "await", "instanceof", "export", "default"]);
const PONCT_LONGUES = ["...", "=>", "?.", "??", "===", "!==", "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "**"];

function jetons(texte, { jsx = false } = {}) {
  const s = String(texte || "");
  const out = [];
  let i = 0;
  let ligne = 1;
  // Cadres : code (accolades comptées ; fin = cadre à retrouver sur « } »), gabarit, jsx (état, profondeur).
  const pile = [{ mode: "code", accolades: 0 }];
  const precedent = () => out[out.length - 1];
  const regexPermise = () => {
    const p = precedent();
    if (!p) return true;
    if (p.type === "mot") return MOTS_AVANT_REGEX.has(p.valeur);
    if (p.type === "ponct") return ![")", "]", "}"].includes(p.valeur);
    return false;
  };
  const avancer = (n) => {
    for (let k = 0; k < n; k++) if (s[i + k] === "\n") ligne++;
    i += n;
  };
  const emettre = (type, valeur, l) => out.push({ type, valeur, ligne: l });

  while (i < s.length) {
    const cadre = pile[pile.length - 1];
    const c = s[i];

    if (cadre.mode === "gabarit") {
      const l = ligne;
      let morceau = "";
      while (i < s.length && s[i] !== "`" && !(s[i] === "$" && s[i + 1] === "{")) {
        if (s[i] === "\\") (morceau += s[i + 1] || ""), avancer(2);
        else (morceau += s[i]), avancer(1);
      }
      if (morceau) emettre("gabarit", morceau, l);
      if (s[i] === "`") pile.pop(), avancer(1);
      else if (s[i] === "$") pile.push({ mode: "code", accolades: 0, fin: true }), avancer(2);
      continue;
    }

    if (cadre.mode === "jsx") {
      if (cadre.etat === "enfants") {
        while (i < s.length && s[i] !== "<" && s[i] !== "{") avancer(1);
        if (s[i] === "{") pile.push({ mode: "code", accolades: 0, fin: true }), avancer(1);
        else if (s[i] === "<") (cadre.etat = "balise"), avancer(1);
        continue;
      }
      if (/\s/.test(c)) {
        avancer(1);
        continue;
      }
      if (cadre.etat === "balise") {
        if (c === "/") {
          while (i < s.length && s[i] !== ">") avancer(1);
          avancer(1);
          cadre.profondeur--;
          if (cadre.profondeur <= 0) pile.pop();
          else cadre.etat = "enfants";
          continue;
        }
        cadre.etat = "attributs";
        if (c === ">") {
          cadre.profondeur++;
          cadre.etat = "enfants";
          avancer(1);
          continue;
        }
        const m = /^[A-Za-z_$][\w$.:-]*/.exec(s.slice(i, i + 200));
        if (m) emettre("jsx", m[0], ligne), avancer(m[0].length);
        continue;
      }
      // Attributs d'une balise ouvrante.
      if (c === "/" && s[i + 1] === ">") {
        avancer(2);
        if (cadre.profondeur <= 0) pile.pop();
        else cadre.etat = "enfants";
        continue;
      }
      if (c === ">") {
        cadre.profondeur++;
        cadre.etat = "enfants";
        avancer(1);
        continue;
      }
      if (c === "{") {
        pile.push({ mode: "code", accolades: 0, fin: true });
        avancer(1);
        continue;
      }
      if (c === '"' || c === "'") {
        const l = ligne;
        const j = s.indexOf(c, i + 1);
        const fin = j < 0 ? s.length : j;
        emettre("chaine", s.slice(i + 1, fin), l);
        avancer(fin + 1 - i);
        continue;
      }
      const m = /^[A-Za-z_$][\w$:-]*/.exec(s.slice(i, i + 200));
      if (m) emettre("mot", m[0], ligne), avancer(m[0].length);
      else avancer(1);
      continue;
    }

    // Code.
    if (/\s/.test(c)) {
      avancer(1);
      continue;
    }
    if (c === "/" && s[i + 1] === "/") {
      while (i < s.length && s[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && s[i + 1] === "*") {
      const j = s.indexOf("*/", i + 2);
      avancer((j < 0 ? s.length : j + 2) - i);
      continue;
    }
    if (c === '"' || c === "'") {
      const l = ligne;
      let v = "";
      avancer(1);
      while (i < s.length && s[i] !== c && s[i] !== "\n") {
        if (s[i] === "\\") (v += s[i + 1] || ""), avancer(2);
        else (v += s[i]), avancer(1);
      }
      avancer(1);
      emettre("chaine", v, l);
      continue;
    }
    if (c === "`") {
      pile.push({ mode: "gabarit" });
      avancer(1);
      continue;
    }
    if (c === "/" && regexPermise()) {
      const l = ligne;
      let j = i + 1;
      let classe = false;
      while (j < s.length && s[j] !== "\n") {
        if (s[j] === "\\") j += 2;
        else if (s[j] === "[") (classe = true), j++;
        else if (s[j] === "]") (classe = false), j++;
        else if (s[j] === "/" && !classe) break;
        else j++;
      }
      j++;
      while (j < s.length && /[a-z]/i.test(s[j])) j++;
      emettre("regex", s.slice(i, j), l);
      avancer(j - i);
      continue;
    }
    if (jsx && c === "<" && regexPermise() && /[A-Za-z>]/.test(s[i + 1] || "")) {
      pile.push({ mode: "jsx", etat: "balise", profondeur: 0 });
      avancer(1);
      continue;
    }
    const mot = /^[A-Za-z_$][\w$]*/.exec(s.slice(i, i + 200));
    if (mot) {
      emettre("mot", mot[0], ligne);
      avancer(mot[0].length);
      continue;
    }
    const nombre = /^(?:0[xXbBoO][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?|\.\d+)/.exec(s.slice(i, i + 60));
    if (nombre) {
      emettre("nombre", nombre[0], ligne);
      avancer(nombre[0].length);
      continue;
    }
    if (c === "{") cadre.accolades++;
    if (c === "}") {
      if (cadre.accolades === 0 && cadre.fin) {
        pile.pop();
        avancer(1);
        continue;
      }
      cadre.accolades--;
    }
    const longue = PONCT_LONGUES.find((p) => s.startsWith(p, i));
    emettre("ponct", longue || c, ligne);
    avancer(longue ? longue.length : 1);
  }
  return out;
}

const estMot = (t, v) => t && t.type === "mot" && (v === undefined || t.valeur === v);
const estPonct = (t, v) => t && t.type === "ponct" && t.valeur === v;

/** L'indice de la parenthèse, du crochet ou de l'accolade qui ferme celle de l'indice i (ou j.length). */
function fermante(j, i) {
  const paire = { "(": ")", "[": "]", "{": "}", "<": ">" }[j[i].valeur];
  let n = 0;
  for (let k = i; k < j.length; k++) {
    if (estPonct(j[k], j[i].valeur)) n++;
    else if (estPonct(j[k], paire) && --n === 0) return k;
  }
  return j.length;
}

/** Les imports et réexportations d'un fichier, imports dynamiques et require compris. */
function imports(j) {
  const res = [];
  for (let k = 0; k < j.length; k++) {
    const t = j[k];
    if (k > 0 && (estPonct(j[k - 1], ".") || estPonct(j[k - 1], "?."))) continue;
    if ((estMot(t, "import") || estMot(t, "require")) && estPonct(j[k + 1], "(") && j[k + 2] && j[k + 2].type === "chaine") {
      res.push({ source: j[k + 2].valeur, noms: [], typeSeul: false, ligne: t.ligne, dynamique: true });
      continue;
    }
    const exportFrom = estMot(t, "export") && (estPonct(j[k + 1], "{") || estPonct(j[k + 1], "*") || (estMot(j[k + 1], "type") && estPonct(j[k + 2], "{")));
    if (!(estMot(t, "import") && !estPonct(j[k + 1], ".") && !estPonct(j[k + 1], "(")) && !exportFrom) continue;
    let m = k + 1;
    const typeSeul = estMot(j[m], "type") && !estMot(j[m + 1], "from") && !estPonct(j[m + 1], ",");
    if (typeSeul) m++;
    const noms = [];
    if (j[m] && j[m].type === "chaine") {
      res.push({ source: j[m].valeur, noms, typeSeul: false, ligne: t.ligne });
      k = m;
      continue;
    }
    while (m < j.length && !estMot(j[m], "from") && !estPonct(j[m], ";") && m - k < 400) {
      if (estPonct(j[m], "{")) {
        const f = fermante(j, m);
        for (let q = m + 1; q < f; q++) {
          if (j[q].type !== "mot" || j[q].valeur === "type") continue;
          if (estMot(j[q + 1], "as")) (noms.push(j[q + 2] ? j[q + 2].valeur : j[q].valeur), (q += 2));
          else noms.push(j[q].valeur);
        }
        m = f + 1;
        continue;
      }
      if (estPonct(j[m], "*") && estMot(j[m + 1], "as")) (noms.push(j[m + 2].valeur), (m += 3));
      else if (j[m].type === "mot" && !exportFrom) noms.push(j[m].valeur), m++;
      else m++;
    }
    if (estMot(j[m], "from") && j[m + 1] && j[m + 1].type === "chaine") {
      res.push({ source: j[m + 1].valeur, noms, typeSeul, ligne: t.ligne, reexport: exportFrom || undefined });
      k = m + 1;
    }
  }
  return res;
}

/** Les noms exportés : const, let, function, class, default ; debut = indice du jeton qui suit « = » pour une constante. */
function exportsNommes(j) {
  const res = [];
  for (let k = 0; k < j.length; k++) {
    if (!estMot(j[k], "export") || (k > 0 && estPonct(j[k - 1], "."))) continue;
    let m = k + 1;
    if (estMot(j[m], "default")) {
      const n = estMot(j[m + 1], "async") ? m + 2 : m + 1;
      const nom = (estMot(j[n], "function") || estMot(j[n], "class")) && estMot(j[n + 1]) ? j[n + 1].valeur : "default";
      res.push({ nom, sorte: "default", ligne: j[k].ligne, debut: m + 1 });
      continue;
    }
    if (estMot(j[m], "async")) m++;
    if (estMot(j[m], "declare")) m++;
    const sorte = j[m] && j[m].valeur;
    if (["const", "let", "var"].includes(sorte) && estMot(j[m + 1])) {
      let d = m + 2;
      if (estPonct(j[d], ":")) while (d < j.length && !estPonct(j[d], "=") && d - m < 60) d++;
      res.push({ nom: j[m + 1].valeur, sorte: "const", ligne: j[k].ligne, debut: estPonct(j[d], "=") ? d + 1 : -1 });
    } else if (["function", "class", "interface", "type", "enum", "abstract"].includes(sorte)) {
      const n = sorte === "abstract" ? m + 2 : estPonct(j[m + 1], "*") ? m + 2 : m + 1;
      if (estMot(j[n])) res.push({ nom: j[n].valeur, sorte: sorte === "abstract" ? "class" : sorte, ligne: j[k].ligne, debut: n + 1 });
    }
  }
  return res;
}

/** Les appels d'une expression en chaîne à partir de l'indice debut : a.b(x).c(y) → [{ nom: "a" }, { nom: "b", args }, …]. */
function appelsEnChaine(j, debut) {
  const res = [];
  let k = debut;
  if (estMot(j[k], "await") || estMot(j[k], "new")) k++;
  while (k < j.length) {
    if (!estMot(j[k])) break;
    const appel = { nom: j[k].valeur, ligne: j[k].ligne };
    k++;
    if (estPonct(j[k], "<")) {
      // Paramètre de type : saut jusqu'au « > » qui le ferme.
      let n = 0;
      for (; k < j.length; k++) {
        if (estPonct(j[k], "<")) n++;
        else if (estPonct(j[k], ">") && --n === 0) break;
        else if (estPonct(j[k], "=>")) n--;
      }
      k++;
    }
    if (estPonct(j[k], "(")) {
      const f = fermante(j, k);
      appel.args = j.slice(k + 1, f);
      k = f + 1;
    }
    res.push(appel);
    if (estPonct(j[k], ".") || estPonct(j[k], "?.")) k++;
    else break;
  }
  return res;
}

/** Les classes : nom, classe étendue, interfaces implémentées. */
function classes(j) {
  const res = [];
  for (let k = 0; k < j.length; k++) {
    if (!estMot(j[k], "class") || !estMot(j[k + 1]) || (k > 0 && estPonct(j[k - 1], "."))) continue;
    const c = { nom: j[k + 1].valeur, etend: null, implemente: [], ligne: j[k].ligne, exportee: estMot(j[k - 1], "export") || (estMot(j[k - 1], "abstract") && estMot(j[k - 2], "export")) };
    let m = k + 2;
    while (m < j.length && !estPonct(j[m], "{")) {
      if (estMot(j[m], "extends") && estMot(j[m + 1])) c.etend = j[m + 1].valeur;
      if (estMot(j[m], "implements")) {
        for (m++; m < j.length && !estPonct(j[m], "{"); m++) if (estMot(j[m])) c.implemente.push(j[m].valeur);
        break;
      }
      m++;
    }
    res.push(c);
  }
  return res;
}

const TYPES_ZOD = {
  string: "texte", email: "adresse e-mail", url: "adresse web", uuid: "identifiant", number: "nombre", int: "nombre entier",
  boolean: "oui ou non", date: "date", coerce: "valeur convertie", enum: "choix", literal: "valeur fixe", array: "liste",
  object: "groupe de champs", iso: "date", file: "fichier", bigint: "nombre entier",
};

/** Les champs de premier niveau du schéma Zod « nom » (const nom = z.object({ … })), ou null s'il n'est pas trouvé :
 *  { cle, type, optionnel, obligatoire (message « Remplissez… » ou .min(1)), libelle (« le champ « X » » d'un message),
 *  choix (liste écrite sur place) ou choixNom (constante qui la porte), mots (identifiants de la valeur), ligne }. */
function objetZod(j, nom) {
  for (let k = 0; k < j.length; k++) {
    if (!(estMot(j[k], "const") && estMot(j[k + 1], nom))) continue;
    let m = k + 2;
    while (m < j.length && !estPonct(j[m], "=")) m++;
    const appels = appelsEnChaine(j, m + 1);
    const obj = appels.find((a) => ["object", "strictObject", "looseObject"].includes(a.nom) && a.args && estPonct(a.args[0], "{"));
    if (!obj) return null;
    const a = obj.args;
    const fin = fermante(a, 0);
    const champs = [];
    let q = 1;
    while (q < fin) {
      const cle = a[q];
      if (!cle || !(cle.type === "mot" || cle.type === "chaine") || !estPonct(a[q + 1], ":")) {
        q++;
        continue;
      }
      // La valeur va jusqu'à la virgule de premier niveau.
      let r = q + 2;
      let n = 0;
      const debut = r;
      for (; r < fin; r++) {
        if (["(", "[", "{"].includes(a[r].valeur) && a[r].type === "ponct") n++;
        else if ([")", "]", "}"].includes(a[r].valeur) && a[r].type === "ponct") n--;
        else if (n === 0 && estPonct(a[r], ",")) break;
      }
      const valeur = a.slice(debut, r);
      const mots = valeur.filter((t) => t.type === "mot").map((t) => t.valeur);
      const zod = mots.slice(1).find((m) => TYPES_ZOD[m] && m !== "coerce") || mots.find((m) => TYPES_ZOD[m]);
      // Choix d'un z.enum : la liste écrite sur place, ou le nom de la constante qui la porte (choixNom).
      const e = valeur.findIndex((t) => t.type === "mot" && t.valeur === "enum");
      let choix;
      let choixNom;
      if (e >= 0 && estPonct(valeur[e + 1], "(")) {
        if (estPonct(valeur[e + 2], "[")) choix = valeur.slice(e + 3, fermante(valeur, e + 2)).filter((t) => t.type === "chaine").map((t) => t.valeur);
        else if (valeur[e + 2] && valeur[e + 2].type === "mot") choixNom = valeur[e + 2].valeur;
      }
      const chaines = valeur.filter((t) => t.type === "chaine").map((t) => t.valeur);
      const libelle = (chaines.map((c) => /champ « ([^»]+) »/.exec(c)).find(Boolean) || [])[1];
      const minUn = valeur.some((t, i) => t.type === "mot" && t.valeur === "min" && estPonct(valeur[i + 1], "(") && valeur[i + 2] && valeur[i + 2].valeur === "1");
      champs.push({
        cle: cle.valeur,
        type: zod ? TYPES_ZOD[zod] : "à confirmer",
        optionnel: mots.includes("optional") || mots.includes("nullish"),
        obligatoire: chaines.some((c) => /^Remplissez/.test(c)) || minUn,
        libelle,
        choix: choix && choix.length ? choix : undefined,
        choixNom,
        mots,
        ligne: cle.ligne,
      });
      q = r + 1;
    }
    return champs;
  }
  return null;
}

/** Les chaînes du tableau de la constante « nom » (const NOM = ["a", "b"] as const), ou null. */
function tableauDeChaines(j, nom) {
  for (let k = 0; k < j.length - 3; k++) {
    if (!(estMot(j[k], "const") && estMot(j[k + 1], nom))) continue;
    let m = k + 2;
    while (m < j.length && !estPonct(j[m], "=")) m++;
    if (!estPonct(j[m + 1], "[")) return null;
    return j.slice(m + 2, fermante(j, m + 1)).filter((t) => t.type === "chaine").map((t) => t.valeur);
  }
  return null;
}

/** La valeur d'arguments simples : { cle: "texte", n: 3 } ou "texte" ; null au-delà. */
function litteral(args) {
  if (!args || !args.length) return null;
  if (args.length === 1 && args[0].type === "chaine") return args[0].valeur;
  if (!estPonct(args[0], "{")) return null;
  const o = {};
  for (let q = 1; q < args.length - 1; q++) {
    if ((args[q].type === "mot" || args[q].type === "chaine") && estPonct(args[q + 1], ":")) {
      const v = args[q + 2];
      if (v && (v.type === "chaine" || v.type === "nombre") && (estPonct(args[q + 3], ",") || estPonct(args[q + 3], "}"))) o[args[q].valeur] = v.type === "nombre" ? Number(v.valeur) : v.valeur;
    }
  }
  return o;
}

module.exports = { jetons, imports, exportsNommes, appelsEnChaine, classes, objetZod, tableauDeChaines, litteral, fermante, TYPES_ZOD };
