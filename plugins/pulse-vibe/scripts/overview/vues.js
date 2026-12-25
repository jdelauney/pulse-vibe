// Pulse – les vues rédigées par Claude pour la visite (/pulse:overview, voie hybride) : format, validation, niveau et
// empreintes. Claude écrit un brouillon (aidd_docs/overview.brouillon.json) ; ce module le confronte à l'inventaire et
// au projet, garde ce qui est sourcé et rend les refus, une ligne chacun avec la correction attendue.
//
// Une vue : { type, id, titre?, … } ; chaque élément rédigé (nœud, lien, état, transition, message, étape) :
//   { libelle (80 caractères au plus), sources: [identifiant de l'inventaire | { chemin, ligne }], prevu?: true }.
// Le niveau d'un élément est calculé, jamais écrit par Claude : le plus faible de ses sources (a-confirmer < decrit
// < repere), et « repere » seulement avec au moins une source dans le code. Chaque source reçoit une empreinte
// (identifiant : son titre et ses sources ; ligne : la ligne citée et ses deux voisines), pour revérifier la vue au
// lancement suivant (verifierGardees).
//
// Types (une classe chacun) : carte, processus, cycle, sequence, trajet, visite, fiche, noms (noms du métier des classes).
// Module : valider(brouillon, contexte) → { vues, refus, acceptes } ; verifierGardees(vues, contexte) → vues ;
// contexte = { inventaire (Map id → élément), lireLignes(chemin) → [lignes] | null, existantes? (Map id → vue gardée,
// complétée par un brouillon { reprise: true }) } ; controlerFichier(vues.json) → [problème] ; LIBELLE_MAX, TEXTE_VISITE_MAX.
// Ligne de commande : node vues.js --verifier <vues.json> (évaluations de /pulse:overview).
"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { NIVEAUX } = require("./format");

const LIBELLE_MAX = 80;
const TEXTE_VISITE_MAX = 200;
const ZONES = ["personnes", "parties", "donnees", "services"];
const COLONNES_SEQUENCE = ["personne", "ecran", "application", "regles", "base", "service"];
const ROLES_TRAJET = ["formulaire", "action", "regles", "base", "service"];
const TYPES_CLASSES = ["cas", "port", "stockage", "adaptateur", "entite", "regles", "classe"];
const VUES_VISITABLES = ["accueil", "arborescence", "processus", "carte", "cycle", "sequence", "trajet", "donnees", "fiche", "ecarts", "classes", "dependances"];

const hash = (texte) => crypto.createHash("sha256").update(texte).digest("hex").slice(0, 16);
const estCode = (chemin) => !/^(docs|aidd_docs)\//.test(chemin) && !/\.(md|txt)$/i.test(chemin) && !/^package(-lock)?\.json$/.test(chemin);
const plusFaible = (a, b) => (NIVEAUX.indexOf(a) <= NIVEAUX.indexOf(b) ? a : b);

/** Confronte une source au projet : { ok, niveau, code, empreinte } ou { ok: false, raison }. */
function lireSource(source, ctx) {
  if (typeof source === "string") {
    const e = ctx.inventaire.get(source);
    if (!e) return { ok: false, raison: `identifiant inconnu « ${source} » ; citez un identifiant du résumé` };
    const s = e.sources[0] || {};
    return { ok: true, niveau: e.niveau, code: (e.sources || []).some((x) => estCode(x.chemin)), empreinte: hash(`${e.titre}|${s.chemin || ""}|${s.ligne || ""}|${s.extrait || ""}`) };
  }
  if (!source || typeof source.chemin !== "string") return { ok: false, raison: "source sans identifiant ni chemin" };
  const chemin = source.chemin.split("\\").join("/");
  if (/^([a-zA-Z]:|\/)/.test(chemin) || chemin.split("/").includes("..")) return { ok: false, raison: `chemin hors du projet (${chemin}) ; donnez un chemin relatif au projet` };
  if (/(^|\/)\.env/.test(chemin)) return { ok: false, raison: "fichier de réglages secrets : il ne peut pas servir de source" };
  const lignes = ctx.lireLignes(chemin);
  if (!lignes) return { ok: false, raison: `fichier introuvable (${chemin})` };
  const n = Number(source.ligne);
  if (!Number.isInteger(n) || n < 1 || n > lignes.length) return { ok: false, raison: `ligne ${source.ligne} hors du fichier ${chemin} (${lignes.length} lignes)` };
  return { ok: true, niveau: estCode(chemin) ? "repere" : "decrit", code: estCode(chemin), empreinte: hash(lignes.slice(Math.max(0, n - 2), n + 1).join("\n")), chemin, ligne: n };
}

/** Valide un élément rédigé ; rend { element } ou { refus }. */
function validerElement(brut, ou, ctx, { max = LIBELLE_MAX, champ = "libelle" } = {}) {
  const texte = brut && typeof brut[champ] === "string" ? brut[champ].trim() : "";
  if (!texte) return { refus: `${ou} : ${champ} absent ; écrivez une phrase courte` };
  if (texte.length > max) return { refus: `${ou} : ${champ} de ${texte.length} caractères ; raccourcissez à ${max} au plus` };
  const sources = Array.isArray(brut.sources) ? brut.sources : [];
  if (!sources.length) return { refus: `${ou} (« ${texte.slice(0, 40)} ») : aucune source ; citez l'identifiant ou la ligne qui le montre` };
  let niveau = "repere";
  let code = false;
  const gardees = [];
  for (const s of sources) {
    const r = lireSource(s, ctx);
    if (!r.ok) return { refus: `${ou} (« ${texte.slice(0, 40)} ») : ${r.raison}` };
    niveau = plusFaible(niveau, r.niveau);
    code = code || r.code;
    gardees.push(typeof s === "string" ? { id: s, empreinte: r.empreinte } : { chemin: r.chemin, ligne: r.ligne, empreinte: r.empreinte });
  }
  if (niveau === "repere" && !code) niveau = "decrit";
  const element = { ...brut, [champ]: texte, sources: gardees, niveau };
  if (brut.prevu) element.prevu = true;
  return { element };
}

class Vue {
  constructor(brut) {
    this.brut = brut;
  }
  /** Les listes d'éléments rédigés de ce type : [{ cle, options }]. */
  listes() {
    return [];
  }
  /** Contrôles propres au type sur la vue brute ; rend une liste de refus qui écartent toute la vue. */
  controler() {
    return [];
  }
  /** Contrôle d'un élément accepté (références internes) ; rend une raison de refus, ou "". */
  controlerElement() {
    return "";
  }
}

class VueCarte extends Vue {
  listes() {
    return [{ cle: "noeuds" }, { cle: "liens" }];
  }
  controlerElement(cle, e, vue) {
    if (cle === "noeuds" && !ZONES.includes(e.zone)) return `zone « ${e.zone} » inconnue ; choisissez ${ZONES.join(", ")}`;
    if (cle === "noeuds" && !e.id) return "nœud sans id ; donnez-lui un id court, repris par les liens";
    if (cle === "liens" && (!(vue.noeuds || []).some((n) => n.id === e.de) || !(vue.noeuds || []).some((n) => n.id === e.vers))) return `lien ${e.de} → ${e.vers} : un des deux nœuds n'existe pas dans la carte`;
    return "";
  }
}

class VueProcessus extends Vue {
  listes() {
    return [{ cle: "enchainements" }];
  }
  controler(ctx) {
    // « US-002 » ou « us:US-002 » : les deux formes désignent la même US.
    const us = String(this.brut.us || "").replace(/^us:/, "");
    this.brut.us = us;
    return ctx.inventaire.get(`us:${us}`) ? [] : [`vue ${this.brut.id} : US « ${us} » inconnue ; écrivez son numéro, par exemple US-002`];
  }
  controlerElement(cle, e) {
    return e.de && e.vers ? "" : "enchaînement sans « de » ou sans « vers » (identifiants de scénarios ou de critères)";
  }
}

class VueCycle extends Vue {
  listes() {
    return [{ cle: "etats" }, { cle: "transitions" }];
  }
  controler(ctx) {
    return ctx.inventaire.get(this.brut.objet) ? [] : [`vue ${this.brut.id} : objet « ${this.brut.objet} » inconnu ; citez une table ou une information de l'inventaire`];
  }
  controlerElement(cle, e, vue) {
    if (cle === "etats" && !e.id) return "état sans id ; donnez-lui un id court (sa valeur, par exemple confirmee)";
    if (cle === "transitions") {
      const ids = (vue.etats || []).map((x) => x.id);
      if (!ids.includes(e.de) || !ids.includes(e.vers)) return `transition ${e.de} → ${e.vers} : un des deux états n'existe pas dans la vue`;
    }
    return "";
  }
}

class VueSequence extends Vue {
  listes() {
    return [{ cle: "messages" }];
  }
  controlerElement(cle, e) {
    if (!COLONNES_SEQUENCE.includes(e.de) || !COLONNES_SEQUENCE.includes(e.vers)) return `message ${e.de} → ${e.vers} : colonnes possibles ${COLONNES_SEQUENCE.join(", ")}`;
    return "";
  }
}

class VueTrajet extends Vue {
  listes() {
    return [{ cle: "etapes" }];
  }
  controler(ctx) {
    return ctx.inventaire.get(this.brut.champ) ? [] : [`vue ${this.brut.id} : champ « ${this.brut.champ} » inconnu ; citez un identifiant champ: du résumé`];
  }
  controlerElement(cle, e) {
    return ROLES_TRAJET.includes(e.role) ? "" : `étape au rôle « ${e.role} » inconnu ; choisissez ${ROLES_TRAJET.join(", ")}`;
  }
}

class Visite extends Vue {
  listes() {
    return [{ cle: "etapes", options: { champ: "texte", max: TEXTE_VISITE_MAX } }];
  }
  controler() {
    const n = (this.brut.etapes || []).length;
    return n >= 3 && n <= 8 ? [] : [`visite ${this.brut.id} : ${n} étapes ; une visite en compte de 3 à 8`];
  }
  controlerElement(cle, e, _vue, ctx) {
    if (!VUES_VISITABLES.includes(e.vue)) return `étape sur la vue « ${e.vue} » inconnue ; choisissez ${VUES_VISITABLES.join(", ")}`;
    const inconnus = (e.elements || []).filter((x) => !ctx.inventaire.get(x));
    return inconnus.length ? `étape qui montre des identifiants inconnus (${inconnus.join(", ")}) ; « elements » cite des identifiants du résumé (us:…, regle:…), pas les id d'une carte ou d'un cycle` : "";
  }
}

class FicheRedigee extends Vue {
  listes() {
    return [{ cle: "regle", seul: true }];
  }
  controler(ctx) {
    return ctx.inventaire.get(this.brut.element) ? [] : [`fiche ${this.brut.id} : élément « ${this.brut.element} » inconnu`];
  }
}

class NomsClasses extends Vue {
  listes() {
    return [{ cle: "noms" }];
  }
  controlerElement(cle, e, vue, ctx) {
    const x = ctx.inventaire.get(e.element);
    if (!x || !TYPES_CLASSES.includes(x.type)) return `classe « ${e.element} » inconnue ; « element » cite un identifiant de la section « Classes à nommer » du résumé`;
    if ((vue.noms || []).some((n) => n !== e && n.element === e.element)) return `classe « ${e.element} » nommée deux fois ; gardez un seul nom`;
    return "";
  }
}

const TYPES_VUES = { carte: VueCarte, processus: VueProcessus, cycle: VueCycle, sequence: VueSequence, trajet: VueTrajet, visite: Visite, fiche: FicheRedigee, noms: NomsClasses };

/** La clé d'un élément rédigé dans sa liste (une reprise remplace l'élément de même clé) : id, ou de → vers. */
const cleElement = (e) => (e.id ? `id:${e.id}` : e.element ? `element:${e.element}` : e.de && e.vers ? `${e.de}>${e.vers}` : "");

/**
 * Valide un brouillon { vues: [...], reprise? } : rend les vues acceptées (éléments sourcés seulement), les refus et le
 * compte. Avec « reprise » (brouillon des seuls éléments corrigés après un refus), une vue déjà gardée
 * (ctx.existantes : Map id → vue) est complétée : ses éléments restent, ceux de même clé sont remplacés.
 */
function valider(brouillon, ctx) {
  const vues = [];
  const refus = [];
  let acceptes = 0;
  if (!brouillon || !Array.isArray(brouillon.vues)) return { vues, refus: ["brouillon illisible : « vues » doit être une liste"], acceptes };
  const ids = new Set();
  for (const brut of brouillon.vues) {
    const Classe = brut && TYPES_VUES[brut.type];
    const nom = brut && brut.id ? brut.id : `vue n° ${brouillon.vues.indexOf(brut) + 1}`;
    if (!Classe) {
      refus.push(`${nom} : type « ${brut && brut.type} » inconnu ; choisissez ${Object.keys(TYPES_VUES).join(", ")}`);
      continue;
    }
    if (!brut.id || ids.has(brut.id)) {
      refus.push(`${nom} : id absent ou en double ; donnez un id unique (${brut.type}:…)`);
      continue;
    }
    if (brut.titre && String(brut.titre).length > LIBELLE_MAX) {
      refus.push(`${nom} : titre de plus de ${LIBELLE_MAX} caractères ; raccourcissez-le`);
      continue;
    }
    // Les noms des classes arrivent lot par lot dans la même vue : ils s'ajoutent à ceux qui sont à jour.
    const gardee = ctx.existantes ? ctx.existantes.get(brut.id) : null;
    const base = gardee && (brouillon.reprise || (brut.type === "noms" && !gardee.aRevoir)) ? gardee : null;
    const listes = new Classe(brut).listes();
    const anciens = (cle, seul) => {
      if (!base || seul) return [];
      const fournies = Array.isArray(brut[cle]) ? brut[cle] : [];
      const nouvelles = new Set(fournies.map(cleElement).filter(Boolean));
      // Une liste ordonnée sans clés (étapes, messages) fournie par la reprise remplace l'ancienne en entier.
      return (base[cle] || []).filter((e) => (cleElement(e) ? !nouvelles.has(cleElement(e)) : !fournies.length));
    };
    const complet = base ? { ...base, ...brut } : brut;
    if (base) for (const { cle, seul } of listes) if (!seul) complet[cle] = [...anciens(cle), ...(Array.isArray(brut[cle]) ? brut[cle] : [])];
    const v = new Classe(complet);
    const globaux = v.controler(ctx);
    if (globaux.length) {
      refus.push(...globaux);
      continue;
    }
    const vue = { ...(base || {}), ...brut };
    let gardes = 0;
    for (const { cle, options, seul } of listes) {
      const liste = seul ? (brut[cle] ? [brut[cle]] : []) : Array.isArray(brut[cle]) ? brut[cle] : [];
      // Les éléments déjà gardés d'une reprise servent de référence (nœuds, états) aux nouveaux.
      const acceptees = anciens(cle, seul);
      vue[cle] = acceptees;
      liste.forEach((e, i) => {
        const ou = `${brut.id}, ${cle}${seul ? "" : ` n° ${i + 1}`}`;
        const r = validerElement(e, ou, ctx, options);
        if (r.refus) return refus.push(r.refus);
        // Les listes déjà validées (nœuds, états) servent de référence aux suivantes (liens, transitions).
        const raison = v.controlerElement(cle, r.element, vue, ctx);
        if (raison) return refus.push(`${ou} : ${raison}`);
        acceptees.push(r.element);
      });
      gardes += acceptees.length - anciens(cle, seul).length;
      vue[cle] = seul ? acceptees[0] || (base && base[cle]) : acceptees;
      if (seul && !vue[cle]) delete vue[cle];
    }
    // Une vue sans élément accepté n'est pas gardée : ses refus sont déjà listés ; une vue vide (rien à montrer, par
    // exemple un processus sans enchaînement) est laissée de côté sans refus.
    if (!gardes) continue;
    ids.add(brut.id);
    acceptes += gardes;
    vues.push(vue);
  }
  return { vues, refus, acceptes };
}

/** Revérifie des vues gardées : une source disparue ou changée rend la vue « a-revoir » (elle reste affichée). */
function verifierGardees(vues, ctx) {
  return (vues || []).map((vue) => {
    const Classe = TYPES_VUES[vue.type];
    if (!Classe) return { ...vue, aRevoir: true };
    const listes = new Classe(vue).listes();
    let change = false;
    for (const { cle, seul } of listes) {
      for (const e of seul ? (vue[cle] ? [vue[cle]] : []) : vue[cle] || []) {
        for (const s of e.sources || []) {
          const r = lireSource(s.id || { chemin: s.chemin, ligne: s.ligne }, ctx);
          if (!r.ok || r.empreinte !== s.empreinte) change = true;
        }
      }
    }
    const copie = { ...vue };
    if (change) copie.aRevoir = true;
    else delete copie.aRevoir;
    return copie;
  });
}

/**
 * Contrôle un vues.json déjà écrit (évaluations) : type connu, chaque élément avec un niveau, des sources à empreinte
 * qui existent dans l'inventaire voisin, et « repere » seulement avec une source dans le code. Rend la liste des problèmes.
 */
function controlerFichier(fichierVues) {
  const lire = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const inventaire = new Map((lire(path.join(path.dirname(fichierVues), "inventaire.json")).elements || []).map((e) => [e.id, e]));
  const problemes = [];
  for (const vue of lire(fichierVues).vues || []) {
    const Classe = TYPES_VUES[vue.type];
    if (!Classe) {
      problemes.push(`${vue.id} : type « ${vue.type} » inconnu`);
      continue;
    }
    for (const { cle, seul } of new Classe(vue).listes()) {
      for (const e of seul ? (vue[cle] ? [vue[cle]] : []) : vue[cle] || []) {
        const ou = `${vue.id}, ${cle} « ${String(e.libelle || e.texte).slice(0, 40)} »`;
        if (!NIVEAUX.includes(e.niveau)) problemes.push(`${ou} : niveau « ${e.niveau} »`);
        if (!(e.sources || []).length || e.sources.some((s) => !/^[0-9a-f]{16}$/.test(s.empreinte || ""))) problemes.push(`${ou} : source sans empreinte`);
        const ids = (e.sources || []).filter((s) => s.id);
        for (const s of ids) if (!inventaire.has(s.id)) problemes.push(`${ou} : identifiant inconnu ${s.id}`);
        const code = (e.sources || []).some((s) => (s.chemin && estCode(s.chemin)) || (s.id && ((inventaire.get(s.id) || {}).sources || []).some((x) => estCode(x.chemin))));
        if (e.niveau === "repere" && !code) problemes.push(`${ou} : « repéré » sans source dans le code`);
      }
    }
  }
  return problemes;
}

module.exports = { valider, verifierGardees, lireSource, controlerFichier, TYPES_VUES, TYPES_CLASSES, LIBELLE_MAX, TEXTE_VISITE_MAX, ZONES, COLONNES_SEQUENCE, ROLES_TRAJET };

// node vues.js --verifier <vues.json> : code 0 si le fichier est conforme, 1 sinon (problèmes listés).
if (require.main === module) {
  const i = process.argv.indexOf("--verifier");
  const fichier = i > 0 ? process.argv[i + 1] : "";
  if (!fichier) {
    console.log("Usage : node vues.js --verifier <chemin de donnees/vues.json>");
    process.exitCode = 1;
  } else {
    const problemes = controlerFichier(fichier);
    console.log(problemes.length ? problemes.map((p) => `- ${p}`).join("\n") : "Vues conformes.");
    process.exitCode = problemes.length ? 1 : 0;
  }
}
