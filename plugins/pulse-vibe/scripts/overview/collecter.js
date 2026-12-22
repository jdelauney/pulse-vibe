// Pulse – collecte des faits de la visite (/pulse:overview), en lecture seule : documents Pulse, scénarios des specs,
// tests qui les citent, glossaire, dépendances. Aucune exécution du projet, aucune connexion à une base.
//
// Une classe par source (SourceBrief, SourcePrd, SourceReferentiel, SourceUs, SourceSpec, SourcePlan, SourceTests,
// SourceFichesTest, SourceHistorique, SourceGlossaire, SourceTechnique, SourcePaquets (services extérieurs : services.js), SourcePack, SourceMemoire), lancées par Collecte
// dans cet ordre. SourceHistorique lit les 200 derniers enregistrements Git (lecture seule) : un « feat(T3): … » va à
// l'US dont le plan contient T3. SourceTechnique relève aussi la mise en ligne (site du CLAUDE.md, contrôles automatiques). SourcePack lance le
// module de visite du pack de pile déclaré (option « pack » : son chemin, ligne overview: de son info ; pack.js), puis
// le lecteur commun (lecteur/index.js) pour les langages que le pack n'a pas lus (tout le code sans pack, ou si le pack
// échoue), et fusionne ce qu'ils relèvent dans le code, le pack d'abord ; puis chaque élément du code est rattaché à une US : par un test étiqueté qui
// l'importe (à cinq fichiers près, liens vers les écrans compris, puis deux pas le long des liens du pack ; un titre « US-XXX – … » sans numéro de scénario rattache aussi son
// fichier), sinon par le plan de l'US qui nomme son fichier. Puis les écarts :
//   - une décision ou un piège de la mémoire dont un fichier ancré a changé ou disparu depuis (memoire --a-revoir) : « à confirmer » ;
//   - « à confirmer » (avec la raison) : US annoncée dont la fiche manque, fiche absente de la liste des US, critère
//     illisible, scénario sans critère correspondant, test qui cite un scénario décrit nulle part, deux acteurs aux noms
//     proches ;
//   - details.ecart = "non-repere" : scénario automatisé (étiquette unitaire, integration ou bout-en-bout) qu'aucun test
//     ne cite ; "non-decrit" : test qui cite un scénario inconnu, écran, action ou traitement rattaché à aucune US.
// Repéré = cité par un test (étiquette US-XXX-n dans le fichier de test) ; une tâche cochée dans un plan ne suffit pas.
// Jamais lus : fichiers d'environnement (.env*, .env.example compris), node_modules et dossiers de construction, .git,
// fichiers de plus de 1 Mo. Chaque fichier lu ou écarté est compté dans meta.perimetre (sans nommer les écartés).
//
// Module : Collecte (new Collecte(racine, options).lancer() → Inventaire), SOURCES.
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { Element, Inventaire, identifiant, normaliser } = require("./format");
const { lireScenarios, lireCriteres } = require("./gherkin");
const { paquetsDesManifestes, serviceDuPaquet, serviceDeLHote, hotesDuTexte, servicesCites } = require("./services");
const { CODE: CODE_ADRESSES, langageDe } = require("./lecteur/langages");
const { DOSSIERS_IGNORES } = require("../chemins-sensibles");
const { FICHIER_DE_TEST } = require("../preuve");
const { lancerPack, filtrerElements } = require("./pack");
// Le lecteur commun : il lit le code dans n'importe quel langage reconnu, seul ou à côté du pack de pile.
const LECTEUR_COMMUN = path.join(__dirname, "lecteur", "index.js");
const { dependances } = require("./graphe");
const { normaliserUs } = require("../constats");
const { lireMemoire } = require("./memoire");
const { aRevoir } = require("../memoire-controle");

const SEUIL_COMPLEXITE = 10;
const COMPLEXITES_VUES = 10;

const TAILLE_MAX = 1024 * 1024;
const FICHIER_ENV = /(^|\/)\.env(\..*)?$|(^|\/)\.dev\.vars$|(^|\/)\.envrc$/i;
const NIVEAUX_AUTOMATISES = ["unitaire", "integration", "bout-en-bout"];
// Éléments du code rattachés à une US ; sans rattachement, les trois premiers sont « repérés sans être décrits ».
const RATTACHABLES = ["ecran", "action", "cas", "lecture", "stockage", "adaptateur", "champ", "entree"];
// Éléments du code auxquels une décision ou un piège s'ancre par son fichier (un champ ou un réglage n'a pas de fiche à lui).
const ANCRABLES = ["ecran", "entree", "action", "lecture", "cas", "entite", "stockage", "adaptateur", "port", "regles", "classe", "table"];
const SANS_US_EST_UN_ECART = ["ecran", "action", "cas"];
// Un parcours de bout en bout atteint une action en cinq fichiers : page, liste, tableau, fenêtre de suppression, action.
const PROFONDEUR_IMPORTS = 5;
// Puis deux pas le long des liens du pack : une page ouverte par un lien mène à ses actions, une action à ses champs.
const PAS_RELATIONS = 2;
const NATURES_SUIVIES = ["appelle", "lit", "contient"];

const versSlash = (f) => f.split(path.sep).join("/");
const lignesDe = (texte) => String(texte || "").split(/\r?\n/);
/** Les cellules d'une ligne de tableau Markdown, ou null (séparateur ou autre ligne). */
function cellules(ligne) {
  if (!/^\s*\|/.test(ligne) || /^\s*\|[\s:|-]+\|\s*$/.test(ligne)) return null;
  return ligne.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}
/** L'index de la ligne de titre qui correspond, ou -1. */
const titre = (lignes, re) => lignes.findIndex((l) => re.test(l));
/** Les lignes d'une section (après son titre, jusqu'au titre suivant de même niveau ou plus haut). */
function section(lignes, re) {
  const debut = titre(lignes, re);
  if (debut < 0) return [];
  const niveau = (/^(#+)/.exec(lignes[debut]) || ["", "##"])[1].length;
  const res = [];
  for (let i = debut + 1; i < lignes.length; i++) {
    const m = /^(#+)\s/.exec(lignes[i]);
    if (m && m[1].length <= niveau) break;
    res.push({ texte: lignes[i], ligne: i + 1 });
  }
  return res;
}
const nettoyer = (s) => String(s || "").replace(/\*\*/g, "").replace(/`/g, "").replace(/\{\{[^}]*\}\}/g, "").trim();
const vide = (s) => !nettoyer(s) || /^[—–-]+$/.test(nettoyer(s));
/** Clé d'un nom de personne ou d'objet : normalisé, sans « s », « e » ou « es » final (client, cliente, clients). */
const cleNom = (s) => normaliser(s).replace(/(es|s|e)$/, "");

function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

class Collecte {
  /** pack : le module de visite du pack de pile, complété par le lecteur commun (lecteur/index.js) pour les langages
   *  qu'il ne lit pas ; vide, le lecteur commun seul ; false, aucune lecture du code. */
  constructor(racine, { maintenant = new Date(), versionPulse = "", pack = "" } = {}) {
    this.racine = path.resolve(racine);
    this.cheminPack = pack === false || pack === LECTEUR_COMMUN ? "" : pack || "";
    this.lecteurCommun = pack !== false;
    this.imports = {};
    // Les imports écrits dans le code, sans les liens d'une page vers une autre, et les pages qu'un fichier enveloppe :
    // lus par scripts/impact.js ; null sans pack ou avec un pack qui ne les donne pas.
    this.importsReels = null;
    this.enveloppes = {};
    this.fichiersPlan = new Map();
    this.testsUs = new Map();
    this.tachesUs = new Map();
    this.inventaire = new Inventaire({ etat: "fini", date: maintenant.toISOString(), versionPulse, pack: null, perimetre: { lus: {}, exclus: 0, illisibles: [] } });
    this.fichiers = null;
  }

  /** Tous les fichiers du projet (Git : suivis et non ignorés ; sinon parcours du dossier), chemins relatifs. */
  listerFichiers() {
    if (this.fichiers) return this.fichiers;
    const r = spawnSync("git", ["ls-files", "-c", "-o", "--exclude-standard", "-z"], { cwd: this.racine, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, windowsHide: true });
    let liste;
    if (!r.error && r.status === 0) liste = r.stdout.split("\0").filter(Boolean);
    else {
      liste = [];
      const parcourir = (dossier) => {
        let entrees = [];
        try {
          entrees = fs.readdirSync(path.join(this.racine, dossier), { withFileTypes: true });
        } catch {
          return;
        }
        for (const e of entrees) {
          const rel = dossier ? `${dossier}/${e.name}` : e.name;
          if (e.isDirectory()) {
            if (!DOSSIERS_IGNORES.has(e.name)) parcourir(rel);
          } else if (e.isFile()) liste.push(rel);
        }
      };
      parcourir("");
    }
    liste = liste.filter((f) => !f.split("/").some((p) => DOSSIERS_IGNORES.has(p)));
    // Les fichiers d'environnement sont comptés comme écartés, jamais lus ni nommés.
    this.inventaire.meta.perimetre.exclus += liste.filter((f) => FICHIER_ENV.test(f)).length;
    this.fichiers = liste.filter((f) => !FICHIER_ENV.test(f));
    return this.fichiers;
  }

  /** Le texte d'un fichier du projet, ou null ; compte la lecture dans le périmètre. Les fichiers d'environnement ne sont jamais lus. */
  lire(rel) {
    const p = this.inventaire.meta.perimetre;
    if (FICHIER_ENV.test(rel)) {
      p.exclus++;
      return null;
    }
    const chemin = path.join(this.racine, rel);
    let taille;
    try {
      taille = fs.statSync(chemin).size;
    } catch {
      return null;
    }
    if (taille > TAILLE_MAX) {
      p.illisibles.push(`${rel} (plus de 1 Mo)`);
      return null;
    }
    try {
      const texte = fs.readFileSync(chemin, "utf8");
      const dossier = rel.includes("/") ? rel.split("/").slice(0, rel.startsWith("aidd_docs/") ? 2 : 1).join("/") : ".";
      p.lus[dossier] = (p.lus[dossier] || 0) + 1;
      return texte;
    } catch {
      p.illisibles.push(rel);
      return null;
    }
  }

  /** Le texte d'un fichier de code, lu pour ses adresses en ligne : 300 Ko au plus, compté dans le périmètre. */
  lireCode(rel) {
    try {
      if (fs.statSync(path.join(this.racine, rel)).size > 300 * 1024) return "";
    } catch {
      return "";
    }
    return this.lire(rel) || "";
  }

  ajouter(donnees) {
    return this.inventaire.ajouter(donnees instanceof Element ? donnees : new Element(donnees));
  }

  /** L'acteur d'un nom (créé au besoin), regroupé avec ses variantes (client, cliente, clients). */
  acteur(nom, source) {
    const n = nettoyer(nom);
    if (!n) return null;
    const id = identifiant("acteur", cleNom(n));
    this.ajouter({ id, type: "acteur", titre: n.charAt(0).toUpperCase() + n.slice(1), sources: source ? [source] : [] });
    return id;
  }

  lancer() {
    for (const S of SOURCES) new S(this).lire();
    this.rattacher();
    this.ecarts();
    this.inventaire.nettoyer();
    return this.inventaire;
  }

  /** Les fichiers atteints depuis un fichier en suivant ses imports (graphe du pack), lui compris. */
  atteints(depart, profondeur = PROFONDEUR_IMPORTS) {
    const vus = new Set([depart]);
    let front = [depart];
    for (let i = 0; i < profondeur && front.length; i++) {
      const suivant = [];
      for (const f of front) for (const g of this.imports[f] || []) if (!vus.has(g)) vus.add(g), suivant.push(g);
      front = suivant;
    }
    return vus;
  }

  /** Chaque élément du code relié à son US : test étiqueté qui l'importe, sinon plan qui nomme son fichier. */
  rattacher() {
    const inv = this.inventaire;
    const code = [...inv.elements.values()].filter((e) => RATTACHABLES.includes(e.type) && e.sources.length);
    if (!code.length) return;
    const parFichier = new Map();
    for (const e of code) {
      const f = e.sources[0].chemin;
      if (!parFichier.has(f)) parFichier.set(f, []);
      parFichier.get(f).push(e);
    }
    const rattache = new Set();
    const parTest = new Map([...this.testsUs].map(([f, s]) => [f, new Set(s)]));
    for (const t of inv.parType("test")) {
      const us = t.liens.map((l) => inv.get(l)).filter((s) => s && s.type === "scenario").flatMap((s) => s.liens.filter((l) => l.startsWith("us:")));
      const f = t.sources[0].chemin;
      if (!parTest.has(f)) parTest.set(f, new Set());
      for (const u of us) parTest.get(f).add(u);
    }
    for (const [fichierTest, ensemble] of parTest) {
      const us = [...ensemble];
      if (!us.length) continue;
      // Les éléments atteints, puis ce qu'ils appellent, lisent ou demandent (liens du pack), deux pas au plus :
      // une page atteinte par un lien mène à ses actions, une action à ses champs.
      let front = [];
      for (const f of this.atteints(fichierTest)) front.push(...(parFichier.get(f) || []));
      const vus = new Set();
      for (let pas = 0; pas <= PAS_RELATIONS && front.length; pas++) {
        const suivant = [];
        for (const e of front) {
          if (vus.has(e.id)) continue;
          vus.add(e.id);
          for (const u of us) e.relier(u), inv.get(u) && inv.get(u).relier(e.id);
          rattache.add(e.id);
          for (const r of e.relations || []) {
            const cible = NATURES_SUIVIES.includes(r.nature) && inv.get(r.vers);
            if (cible && RATTACHABLES.includes(cible.type)) suivant.push(cible);
          }
        }
        front = suivant;
      }
    }
    for (const [usId, fichiers] of this.fichiersPlan) {
      const u = inv.get(identifiant("us", usId));
      if (!u) continue;
      for (const f of fichiers) {
        for (const e of parFichier.get(f) || []) {
          if (rattache.has(e.id)) continue;
          e.relier(u.id);
          u.relier(e.id);
          e.details = { ...(e.details || {}), rattachement: "plan" };
        }
      }
    }
    for (const e of code) {
      if (!SANS_US_EST_UN_ECART.includes(e.type) || e.liens.some((l) => l.startsWith("us:"))) continue;
      e.details = { ...(e.details || {}), ecart: "non-decrit" };
      if (!e.raison) e.raison = "Repéré dans le code ; aucun test étiqueté ni aucun plan ne le relie à une fonctionnalité.";
    }
  }

  ecarts() {
    const inv = this.inventaire;
    // Deux acteurs aux noms proches : peut-être la même personne.
    const acteurs = inv.parType("acteur");
    for (let i = 0; i < acteurs.length; i++) {
      for (let j = i + 1; j < acteurs.length; j++) {
        const a = acteurs[i].id.slice(7);
        const b = acteurs[j].id.slice(7);
        if (Math.min(a.length, b.length) >= 6 && distance(a, b) <= 2) {
          acteurs[j].aConfirmer(`Nom proche de « ${acteurs[i].titre} » : s'agit-il de la même personne ?`);
        }
      }
    }
    // Fonctionnalités du PRD et US de même titre (normalisé) : reliées dans les deux sens.
    for (const f of inv.parType("fonctionnalite")) {
      for (const u of inv.parType("us")) if (normaliser(u.titre) === f.id.slice("fonctionnalite:".length)) f.relier(u.id), u.relier(f.id);
    }
    // Scénarios automatisés qu'aucun test ne cite.
    for (const s of inv.parType("scenario")) {
      const auto = s.details && NIVEAUX_AUTOMATISES.includes(s.details.niveauTest);
      const teste = inv.parType("test").some((t) => t.liens.includes(s.id));
      if (auto && !teste && s.niveau !== "a-confirmer") s.details = { ...s.details, ecart: "non-repere" };
    }
  }
}

class Source {
  constructor(collecte) {
    this.c = collecte;
  }
}

class SourceBrief extends Source {
  lire() {
    const rel = "docs/brief.md";
    const texte = this.c.lire(rel);
    if (texte === null) return;
    const lignes = lignesDe(texte);
    const t = titre(lignes, /^#\s+Brief\s*[–—-]\s*(.+)$/);
    const nom = t >= 0 ? nettoyer(/^#\s+Brief\s*[–—-]\s*(.+)$/.exec(lignes[t])[1]) : "";
    const phrase = section(lignes, /^##\s+En une phrase/i).find((l) => !vide(l.texte) && !l.texte.startsWith(">"));
    this.c.ajouter({
      id: "application:application",
      type: "application",
      titre: nom || "Votre application",
      sources: [{ chemin: rel, ligne: t >= 0 ? t + 1 : 1, extrait: phrase ? phrase.texte : lignes[t] }],
      details: phrase ? { resume: nettoyer(phrase.texte) } : {},
    });
    for (const l of section(lignes, /^##\s+Les acteurs/i)) {
      const c = cellules(l.texte);
      if (!c || vide(c[0]) || /^acteur$/i.test(c[0])) continue;
      const id = this.c.acteur(c[0], { chemin: rel, ligne: l.ligne, extrait: l.texte });
      const e = this.c.inventaire.get(id);
      e.details = { ...(e.details || {}), quiEst: nettoyer(c[1]) || undefined, veut: nettoyer(c[2]) || undefined };
    }
  }
}

class SourcePrd extends Source {
  lire() {
    const rel = "docs/prd.md";
    const texte = this.c.lire(rel);
    if (texte === null) return;
    const lignes = lignesDe(texte);
    const vision = section(lignes, /^##\s+\d*\.?\s*Vision/i).find((l) => !vide(l.texte) && !l.texte.startsWith(">"));
    const app = this.c.inventaire.get("application:application");
    if (app && vision) app.details = { ...(app.details || {}), vision: nettoyer(vision.texte) };
    else if (!app) {
      const t = titre(lignes, /^#\s+PRD\s*[–—-]/);
      this.c.ajouter({ id: "application:application", type: "application", titre: t >= 0 ? nettoyer(lignes[t].replace(/^#\s+PRD\s*[–—-]\s*/, "")) : "Votre application", sources: [{ chemin: rel, ligne: t + 1 || 1 }], details: vision ? { vision: nettoyer(vision.texte) } : {} });
    }
    for (const l of section(lignes, /^##\s+\d*\.?\s*Utilisateurs/i)) {
      const c = cellules(l.texte);
      if (!c || vide(c[0]) || /^profil$/i.test(c[0])) continue;
      this.c.acteur(c[0], { chemin: rel, ligne: l.ligne, extrait: l.texte });
    }
    for (const l of section(lignes, /^##\s+\d*\.?\s*P[ée]rim[èe]tre/i)) {
      const c = cellules(l.texte);
      if (!c || c.length < 3 || /^priorit/i.test(c[0])) continue;
      const priorite = nettoyer(c[0]).replace(/\s*\(.*\)$/, "");
      for (const f of nettoyer(c[2]).split(/\s*(?:;|·|<br>|,(?![^(]*\)))\s*/).filter((x) => x && !vide(x))) {
        this.c.ajouter({ id: identifiant("fonctionnalite", f), type: "fonctionnalite", titre: f, sources: [{ chemin: rel, ligne: l.ligne, extrait: l.texte }], details: { priorite }, liens: ["application:application"] });
      }
    }
  }
}

class SourceReferentiel extends Source {
  lire() {
    const rel = "docs/user-stories.md";
    const texte = this.c.lire(rel);
    if (texte === null) return;
    this.c.referentiel = new Map();
    const lignes = lignesDe(texte);
    for (const l of section(lignes, /^##\s+Groupes\s*$/i)) {
      const c = cellules(l.texte);
      if (!c || c.length < 2 || /^groupe$/i.test(c[0]) || vide(c[0])) continue;
      const epic = (/aidd_docs\/tasks\/([^/`]+)/.exec(c[1]) || [])[1] || normaliser(c[0]);
      this.c.ajouter({ id: identifiant("groupe", epic), type: "groupe", titre: nettoyer(c[0]), sources: [{ chemin: rel, ligne: l.ligne, extrait: l.texte }], details: { objectif: nettoyer(c[2]) || undefined, dossier: epic } });
    }
    let epic = null;
    lignes.forEach((ligne, i) => {
      const g = /^##\s+Groupe\s*[–—-]\s*(.+?)\s*\(`?([^`)]+)`?\)\s*$/.exec(ligne);
      if (g) {
        epic = g[2].trim();
        this.c.ajouter({ id: identifiant("groupe", epic), type: "groupe", titre: nettoyer(g[1]), sources: [{ chemin: rel, ligne: i + 1 }], details: { dossier: epic } });
        return;
      }
      if (/^##\s/.test(ligne)) epic = null;
      const c = cellules(ligne);
      if (!c || !/^US-\d+$/i.test(c[0])) return;
      const id = normaliserUs(c[0]);
      const acteur = this.c.acteur(c[2], { chemin: rel, ligne: i + 1, extrait: ligne });
      const fichier = c[6] || "";
      const lien = (/\(([^)]+\.md)\)/.exec(fichier) || [])[1];
      this.c.referentiel.set(id, { lien, enAttente: /en attente/i.test(c[3] || ""), ligne: i + 1 });
      this.c.ajouter({
        id: identifiant("us", id),
        type: "us",
        titre: nettoyer(c[1]),
        sources: [{ chemin: rel, ligne: i + 1, extrait: ligne }],
        liens: [acteur, epic && identifiant("groupe", epic)].filter(Boolean),
        details: { priorite: nettoyer(c[3]) || undefined, taille: nettoyer(c[4]) || undefined, dependDe: vide(c[5]) ? undefined : nettoyer(c[5]), groupe: epic || undefined },
      });
    });
    const ids = (re) => {
      const s = section(lignes, re).filter((l) => !l.texte.trimStart().startsWith(">"));
      return [...new Set((s.map((l) => l.texte).join(" ").match(/US-\d+/gi) || []).map(normaliserUs))];
    };
    this.c.inventaire.meta.parcours = ids(/^##\s+Parcours utilisateur/i);
    this.c.inventaire.meta.ordre = ids(/^##\s+Ordre de r[ée]alisation/i);
  }
}

/** Les fichiers d'US, de spec et de plan de aidd_docs/tasks/<epic>/, par US. */
function fichiersDesUs(collecte) {
  const parUs = new Map();
  for (const f of collecte.listerFichiers()) {
    const m = /^aidd_docs\/tasks\/([^/]+)\/((PLAN-SPEC-|SPEC-)?US-(\d+)-[^/]*\.md)$/i.exec(f);
    if (!m) continue;
    const id = normaliserUs(m[4]);
    if (!parUs.has(id)) parUs.set(id, { epic: m[1] });
    const sorte = m[3] ? (/^PLAN/i.test(m[3]) ? "plan" : "spec") : "us";
    parUs.get(id)[sorte] = f;
  }
  return parUs;
}

class SourceUs extends Source {
  lire() {
    const parUs = fichiersDesUs(this.c);
    this.c.fichiersUs = parUs;
    const ref = this.c.referentiel;
    for (const [id, f] of parUs) {
      if (!f.us) continue;
      const texte = this.c.lire(f.us);
      if (texte === null) continue;
      const lignes = lignesDe(texte);
      const t = titre(lignes, /^#\s+US-\d+\s*[–—-]/);
      const recit = lignes.findIndex((l) => /\*\*En tant que\*\*/i.test(l));
      const m = recit >= 0 ? /\*\*En tant que\*\*\s*(.+?),?\s*\*\*je souhaite\*\*\s*(.+?)\s*\*\*afin de?\*\*\s*(.+?)\.?\s*$/i.exec(lignes[recit]) : null;
      const usId = identifiant("us", id);
      const acteur = m ? this.c.acteur(m[1], { chemin: f.us, ligne: recit + 1, extrait: lignes[recit] }) : null;
      const us = this.c.ajouter({
        id: usId,
        type: "us",
        titre: t >= 0 ? nettoyer(lignes[t].replace(/^#\s+US-\d+\s*[–—-]\s*/, "")) : id,
        sources: [{ chemin: f.us, ligne: t >= 0 ? t + 1 : 1, extrait: m ? lignes[recit] : undefined }],
        liens: [acteur, identifiant("groupe", f.epic)].filter(Boolean),
        details: m ? { action: nettoyer(m[2]), objectif: nettoyer(m[3]) } : {},
      });
      us.details = { ...(us.details || {}), groupe: us.details && us.details.groupe ? us.details.groupe : f.epic, fichier: f.us };
      if (!this.c.inventaire.get(identifiant("groupe", f.epic))) this.c.ajouter({ id: identifiant("groupe", f.epic), type: "groupe", titre: f.epic, sources: [{ chemin: `aidd_docs/tasks/${f.epic}` }] });
      if (ref && !ref.has(id)) us.aConfirmer("Cette fiche existe, mais l'US manque dans la liste des user stories (docs/user-stories.md).");
      let r = 0;
      for (const l of section(lignes, /^##\s+R[èe]gles?\(?s?\)? m[ée]tier/i)) {
        const b = /^\s*-\s+(.+)$/.exec(l.texte);
        if (!b || vide(b[1])) continue;
        r++;
        this.c.ajouter({ id: identifiant("regle", `${id}-R${r}`), type: "regle", titre: nettoyer(b[1].replace(/\s+—\s+\*[^*]+\*\s*$/, "")), sources: [{ chemin: f.us, ligne: l.ligne, extrait: l.texte }], liens: [usId] });
        us.relier(identifiant("regle", `${id}-R${r}`));
      }
      for (const c of lireCriteres(texte)) {
        const cid = identifiant("critere", `${id}-${c.n}`);
        const e = this.c.ajouter({
          id: cid,
          type: "critere",
          titre: c.intitule,
          sources: [{ chemin: f.us, ligne: c.ligne, extrait: c.texte }],
          liens: [usId],
          details: { n: c.n, contexte: c.contexte || undefined, action: c.action || undefined, resultat: c.resultat || undefined },
        });
        if (!c.lisible) e.aConfirmer("Ce critère n'a pas la forme « Étant donné…, lorsque…, alors… » : ses étapes ne peuvent pas être dessinées.");
        us.relier(cid);
      }
    }
    // US annoncées dans la liste, dont la fiche manque alors que la liste y renvoie.
    if (ref) {
      for (const [id, r] of ref) {
        if (!r.lien || r.enAttente || (parUs.get(id) && parUs.get(id).us)) continue;
        const e = this.c.inventaire.get(identifiant("us", id));
        if (e) e.aConfirmer(`La liste des user stories renvoie vers sa fiche (${r.lien}), introuvable.`);
      }
    }
  }
}

class SourceSpec extends Source {
  lire() {
    for (const [id, f] of this.c.fichiersUs || []) {
      if (!f.spec) continue;
      const texte = this.c.lire(f.spec);
      if (texte === null) continue;
      const usId = identifiant("us", id);
      const us = this.c.inventaire.get(usId) || this.c.ajouter({ id: usId, type: "us", titre: id, sources: [{ chemin: f.spec, ligne: 1 }] });
      const brouillon = /\*\*Statut\*\*\s*:\s*brouillon/i.test(texte) || /\bTBD:/.test(texte);
      us.details = { ...(us.details || {}), spec: { fichier: f.spec, etat: brouillon ? "brouillon" : "verrouillee" } };
      const lu = lireScenarios(texte);
      let sansEtiquette = 0;
      for (const s of lu.scenarios) {
        const ids = s.ids.length ? s.ids : [`${id}-s${++sansEtiquette}`];
        for (const sid of ids) {
          const e = this.c.ajouter({
            id: identifiant("scenario", sid),
            type: "scenario",
            titre: s.titre,
            sources: [{ chemin: f.spec, ligne: s.ligne, extrait: s.titre }],
            liens: [usId],
            details: {
              niveauTest: s.niveau || undefined,
              regle: s.regle || undefined,
              etapes: s.etapes.map((x) => ({ sorte: x.sorte, mot: x.mot, texte: x.texte, ligne: x.ligne })),
              exemples: s.exemples && s.exemples.length ? s.exemples.map((x) => x.texte) : undefined,
            },
          });
          us.relier(e.id);
          if (!s.ids.length) {
            e.aConfirmer("Ce scénario n'a pas d'étiquette @US-XXX-n : aucun test ne peut s'y rattacher.");
            continue;
          }
          const n = Number(sid.split("-").pop());
          if (normaliserUs(sid.split("-").slice(0, 2).join("-")) !== id) {
            e.aConfirmer(`Étiquette d'une autre US (${sid}) dans la spec de ${id}.`);
            continue;
          }
          const critere = this.c.inventaire.get(identifiant("critere", `${id}-${n}`));
          if (critere) e.relier(critere.id), critere.relier(e.id);
          else if (f.us) e.aConfirmer(`Aucun critère n° ${n} dans l'US : ce scénario ne correspond à rien de décrit dans sa fiche.`);
        }
      }
      if (lu.fonctionnalite) us.details.fonctionnalite = lu.fonctionnalite.titre;
    }
  }
}

class SourcePlan extends Source {
  lire() {
    for (const [id, f] of this.c.fichiersUs || []) {
      if (!f.plan) continue;
      const texte = this.c.lire(f.plan);
      if (texte === null) continue;
      const cases = texte.match(/^\s*-\s*\[( |x|X)\]\s*\*{0,2}T\d+/gm) || [];
      for (const c of cases) this.c.tachesUs.set(/T\d+/.exec(c)[0], identifiant("us", id));
      const faites = cases.filter((c) => /\[(x|X)\]/.test(c)).length;
      const us = this.c.inventaire.get(identifiant("us", id));
      if (us) us.details = { ...(us.details || {}), plan: { fichier: f.plan, taches: cases.length, faites } };
      // Les fichiers du code nommés par le plan (`src/…`), pour rattacher ce qu'ils contiennent à l'US.
      const nommes = new Set((texte.match(/`[^`\s]+\/[^`\s]+\.[a-z]{1,5}`/gi) || []).map((x) => x.slice(1, -1).replace(/^\.\//, "")));
      if (nommes.size) this.c.fichiersPlan.set(id, nommes);
    }
  }
}

class SourceTests extends Source {
  lire() {
    const inv = this.c.inventaire;
    for (const f of this.c.listerFichiers()) {
      if (!FICHIER_DE_TEST.test(f) || /^aidd_docs\//.test(f) || /\.(md|json|snap|png|jpe?g|svg)$/i.test(f)) continue;
      const texte = this.c.lire(f);
      if (texte === null) continue;
      lignesDe(texte).forEach((ligne, i) => {
        // Titre de test qui cite une US sans numéro de scénario (« US-001 – … », tests générés) : le fichier reste
        // rattaché à l'US, pour le code qu'il importe ; il ne repère aucun scénario.
        for (const m of ligne.matchAll(/\b(US-\d+)(?![-\d])/gi)) {
          const us = normaliserUs(m[1]);
          if (!inv.get(identifiant("us", us))) continue;
          if (!this.c.testsUs.has(f)) this.c.testsUs.set(f, new Set());
          this.c.testsUs.get(f).add(identifiant("us", us));
        }
        for (const m of ligne.matchAll(/\b(US-\d+)-(\d+)(?!\d)/gi)) {
          const sid = `${normaliserUs(m[1])}-${m[2]}`;
          const scenario = inv.get(identifiant("scenario", sid));
          const titreTest = (/(?:test|it|describe|scenario)(?:\.\w+)?\(\s*(['"`])(.+?)\1/.exec(ligne) || [])[2] || ligne.trim();
          const t = this.c.ajouter({ id: identifiant("test", `${sid}@${f}`), type: "test", titre: nettoyer(titreTest).slice(0, 120), niveau: "repere", sources: [{ chemin: f, ligne: i + 1, extrait: ligne }] });
          if (scenario) {
            t.relier(scenario.id);
            scenario.relier(t.id).repere();
            const us = inv.get(identifiant("us", normaliserUs(m[1])));
            if (us && us.niveau !== "a-confirmer") us.repere();
          } else {
            t.aConfirmer(`Ce test cite le scénario ${sid}, décrit dans aucune spec.`);
            t.details = { ecart: "non-decrit", scenario: sid };
          }
        }
      });
    }
  }
}

/** Les fiches de test à la main (SMOKE-TEST-US-XXX-*.md), reliées à leur US. */
class SourceFichesTest extends Source {
  lire() {
    for (const f of this.c.listerFichiers()) {
      const m = /^aidd_docs\/tasks\/[^/]+\/(SMOKE-TEST-(US-\d+)[^/]*)\.md$/i.exec(f);
      if (!m) continue;
      const us = this.c.inventaire.get(identifiant("us", normaliserUs(m[2])));
      if (!us) continue;
      const texte = this.c.lire(f);
      if (texte === null) continue;
      const titre = nettoyer((/^#\s+(.+)$/m.exec(texte) || [])[1]) || m[1];
      const e = this.c.ajouter({ id: identifiant("fiche-test", m[1]), type: "fiche-test", titre, niveau: "decrit", sources: [{ chemin: f, ligne: 1 }], liens: [us.id] });
      us.relier(e.id);
    }
  }
}

/** Les enregistrements Git rattachés aux US par leurs tâches (« feat(T3): … »), et la date du dernier. */
class SourceHistorique extends Source {
  lire() {
    const r = spawnSync("git", ["log", "-n", "200", "--format=%cs%x09%s"], { cwd: this.c.racine, encoding: "utf8", windowsHide: true });
    if (r.error || r.status !== 0) return;
    const lignes = r.stdout.split("\n").filter(Boolean);
    if (lignes.length) this.c.dernierEnregistrement = lignes[0].split("\t")[0];
    for (const l of lignes) {
      const [date, ...reste] = l.split("\t");
      const message = reste.join("\t");
      const taches = ((/^[a-z]+\(([^)]*)\)/i.exec(message) || [])[1] || "").match(/T\d+/g) || [];
      for (const usId of new Set(taches.map((t) => this.c.tachesUs.get(t)).filter(Boolean))) {
        const us = this.c.inventaire.get(usId);
        if (!us) continue;
        const h = ((us.details = us.details || {}).historique = us.details.historique || []);
        if (h.length < 20) h.push({ date, message: message.slice(0, 160) });
      }
    }
  }
}

class SourceGlossaire extends Source {
  lire() {
    const rel = "aidd_docs/memory/glossary.md";
    const texte = this.c.lire(rel);
    if (texte === null) return;
    const lignes = lignesDe(texte);
    let dansCommentaire = false;
    lignes.forEach((ligne, i) => {
      if (ligne.includes("<!--")) dansCommentaire = true;
      if (dansCommentaire) {
        if (ligne.includes("-->")) dansCommentaire = false;
        return;
      }
      const m = /^\s*(?:-\s*)?\*\*([^*]+)\*\*\s*:?\s*(.*)$/.exec(ligne);
      if (!m || vide(m[1])) return;
      const definition = nettoyer(m[2]) || nettoyer((lignes.slice(i + 1).find((l) => l.trim()) || "").replace(/^_.*_$/, ""));
      this.c.ajouter({ id: identifiant("objet", cleNom(m[1])), type: "objet", titre: nettoyer(m[1]), sources: [{ chemin: rel, ligne: i + 1, extrait: ligne }], details: definition ? { definition } : {} });
    });
  }
}

class SourceTechnique extends Source {
  lire() {
    const texte = this.c.lire("docs/technical.md") || "";
    const ligne = (cle) => nettoyer((new RegExp(`^\\*\\*${cle}\\*\\*\\s*:\\s*(.+)$`, "im").exec(texte) || [])[1]);
    const meta = this.c.inventaire.meta;
    meta.pack = (/^[a-z0-9-]+/.exec(ligne("Pack de pile Pulse")) || [])[0] || null;
    meta.technique = { base: ligne("Base") || undefined, hebergement: ligne("H[ée]bergement") || undefined };
    // Mise en ligne : l'adresse notée dans le CLAUDE.md du projet, les contrôles automatiques, le dernier enregistrement.
    const claude = this.c.lire("CLAUDE.md") || "";
    const site = (/Site en ligne\s*:\s*<?(https?:\/\/[^\s>)`*,]+)/i.exec(claude) || [])[1];
    const controles = this.c.listerFichiers().filter((f) => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(f) || f === ".gitlab-ci.yml");
    meta.miseEnLigne = { site: site || undefined, hebergement: meta.technique.hebergement, controles, dernier: this.c.dernierEnregistrement || undefined };
  }
}

/** Les services extérieurs (services.js) : bibliothèques des manifestes, adresses en ligne du code, services cités
 * dans « Services externes » de docs/technical.md. */
class SourcePaquets extends Source {
  lire() {
    const fichiers = this.c.listerFichiers();
    const service = (s, source, niveau, details = {}) => this.c.ajouter({ id: identifiant("service", s.id), type: "service", titre: s.nom, niveau, sources: [source], details: { role: s.role, ...details }, liens: ["application:application"] });
    // Les bibliothèques connues des manifestes, quel que soit le langage.
    const vus = new Map();
    for (const p of paquetsDesManifestes(fichiers, (f) => this.c.lire(f))) {
      const s = serviceDuPaquet(p.ecosysteme, p.nom);
      if (!s) continue;
      const paquets = vus.get(s.id) || [];
      if (!paquets.includes(p.nom)) paquets.push(p.nom);
      vus.set(s.id, paquets);
      service(s, { chemin: p.chemin, ligne: p.ligne, extrait: p.extrait }, "repere", { paquets });
    }
    // Les adresses en ligne écrites dans le code (hors tests, documents et dépendances embarquées).
    const hotes = new Map();
    for (const f of fichiers) {
      if (!CODE_ADRESSES.test(f) || FICHIER_DE_TEST.test(f) || /^(docs|aidd_docs|\.github|\.claude)\//.test(f) || /(^|\/)(vendor|third_party|target|\.venv|venv|public|dist|build)\//.test(f) || /\.min\.\w+$|\.d\.ts$|(^|\/)(package-lock|yarn\.lock|pnpm-lock|Cargo\.lock|composer\.lock|Gemfile\.lock|go\.sum|poetry\.lock)/.test(f)) continue;
      for (const h of hotesDuTexte(this.c.lireCode(f))) {
        const connu = serviceDeLHote(h.hote);
        const cle = connu ? connu.id : h.hote;
        if (hotes.has(cle) && hotes.get(cle).sources.length >= 3) continue;
        const entree = hotes.get(cle) || { connu, hote: h.hote, sources: [] };
        if (!entree.sources.some((x) => x.chemin === f)) entree.sources.push({ chemin: f, ligne: h.ligne, extrait: h.extrait });
        hotes.set(cle, entree);
      }
    }
    for (const [cle, e] of hotes) {
      if (e.connu) for (const src of e.sources) service(e.connu, src, "repere", { adresses: [e.hote] });
      else for (const src of e.sources) this.c.ajouter({ id: identifiant("service", cle), type: "service", titre: cle, niveau: "repere", sources: [src], details: { role: "service en ligne joint par le code" }, liens: ["application:application"] });
    }
    // Les services cités dans « Services externes » de docs/technical.md (ligne du tableau ou section).
    const rel = "docs/technical.md";
    const texte = this.c.lire(rel);
    if (texte === null) return;
    const lignes = lignesDe(texte);
    const citees = [];
    lignes.forEach((l, i) => {
      const c = cellules(l);
      if (c && /services?\s+ext[ée]rieurs?|services?\s+externes?/i.test(c[0] || "")) citees.push({ texte: c.slice(1).join(" "), ligne: i + 1 });
    });
    for (const x of section(lignes, /^#+\s+services?\s+(externes?|ext[ée]rieurs?)/i)) citees.push(x);
    for (const c of citees) for (const s of servicesCites(c.texte)) service(s, { chemin: rel, ligne: c.ligne, extrait: c.texte }, "decrit");
  }
}

/** Fusionne la sortie du pack (prioritaire) et celle du lecteur commun : éléments, graphe, dépendances, complexité. */
function fusionnerLectures(a, b) {
  if (!a) return b;
  if (!b) return a;
  const objets = (x, y) => ({ ...(y || {}), ...(x || {}) });
  const graphe = objets(a.fichiers, b.fichiers);
  const da = a.dependances || {};
  const db = b.dependances || {};
  return {
    elements: [...a.elements, ...b.elements],
    fichiers: graphe,
    illisibles: [...(a.illisibles || []), ...(b.illisibles || [])],
    dependances: a.dependances || b.dependances ? {
      ...db,
      ...da,
      imports: objets(da.imports, db.imports),
      paquets: objets(da.paquets, db.paquets),
      groupes: objets(da.groupes, db.groupes),
      mesures: objets(da.mesures, db.mesures),
      fourni: [...(da.fourni || []), ...(db.fourni || [])],
    } : undefined,
    complexite: [...(a.complexite || []), ...(b.complexite || [])],
    langages: objets(a.langages, b.langages),
  };
}

/** Les langages qu'un pack a lus : ceux des fichiers de son graphe, de ses groupes et de ses éléments (pile web entière
 *  pour JavaScript ou TypeScript). */
function langagesLus(sortie) {
  const vus = {};
  const compter = (f) => {
    const l = typeof f === "string" && langageDe(f);
    if (l) (vus[l.id] = vus[l.id] || { nom: l.nom, fichiers: new Set() }).fichiers.add(f);
  };
  for (const [f, liens] of Object.entries(sortie.fichiers || {})) (compter(f), Array.isArray(liens) && liens.forEach(compter));
  for (const f of Object.keys((sortie.dependances || {}).groupes || {})) compter(f);
  for (const e of sortie.elements || []) for (const s of (e && e.sources) || []) compter(s && s.chemin);
  // Un pack qui lit JavaScript ou TypeScript lit toute sa pile web : l'autre des deux, ses composants, ses styles.
  if (vus.typescript || vus.javascript) for (const id of ["typescript", "javascript", "vue", "svelte", "astro", "css", "html"]) vus[id] = vus[id] || { nom: null, fichiers: new Set() };
  return vus;
}

class SourcePack extends Source {
  lire() {
    const c = this.c;
    if (!c.cheminPack && !c.lecteurCommun) return;
    const meta = c.inventaire.meta;
    const fichiers = c.listerFichiers();
    // Le pack d'abord ; le lecteur commun lit ensuite les langages que le pack n'a pas lus (tout le code si le pack échoue).
    let sortiePack = null;
    let lus = {};
    if (c.cheminPack) {
      const r = lancerPack(c.cheminPack, { racine: c.racine, fichiers });
      if (r.ok) {
        sortiePack = r.sortie;
        lus = langagesLus(r.sortie);
      } else meta.perimetre.illisibles.push(`code de l'application (${r.raison}${c.lecteurCommun ? " ; lu par Pulse à la place" : ""})`);
    }
    let sortieCommune = null;
    if (c.lecteurCommun) {
      const r = lancerPack(LECTEUR_COMMUN, { racine: c.racine, fichiers, ignorer: Object.keys(lus) });
      if (r.ok) sortieCommune = r.sortie;
      else meta.perimetre.illisibles.push(`code de l'application (${r.raison.replace("module de visite du pack", "lecteur de Pulse")})`);
    }
    const sortie = fusionnerLectures(sortiePack, sortieCommune);
    if (!sortie) return;
    const { gardes, rejetes } = filtrerElements(sortie.elements);
    for (const e of gardes) c.ajouter({ ...e, niveau: e.niveau || "repere" });
    if (rejetes) meta.perimetre.illisibles.push(`${rejetes} élément${rejetes > 1 ? "s" : ""} du code mal formé${rejetes > 1 ? "s" : ""}, écarté${rejetes > 1 ? "s" : ""}`);
    for (const x of sortie.illisibles || []) if (typeof x === "string") meta.perimetre.illisibles.push(x);
    if (sortie.fichiers && typeof sortie.fichiers === "object") c.imports = sortie.fichiers;
    const langages = { ...(sortie.langages || {}) };
    for (const { nom, fichiers: f } of Object.values(lus)) if (nom) langages[nom] = (langages[nom] || 0) + f.size;
    meta.code = { pack: sortiePack ? meta.pack : null, lecteur: sortiePack ? (sortieCommune && sortieCommune.elements.length ? "pack+commun" : "pack") : "commun", elements: gardes.length };
    const langues = Object.entries(langages).filter(([k, v]) => typeof k === "string" && Number.isInteger(v) && v > 0);
    if (langues.length) meta.code.langages = Object.fromEntries(langues.slice(0, 30));
    // Lot K : boucles d'imports et sens à vérifier (graphe.js), fonctions les plus complexes (10 au plus).
    if (sortie.dependances && typeof sortie.dependances === "object") {
      meta.code.dependances = dependances(sortie.dependances);
      c.importsReels = sortie.dependances.imports || null;
      c.enveloppes = sortie.dependances.enveloppes || {};
    }
    if (Array.isArray(sortie.complexite)) {
      meta.code.complexite = sortie.complexite
        .filter((x) => x && typeof x.chemin === "string" && typeof x.nom === "string" && Number.isInteger(x.valeur) && x.valeur > SEUIL_COMPLEXITE && !/^([a-zA-Z]:|[\\/])/.test(x.chemin))
        .sort((a, b) => b.valeur - a.valeur)
        .slice(0, COMPLEXITES_VUES)
        .map(({ chemin, nom, ligne, valeur }) => ({ chemin, nom, ligne, valeur }));
    }
  }
}

/** Les décisions et les pièges de la mémoire, reliés au code et aux US qu'ils citent (memoire.js). */
class SourceMemoire extends Source {
  lire() {
    const inv = this.c.inventaire;
    const faits = lireMemoire({ lire: (f) => this.c.lire(f), fichiers: this.c.listerFichiers() });
    if (!faits.length) return;
    const revoir = new Map(aRevoir(this.c.racine).map((r) => [r.ou, r.raison]));
    const code = [...inv.elements.values()].filter((e) => ANCRABLES.includes(e.type));
    for (const f of faits) {
      const e = this.c.ajouter({ id: identifiant(f.type, f.cle), type: f.type, titre: f.titre, sources: f.sources, details: { ...f.details, ...(f.fichiers.length ? { fichiers: f.fichiers } : {}) } });
      for (const us of f.us) if (inv.get(identifiant("us", us))) e.relier(identifiant("us", us));
      for (const x of code) if (x.sources.some((s) => f.fichiers.includes(s.chemin))) e.relier(x.id);
      for (const s of f.sources) {
        const raison = revoir.get(`${path.posix.basename(s.chemin)}:${s.ligne}`);
        if (raison) e.aConfirmer(`Le code a changé depuis : ${raison}. Toujours vrai ? /pulse:memory aide à la relire.`);
      }
    }
  }
}

const SOURCES = [SourceBrief, SourcePrd, SourceReferentiel, SourceUs, SourceSpec, SourcePlan, SourceTests, SourceFichesTest, SourceHistorique, SourceGlossaire, SourceTechnique, SourcePaquets, SourcePack, SourceMemoire];

module.exports = { Collecte, SOURCES, cellules, cleNom };
