// Pulse Next.js – ce que le code dit, pour la visite (/pulse:overview) : écrans, points d'entrée, actions et leurs
// champs, lectures, traitements, objets du métier, accès aux informations, branchements aux services.
//
// L'architecture du pack fixe le rôle de chaque dossier (references/architecture.md) : un fichier se rattache à un rôle
// par son seul chemin, et une classe lit chaque rôle. Aucun fichier n'est exécuté.
//   app/**/page.tsx                         écran : adresse tirée du chemin (groupes retirés, [id] = « :id »), titre de metadata
//   app/**/route.ts                         point d'entrée : adresse et méthodes (GET, POST…)
//   proxy.ts                                lu pour le graphe des imports seulement (renvoi vers la connexion)
//   src/features/*/actions/*.action.ts      action : .metadata({ nom }), client (qui peut l'utiliser), schéma de .inputSchema()
//   src/features/*/schemas/*.schema.ts      champs du schéma Zod d'une action (premier niveau, type en mots)
//   src/features/*/queries/*.query.ts       lecture : fonctions exportées
//   src/core/*/use-cases/**                 traitement : classes exportées
//   src/core/*/*.entity.ts                  objet du métier : classes exportées
//   src/db/*/*.repository.ts                accès aux informations : classe, tables écrites et lues
//   src/adapters/<service>/*.adapter.ts     branchement à un service : classe, service
//   src/core/*/*.port.ts                    port : interfaces exportées et leurs méthodes (lot K)
//   src/core/*/*.rules.ts                   règles du métier : fonctions exportées (lot K)
//   autre classe exportée de src/           « classe » (lot K)
// Pour chaque classe (lot K) : la classe qu'elle étend, ses méthodes publiques et les paramètres de son constructeur ;
// liens « implemente » (port), « herite » (classe) et « utilise » (type d'un paramètre du constructeur), par leur nom.
// Les dépendances (lot K) : imports entre fichiers du projet (ligne, types seulement), paquets importés, groupe de chaque
// fichier, code fourni par Pulse ; et les fonctions dont la complexité dépasse 10 (complexite.js).
// Le graphe suit les imports, et les adresses écrites dans le code (parcours de bout en bout, liens) vers leurs écrans.
// Les liens entre éléments suivent ce graphe : écran → actions et lectures (trois fichiers au plus), action → traitements,
// accès et branchements (deux fichiers au plus), lecture → accès. Un fichier d'un de ces dossiers sans rien de reconnu
// donne un élément « fichier » à confirmer, avec la raison.
//
// Module : lireCode(fichiers, { lire, resolveur, tables, fourni }) → { elements, fichiers (graphe), illisibles, dependances,
// complexite } ; adresseDe(chemin). fourni(chemin) → vrai pour le code fourni par Pulse.
"use strict";

const path = require("path");
const L = require("./lexique");
const { lireClasses, lireInterfaces } = require("./classes");
const { complexites } = require("./complexite");
const { groupeDe } = require("./sens");

const SEUIL_COMPLEXITE = 10;
const COMPLEXITES_MAX = 50;
const estTest = (f) => /__tests__|\.(test|spec)\.[jt]sx?$/.test(f) || /^(e2e|tests?)\//.test(f);

const CLIENTS = { actionPublique: "tout le monde", actionConnectee: "une personne connectée", actionAdmin: "un administrateur" };
const ACCES_GROUPE = { "(public)": "tout le monde", "(connecte)": "une personne connectée", "(admin)": "un administrateur" };
const METHODES = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const TRANSFORMATIONS = { eurosEnCentimes: "montant en euros", saisieEnDate: "date", centimesEnSaisie: "montant en euros", Number: "nombre" };

/** « creerFacture » → « Créer facture » ; « DrizzleFactureRepository » → « Drizzle facture repository ». */
function humaniser(nom) {
  const mots = String(nom || "")
    .replace(/(Action|Query|UseCase)$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/^creer\b/, "créer")
    .trim();
  return mots.charAt(0).toUpperCase() + mots.slice(1);
}

/** L'adresse d'un écran ou d'un point d'entrée d'après son chemin dans app/. */
function adresseDe(chemin) {
  const parties = chemin.split("/").slice(1, -1).filter((p) => !/^\(.*\)$/.test(p) && !p.startsWith("@"));
  return "/" + parties.map((p) => p.replace(/^\[\[?\.{0,3}([^\]]+)\]?\]$/, ":$1")).join("/");
}

class Lecteur {
  constructor(code) {
    this.c = code;
  }
}

class LecteurEcrans extends Lecteur {
  accepte(f) {
    return /^app\/(.*\/)?page\.(tsx|jsx|ts|js)$/.test(f);
  }
  lire(f, j) {
    const adresse = adresseDe(f);
    let titre = "";
    for (const e of L.exportsNommes(j)) {
      if (e.nom !== "metadata" || e.debut < 0) continue;
      const lit = L.litteral(j.slice(e.debut, L.fermante(j, e.debut) + 1));
      if (lit && typeof lit.title === "string") titre = lit.title;
    }
    const groupe = (f.split("/").find((p) => ACCES_GROUPE[p]) || "");
    this.c.ajouter({ id: `ecran:${adresse}`, type: "ecran", titre: titre || `Page ${adresse}`, sources: [{ chemin: f, ligne: 1 }], details: { adresse, acces: ACCES_GROUPE[groupe] } });
    return true;
  }
}

class LecteurEntrees extends Lecteur {
  accepte(f) {
    return /^app\/(.*\/)?route\.(ts|js)$/.test(f);
  }
  lire(f, j) {
    const methodes = L.exportsNommes(j).map((e) => e.nom).filter((n) => METHODES.includes(n));
    if (!methodes.length) return false;
    const adresse = adresseDe(f);
    this.c.ajouter({ id: `entree:${adresse}`, type: "entree", titre: `Adresse ${adresse}`, sources: [{ chemin: f, ligne: L.exportsNommes(j)[0].ligne }], details: { adresse, methodes } });
    return true;
  }
}

class LecteurActions extends Lecteur {
  accepte(f) {
    return /^src\/features\/[^/]+\/actions\/.+\.(ts|js)$/.test(f) && !/__tests__|\.test\./.test(f);
  }
  lire(f, j) {
    let trouve = false;
    const imports = L.imports(j);
    for (const e of L.exportsNommes(j)) {
      if (e.sorte !== "const" || e.debut < 0) continue;
      const appels = L.appelsEnChaine(j, e.debut);
      const meta = appels.find((a) => a.nom === "metadata");
      const action = appels.find((a) => a.nom === "action");
      if (!meta && !action) continue;
      trouve = true;
      const nom = (meta && (L.litteral(meta.args) || {}).nom) || e.nom.replace(/Action$/, "");
      const client = appels[0].nom;
      const el = this.c.ajouter({ id: `action:${nom}`, type: "action", titre: humaniser(nom), sources: [{ chemin: f, ligne: e.ligne, extrait: `${e.nom} = ${appels.map((a) => a.nom).join(".")}` }], details: { nom, acces: CLIENTS[client] } });
      if (!CLIENTS[client]) (el.niveau = "a-confirmer"), (el.raison = `Client d'action inconnu (${client}) : qui peut lancer cette action n'est pas établi.`);
      const schema = appels.find((a) => a.nom === "inputSchema");
      const nomSchema = schema && schema.args && schema.args[0] && schema.args[0].type === "mot" ? schema.args[0].valeur : null;
      if (nomSchema) for (const ch of this.c.champs(f, nomSchema, imports)) el.relations.push({ vers: ch, nature: "contient" });
    }
    return trouve;
  }
}

class LecteurLectures extends Lecteur {
  accepte(f) {
    return /^src\/features\/[^/]+\/queries\/.+\.(ts|js)$/.test(f) && !/__tests__|\.test\./.test(f);
  }
  lire(f, j) {
    const fonctions = L.exportsNommes(j).filter((e) => e.sorte === "function" || e.sorte === "const");
    for (const e of fonctions) this.c.ajouter({ id: `lecture:${e.nom}`, type: "lecture", titre: humaniser(e.nom), sources: [{ chemin: f, ligne: e.ligne }], details: { nom: e.nom } });
    return fonctions.length > 0;
  }
}

class LecteurClasses extends Lecteur {
  constructor(code, type, motif) {
    super(code);
    this.type = type;
    this.motif = motif;
  }
  accepte(f) {
    return this.motif.test(f) && !/__tests__|\.test\./.test(f);
  }
  lire(f, j) {
    const cls = lireClasses(j).filter((c) => c.exportee);
    for (const c of cls) {
      const el = this.c.ajouter({ id: `${this.type}:${c.nom}`, type: this.type, titre: humaniser(c.nom.replace(/^Drizzle/, "").replace(/(Repository|Adapter)$/, "")), sources: [{ chemin: f, ligne: c.ligne }], details: detailsClasse(c) });
      this.c.classes.push({ el, c });
      if (this.type === "stockage") this.c.tablesTouchees(el, j);
      if (this.type === "adaptateur") el.liens.push(`service:${f.split("/")[2]}`);
    }
    return cls.length > 0;
  }
}

/** Méthodes en mots courts : « inserer(utilisateurId, donnees) ». */
const signature = (m) => `${m.nom}(${m.parametres.map((p) => p.nom).join(", ")})`;

function detailsClasse(c) {
  return {
    classe: c.nom,
    etend: c.etend || undefined,
    implemente: c.implemente.length ? c.implemente : undefined,
    methodes: c.methodes.length ? c.methodes.map(signature) : undefined,
    constructeur: c.constructeur.length ? c.constructeur.map((p) => (p.type ? `${p.nom}: ${p.type}` : p.nom)) : undefined,
  };
}

/** « FactureRepository » → « Stockage de facture » ; « PaiementPort » → « Paiement ». */
function titrePort(nom) {
  const base = humaniser(nom.replace(/(Repository|Port)$/, ""));
  return /Repository$/.test(nom) ? `Stockage de ${base.toLowerCase()}` : base;
}

class LecteurPorts extends Lecteur {
  accepte(f) {
    return /^src\/core\/[^/]+\/[^/]+\.port\.(ts|js)$/.test(f);
  }
  lire(f, j) {
    const ports = lireInterfaces(j).filter((i) => i.exportee);
    for (const i of ports) this.c.ajouter({ id: `port:${i.nom}`, type: "port", titre: titrePort(i.nom), sources: [{ chemin: f, ligne: i.ligne }], details: { interface: i.nom, methodes: i.methodes.length ? i.methodes.map(signature) : undefined } });
    return ports.length > 0;
  }
}

class LecteurRegles extends Lecteur {
  accepte(f) {
    return /^src\/core\/[^/]+\/[^/]+\.rules\.(ts|js)$/.test(f);
  }
  lire(f, j) {
    const fonctions = L.exportsNommes(j).filter((e) => e.sorte === "function" || e.sorte === "const").map((e) => e.nom);
    const sujet = path.posix.basename(f).replace(/\.rules\.(ts|js)$/, "");
    this.c.ajouter({ id: `regles:${f}`, type: "regles", titre: `Règles : ${humaniser(sujet).toLowerCase()}`, sources: [{ chemin: f, ligne: 1 }], details: { fonctions: fonctions.length ? fonctions : undefined } });
    return true;
  }
}

class Code {
  constructor(fichiers, { lire, resolveur, tables, fourni }) {
    this.fourni = fourni || (() => false);
    this.classes = [];
    this.imports = {};
    this.paquets = {};
    this.complexite = [];
    this.mesures = {};
    this.fichiers = fichiers;
    this.lireFichier = lire;
    this.resolveur = resolveur;
    this.tables = tables || new Map();
    this.elements = new Map();
    this.cache = new Map();
    this.graphe = {};
    this.illisibles = [];
    this.lecteurs = [
      new LecteurEcrans(this),
      new LecteurEntrees(this),
      new LecteurActions(this),
      new LecteurLectures(this),
      new LecteurClasses(this, "cas", /^src\/core\/[^/]+\/use-cases\/.+\.(ts|js)$/),
      new LecteurClasses(this, "entite", /^src\/core\/[^/]+\/[^/]+\.entity\.(ts|js)$/),
      new LecteurClasses(this, "stockage", /^src\/db\/[^/]+\/[^/]+\.repository\.(ts|js)$/),
      new LecteurClasses(this, "adaptateur", /^src\/adapters\/[^/]+\/[^/]+\.adapter\.(ts|js)$/),
      new LecteurPorts(this),
      new LecteurRegles(this),
    ];
    // Toute autre classe exportée de src/, après les lecteurs ci-dessus ; un fichier sans classe ne dit rien.
    this.autres = new LecteurClasses(this, "classe", /^src\//);
  }

  ajouter(e) {
    const ancien = this.elements.get(e.id);
    if (ancien) {
      ancien.sources.push(...e.sources.filter((s) => !ancien.sources.some((x) => x.chemin === s.chemin)));
      return ancien;
    }
    const el = { niveau: "repere", liens: [], relations: [], ...e };
    this.elements.set(e.id, el);
    return el;
  }

  jetons(f) {
    if (!this.cache.has(f)) {
      const texte = this.lireFichier(f);
      this.cache.set(f, texte === null ? null : L.jetons(texte, { jsx: /\.(tsx|jsx)$/.test(f) }));
    }
    return this.cache.get(f);
  }

  /** Les identifiants des champs du schéma « nom », défini dans le fichier ou importé ; .extend() suit son schéma de base. */
  champs(depuis, nom, imports, profondeur = 0) {
    if (profondeur > 3) return [];
    const imp = imports.find((i) => i.noms.includes(nom));
    const f = imp ? this.resolveur.resoudre(depuis, imp.source) : depuis;
    const j = f && this.jetons(f);
    if (!j) return [];
    const champs = L.objetZod(j, nom);
    if (!champs) {
      const e = L.exportsNommes(j).find((x) => x.nom === nom) || { debut: -1 };
      let debut = e.debut;
      if (debut < 0) for (let k = 0; k < j.length - 3; k++) if (j[k].valeur === "const" && j[k + 1].valeur === nom && j[k + 2].valeur === "=") debut = k + 3;
      const appels = debut >= 0 ? L.appelsEnChaine(j, debut) : [];
      if (appels.length > 1 && appels[1].nom === "extend") return this.champs(f, appels[0].nom, L.imports(j), profondeur + 1);
      return [];
    }
    const lignes = (this.lireFichier(f) || "").split(/\r?\n/);
    const importsSchema = L.imports(j);
    return champs.map((c) => {
      const transformation = c.mots.find((m) => TRANSFORMATIONS[m]);
      const id = `champ:${f.replace(/\.(ts|js)$/, "")}#${c.cle}`;
      this.ajouter({
        id,
        type: "champ",
        titre: c.libelle || humaniser(c.cle),
        sources: [{ chemin: f, ligne: c.ligne, extrait: (lignes[c.ligne - 1] || "").trim() }],
        details: {
          cle: c.cle,
          type: transformation ? TRANSFORMATIONS[transformation] : c.type,
          obligatoire: c.obligatoire || undefined,
          facultatif: c.optionnel || c.mots.includes("videEnNull") || undefined,
          choix: c.choix || (c.choixNom ? this.constante(f, c.choixNom, importsSchema) : undefined),
        },
      });
      return id;
    });
  }

  /** Les chaînes d'une constante tableau, définie dans le fichier ou importée (un fichier plus loin). */
  constante(depuis, nom, imports) {
    const imp = imports.find((i) => i.noms.includes(nom));
    const f = imp ? this.resolveur.resoudre(depuis, imp.source) : depuis;
    const j = f && this.jetons(f);
    return (j && L.tableauDeChaines(j, nom)) || undefined;
  }

  /** Les tables qu'une classe d'accès écrit (insert, update, delete) ou lit (from, query.<table>). */
  tablesTouchees(el, j) {
    for (let k = 0; k < j.length - 2; k++) {
      if (j[k].type !== "mot" || j[k + 1].valeur !== "(" || !j[k + 2] || j[k + 2].type !== "mot") continue;
      const table = this.tables.get(j[k + 2].valeur);
      if (!table) continue;
      const nature = ["insert", "update", "delete"].includes(j[k].valeur) ? "ecrit" : j[k].valeur === "from" ? "lit" : null;
      if (nature && !el.relations.some((r) => r.vers === `table:${table}` && r.nature === nature)) el.relations.push({ vers: `table:${table}`, nature, ligne: j[k].ligne });
    }
  }

  /** Les fichiers atteints depuis f par ses imports (f exclu), à « profondeur » fichiers au plus. */
  atteints(f, profondeur) {
    const vus = new Set([f]);
    let front = [f];
    for (let i = 0; i < profondeur; i++) {
      const suivant = [];
      for (const x of front) for (const y of this.graphe[x] || []) if (!vus.has(y)) vus.add(y), suivant.push(y);
      front = suivant;
    }
    vus.delete(f);
    return vus;
  }

  relierParImports() {
    const parFichier = new Map();
    for (const e of this.elements.values()) {
      const f = e.sources[0] && e.sources[0].chemin;
      if (!parFichier.has(f)) parFichier.set(f, []);
      parFichier.get(f).push(e);
    }
    const regles = { ecran: [3, { action: "appelle", lecture: "lit" }], action: [2, { cas: "appelle", stockage: "appelle", adaptateur: "appelle" }], lecture: [2, { stockage: "appelle" }], cas: [1, { entite: "reference" }] };
    for (const e of this.elements.values()) {
      const r = regles[e.type];
      if (!r) continue;
      for (const f of this.atteints(e.sources[0].chemin, r[0])) {
        for (const cible of parFichier.get(f) || []) {
          const nature = r[1][cible.type];
          if (nature && !e.relations.some((x) => x.vers === cible.id)) e.relations.push({ vers: cible.id, nature });
        }
      }
    }
  }

  /** Liens entre classes et ports par leur nom : implemente (port), herite (classe), utilise (paramètre du constructeur). */
  relierClasses() {
    const parNom = new Map();
    for (const e of this.elements.values()) {
      const nom = e.details && (e.details.classe || e.details.interface);
      if (nom && !parNom.has(nom)) parNom.set(nom, e.id);
    }
    const lier = (el, nom, nature) => {
      const vers = parNom.get(nom);
      if (vers && vers !== el.id && !el.relations.some((r) => r.vers === vers && r.nature === nature)) el.relations.push({ vers, nature });
    };
    for (const { el, c } of this.classes) {
      for (const i of c.implemente) lier(el, i, "implemente");
      if (c.etend) lier(el, c.etend, "herite");
      for (const p of c.constructeur) if (p.type) lier(el, p.type, "utilise");
    }
  }

  lancer() {
    const codeSource = this.fichiers.filter((f) => /\.(ts|tsx|js|jsx|mjs|mts)$/.test(f) && !/\.d\.ts$/.test(f) && (/^(app|src|e2e|tests?)\//.test(f) || f === "proxy.ts"));
    for (const f of codeSource) {
      const j = this.jetons(f);
      if (!j) continue;
      const voisins = new Set();
      const purs = [];
      const paquets = new Set();
      for (const i of L.imports(j)) {
        const cible = this.resolveur.resoudre(f, i.source);
        if (cible) voisins.add(cible), purs.push(i.typeSeul ? { vers: cible, ligne: i.ligne, types: true } : { vers: cible, ligne: i.ligne });
        else if (this.resolveur.paquet) {
          const p = this.resolveur.paquet(i.source);
          if (p) paquets.add(`${p}:${i.ligne}`);
        }
      }
      if (voisins.size) this.graphe[f] = [...voisins];
      if (!estTest(f)) {
        if (purs.length) this.imports[f] = purs;
        if (paquets.size) this.paquets[f] = [...paquets].map((x) => ({ nom: x.slice(0, x.lastIndexOf(":")), ligne: Number(x.slice(x.lastIndexOf(":") + 1)) }));
        const mesures = complexites(j);
        for (const c of mesures) if (c.valeur > SEUIL_COMPLEXITE) this.complexite.push({ chemin: f, ...c });
        if (mesures.length) this.mesures[f] = mesures.map((c) => [c.valeur, c.nom, c.ligne]);
      }
      const lecteur = this.lecteurs.find((l) => l.accepte(f));
      if (!lecteur && !estTest(f) && this.autres.accepte(f)) this.autres.lire(f, j);
      if (lecteur && !lecteur.lire(f, j)) {
        this.ajouter({ id: `fichier:${f}`, type: "fichier", titre: path.posix.basename(f), niveau: "a-confirmer", raison: "Ce fichier est rangé avec les écrans, les actions ou les traitements, mais rien de reconnu n'y a été trouvé.", sources: [{ chemin: f }] });
      }
    }
    // Les adresses écrites dans le code mènent à leurs écrans : un parcours de bout en bout (page.goto("/factures")),
    // un lien (href={`/factures/${id}`}). Un gabarit qui finit par « / » suivi d'une valeur vaut « /factures/:id ».
    const ecrans = [...this.elements.values()].filter((e) => e.type === "ecran").map((e) => ({ chemin: e.sources[0].chemin, motif: new RegExp(`^${e.details.adresse.replace(/:[^/]+/g, "[^/]+").replace(/\//g, "\\/")}$`) }));
    // Seuls les parcours eux-mêmes (*.spec.*) et les composants d'écran (.tsx, .jsx) comptent : une redirection après
    // une action ou une aide de connexion des parcours relierait des écrans sans rapport.
    for (const f of codeSource.filter((x) => /\.spec\.[jt]sx?$/.test(x) || /\.[jt]sx$/.test(x))) {
      const vers = new Set();
      for (const t of this.jetons(f) || []) {
        if ((t.type !== "chaine" && t.type !== "gabarit") || !t.valeur.startsWith("/") || t.valeur.length > 120) continue;
        const brut = t.valeur.split(/[?#]/)[0];
        const adresses = [brut.replace(/\/$/, "") || "/"];
        if (t.type === "gabarit" && brut.endsWith("/")) adresses.push(brut + "x");
        for (const e of ecrans) if (e.chemin !== f && adresses.some((a) => e.motif.test(a))) vers.add(e.chemin);
      }
      if (vers.size) this.graphe[f] = [...new Set([...(this.graphe[f] || []), ...vers])];
    }
    this.relierParImports();
    this.relierClasses();
    for (const e of this.elements.values()) if (e.sources[0] && this.fourni(e.sources[0].chemin)) e.details = { ...(e.details || {}), fourni: true };
    const lus = codeSource.filter((f) => this.cache.get(f) && !estTest(f) && (/^(app|src)\//.test(f) || f === "proxy.ts"));
    const groupes = {};
    for (const f of lus) groupes[f] = groupeDe(f);
    return {
      elements: [...this.elements.values()].map((e) => (e.relations.length ? e : { ...e, relations: undefined })),
      fichiers: this.graphe,
      illisibles: this.illisibles,
      dependances: { imports: this.imports, paquets: this.paquets, groupes, fourni: lus.filter((f) => this.fourni(f)), mesures: this.mesures },
      complexite: this.complexite.sort((a, b) => b.valeur - a.valeur || a.chemin.localeCompare(b.chemin)).slice(0, COMPLEXITES_MAX),
    };
  }
}

function lireCode(fichiers, options) {
  return new Code(fichiers, options).lancer();
}

module.exports = { lireCode, adresseDe, humaniser, Code };
