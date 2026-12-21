// Pulse – format des données de la visite (/pulse:overview) : éléments, sources, niveaux, inventaire.
//
// Un élément : { id, type, titre, niveau, sources: [{ chemin, ligne?, extrait? }], liens: [id], relations?, raison?, details? }.
//   relations : [{ vers, nature, ligne? }], liens typés (nature dans NATURES) ; chaque relation figure aussi dans liens.
//   niveau : « decrit » (lu dans un document), « repere » (une trace dans le code : un test qui cite le scénario, au
//   lot A), « a-confirmer » (avec une raison : document et code se contredisent, fichier introuvable…).
// Un inventaire : { meta, elements } ; meta = { etat, date, versionPulse, pack, perimetre: { lus, exclus, illisibles } }.
// Identifiants stables d'un lancement à l'autre : us:US-012, critere:US-012-1, scenario:US-012-1, groupe:<epic>,
// acteur:<nom normalisé>, objet:<nom normalisé>, service:<id>. Format décrit dans skills/overview/references/format.md.
//
// Module : Element, Inventaire, identifiant(type, cle), normaliser(texte), valider(donnees), TYPES, NIVEAUX.
"use strict";

const TYPES = new Set([
  "application", "acteur", "fonctionnalite", "groupe", "us", "critere", "regle", "scenario", "etape", "test", "objet", "service",
  // Relevés dans le code par le module d'un pack de pile (lot B) :
  "partie", "ecran", "entree", "action", "lecture", "champ", "cas", "entite", "stockage", "adaptateur", "table", "colonne", "enumeration", "fichier",
  // Lot K : les ports (interfaces), les fichiers de règles du métier et les autres classes.
  "port", "regles", "classe",
  // Améliorations du 2026-12-18 : fiche de test à la main (SMOKE-TEST), réglage lu dans le code (nom seulement).
  "fiche-test", "reglage",
  // Mémoire du projet : une décision et sa raison, un piège rencontré (memoire.js).
  "decision", "piege",
]);
// Natures d'un lien typé (relations) : le lien simple (liens) reste, pour les vues qui ne regardent pas la nature.
const NATURES = new Set(["importe", "ecrit", "lit", "appelle", "reference", "implemente", "contient", "herite", "utilise"]);
// Du plus faible au plus fort : une fusion garde le plus fort, un fait rédigé hérite du plus faible.
const NIVEAUX = ["a-confirmer", "decrit", "repere"];
const EXTRAIT_MAX = 200;

/** « Réservation d'atelier » → « reservation-d-atelier » (minuscules, sans accents, tirets). */
function normaliser(texte) {
  return String(texte || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** L'identifiant d'un élément : les US, critères et scénarios gardent leur étiquette (US-012, US-012-1). */
function identifiant(type, cle) {
  const garde = ["us", "critere", "scenario", "test", "regle", "etape"].includes(type);
  return `${type}:${garde ? String(cle).trim() : normaliser(cle)}`;
}

const extrait = (texte) => {
  const t = String(texte || "").replace(/\s+/g, " ").trim();
  return t.length > EXTRAIT_MAX ? `${t.slice(0, EXTRAIT_MAX - 1)}…` : t;
};

class Element {
  constructor({ id, type, titre, niveau = "decrit", sources = [], liens = [], relations = [], raison, details }) {
    this.id = id;
    this.type = type;
    this.titre = String(titre || "").trim();
    this.niveau = niveau;
    this.sources = [];
    this.liens = [];
    for (const s of sources) this.ajouterSource(s);
    for (const l of liens) this.relier(l);
    for (const r of relations) this.relier(r.vers, r.nature, r.ligne);
    if (raison) this.raison = raison;
    if (details) this.details = { ...details };
  }

  ajouterSource({ chemin, ligne, extrait: texte }) {
    if (!chemin) return this;
    const s = { chemin: String(chemin).split("\\").join("/") };
    if (Number.isInteger(ligne) && ligne > 0) s.ligne = ligne;
    if (texte) s.extrait = extrait(texte);
    if (!this.sources.some((x) => x.chemin === s.chemin && x.ligne === s.ligne)) this.sources.push(s);
    return this;
  }

  /** Relie à un autre élément ; avec une nature (NATURES), le lien est aussi typé, une fois par nature. */
  relier(id, nature, ligne) {
    if (!id || id === this.id) return this;
    if (!this.liens.includes(id)) this.liens.push(id);
    if (nature && NATURES.has(nature)) {
      if (!this.relations) this.relations = [];
      if (!this.relations.some((r) => r.vers === id && r.nature === nature)) this.relations.push(Number.isInteger(ligne) && ligne > 0 ? { vers: id, nature, ligne } : { vers: id, nature });
    }
    return this;
  }

  /** « À confirmer », avec sa raison (la première donnée reste). */
  aConfirmer(raison) {
    this.niveau = "a-confirmer";
    if (!this.raison) this.raison = raison;
    return this;
  }

  /** Repéré dans le code, sauf s'il est déjà « à confirmer » (une contradiction reste visible). */
  repere() {
    if (this.niveau !== "a-confirmer") this.niveau = "repere";
    return this;
  }

  toJSON() {
    const o = { id: this.id, type: this.type, titre: this.titre, niveau: this.niveau, sources: this.sources, liens: this.liens };
    if (this.relations && this.relations.length) o.relations = this.relations;
    if (this.raison) o.raison = this.raison;
    if (this.details && Object.keys(this.details).length) o.details = this.details;
    return o;
  }
}

class Inventaire {
  constructor(meta = {}) {
    this.meta = meta;
    this.elements = new Map();
  }

  /** Ajoute un élément, ou le fusionne avec celui du même identifiant (sources, liens, détails ; titre et niveau gardés s'ils existent). */
  ajouter(donnees) {
    const nouveau = donnees instanceof Element ? donnees : new Element(donnees);
    const ancien = this.elements.get(nouveau.id);
    if (!ancien) {
      this.elements.set(nouveau.id, nouveau);
      return nouveau;
    }
    for (const s of nouveau.sources) ancien.ajouterSource(s);
    for (const l of nouveau.liens) ancien.relier(l);
    for (const r of nouveau.relations || []) ancien.relier(r.vers, r.nature, r.ligne);
    if (!ancien.titre) ancien.titre = nouveau.titre;
    if (nouveau.details) ancien.details = { ...nouveau.details, ...(ancien.details || {}) };
    if (nouveau.niveau === "a-confirmer") ancien.aConfirmer(nouveau.raison);
    else if (NIVEAUX.indexOf(nouveau.niveau) > NIVEAUX.indexOf(ancien.niveau) && ancien.niveau !== "a-confirmer") ancien.niveau = nouveau.niveau;
    return ancien;
  }

  get(id) {
    return this.elements.get(id);
  }

  parType(type) {
    return [...this.elements.values()].filter((e) => e.type === type);
  }

  /** Les liens vers un identifiant inconnu sont retirés (un fait sans cible ne s'affiche pas). */
  nettoyer() {
    for (const e of this.elements.values()) {
      e.liens = e.liens.filter((l) => this.elements.has(l));
      if (e.relations) e.relations = e.relations.filter((r) => this.elements.has(r.vers));
    }
    return this;
  }

  compter() {
    const n = { decrit: 0, repere: 0, "a-confirmer": 0 };
    for (const e of this.elements.values()) n[e.niveau]++;
    return n;
  }

  toJSON() {
    return { meta: this.meta, elements: [...this.elements.values()].map((e) => e.toJSON()) };
  }
}

/** Les erreurs d'un inventaire lu (objet JSON) : une phrase chacune ; [] si tout va bien. */
function valider(donnees) {
  const erreurs = [];
  if (!donnees || typeof donnees !== "object" || !Array.isArray(donnees.elements)) return ["inventaire illisible : « elements » doit être une liste"];
  const ids = new Set();
  for (const e of donnees.elements) {
    const ou = `élément ${e && e.id ? e.id : "sans identifiant"}`;
    if (!e || typeof e.id !== "string" || !/^[a-z-]+:.+/.test(e.id)) {
      erreurs.push(`${ou} : identifiant absent ou mal formé (attendu « type:clé »)`);
      continue;
    }
    if (ids.has(e.id)) erreurs.push(`${ou} : identifiant en double`);
    ids.add(e.id);
    if (!TYPES.has(e.type)) erreurs.push(`${ou} : type inconnu « ${e.type} »`);
    if (!NIVEAUX.includes(e.niveau)) erreurs.push(`${ou} : niveau inconnu « ${e.niveau} »`);
    if (e.niveau === "a-confirmer" && !e.raison) erreurs.push(`${ou} : « à confirmer » sans raison`);
    for (const s of e.sources || []) {
      if (!s || !s.chemin) erreurs.push(`${ou} : source sans chemin`);
      else if (/^([a-zA-Z]:|[\\/])/.test(s.chemin) || s.chemin.split("/").includes("..")) erreurs.push(`${ou} : source hors du projet (${s.chemin})`);
      if (s && s.extrait && s.extrait.length > EXTRAIT_MAX) erreurs.push(`${ou} : extrait de plus de ${EXTRAIT_MAX} caractères`);
    }
  }
  for (const e of donnees.elements) {
    for (const l of (e && e.liens) || []) if (!ids.has(l)) erreurs.push(`élément ${e.id} : lien vers un identifiant inconnu (${l})`);
    for (const r of (e && e.relations) || []) if (!NATURES.has(r.nature)) erreurs.push(`élément ${e.id} : nature de lien inconnue « ${r.nature} »`);
  }
  return erreurs;
}

module.exports = { Element, Inventaire, identifiant, normaliser, valider, TYPES, NATURES, NIVEAUX, EXTRAIT_MAX };
