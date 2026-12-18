// Pulse – les dépendances du code pour la visite (/pulse:overview, lot K) : boucles d'imports et sens à vérifier,
// calculés sur ce que le module de visite d'un pack fournit (sortie « dependances »), sans rien lire du projet.
//
// Entrée (pack) : { imports: { fichier: [{ vers, ligne, types? }] }, paquets: { fichier: [{ nom, ligne }] },
//   groupes: { fichier: groupe }, fourni: [fichier], sens: [{ depuis, interdit: [{ dossier | paquets, saufTypes?,
//   libelle }], sauf?: [{ depuis, dossier }] }] }.
// Boucles : composantes fortement connexes (Tarjan, version itérative : aucune pile d'appels, même sur 2 000 fichiers) ;
// pour chacune de deux fichiers ou plus, la boucle la plus courte qui passe par son premier fichier (parcours en largeur).
// Sens : un import d'un fichier de « depuis » vers un dossier ou un paquet interdit, sauf exception écrite ; un import de
// types seulement reste permis quand la règle le dit. Le niveau est toujours « à vérifier » : aucune gravité.
//
// Module : dependances(entree) → { groupes: [{ id, fichiers, fourni }], liens: [{ de, vers, nombre }], boucles:
// [{ fichiers, etapes: [{ de, vers, ligne }] }], sens: [{ de, ligne, vers, regle }], fichiers } ; boucles(graphe).
"use strict";

const BOUCLES_MAX = 20;
const SENS_MAX = 50;
// Atlas du code (lot I) : au-delà, l'atlas garde les premiers fichiers et imports et le dit (tronque).
const ATLAS_FICHIERS_MAX = 3000;
const ATLAS_IMPORTS_MAX = 20000;
const ATLAS_FONCTIONS_PAR_FICHIER = 30;

/**
 * Les données de l'atlas : fichiers rangés par partie, imports entre fichiers lus ([i, j]), complexité des fonctions
 * ([i, valeur, nom, ligne], les plus élevées de chaque fichier). mesures = { chemin: [valeur | [valeur, nom, ligne]] }
 * (facultatif, donné par le pack).
 */
function atlas(groupes, graphe, mesures) {
  const fichiers = groupes.flatMap((g) => g.fichiers).slice(0, ATLAS_FICHIERS_MAX);
  const rang = new Map(fichiers.map((f, i) => [f, i]));
  const imports = [];
  let tronque = fichiers.length < groupes.reduce((n, g) => n + g.fichiers.length, 0);
  for (const f of fichiers) {
    for (const v of graphe[f] || []) {
      if (!rang.has(v) || v === f) continue;
      if (imports.length >= ATLAS_IMPORTS_MAX) {
        tronque = true;
        break;
      }
      imports.push([rang.get(f), rang.get(v)]);
    }
  }
  const fonctions = [];
  for (const [f, valeurs] of Object.entries(mesures && typeof mesures === "object" ? mesures : {})) {
    if (!rang.has(f) || !Array.isArray(valeurs)) continue;
    const lues = valeurs.map((x) => (Array.isArray(x) ? x : [x])).filter(([v]) => Number.isInteger(v) && v > 0);
    for (const [v, nom, ligne] of lues.sort((a, b) => b[0] - a[0]).slice(0, ATLAS_FONCTIONS_PAR_FICHIER)) {
      fonctions.push(typeof nom === "string" ? [rang.get(f), v, nom.slice(0, 80), Number.isInteger(ligne) ? ligne : null] : [rang.get(f), v]);
    }
  }
  return tronque ? { fichiers, imports, fonctions, tronque } : { fichiers, imports, fonctions };
}

/** Composantes fortement connexes de deux nœuds ou plus (Tarjan itératif). graphe : { nœud: [voisins] }. */
function composantes(graphe) {
  const noeuds = [...new Set([...Object.keys(graphe), ...Object.values(graphe).flat()])].sort();
  const index = new Map();
  const bas = new Map();
  const surPile = new Set();
  const pile = [];
  const res = [];
  let compteur = 0;
  for (const depart of noeuds) {
    if (index.has(depart)) continue;
    const travail = [[depart, 0]];
    index.set(depart, compteur), bas.set(depart, compteur++), pile.push(depart), surPile.add(depart);
    while (travail.length) {
      const cadre = travail[travail.length - 1];
      const [v, i] = cadre;
      const voisins = graphe[v] || [];
      if (i < voisins.length) {
        cadre[1]++;
        const w = voisins[i];
        if (!index.has(w)) {
          index.set(w, compteur), bas.set(w, compteur++), pile.push(w), surPile.add(w);
          travail.push([w, 0]);
        } else if (surPile.has(w)) bas.set(v, Math.min(bas.get(v), index.get(w)));
        continue;
      }
      travail.pop();
      if (travail.length) {
        const parent = travail[travail.length - 1][0];
        bas.set(parent, Math.min(bas.get(parent), bas.get(v)));
      }
      if (bas.get(v) === index.get(v)) {
        const comp = [];
        let w;
        do {
          w = pile.pop();
          surPile.delete(w);
          comp.push(w);
        } while (w !== v);
        if (comp.length > 1) res.push(comp.sort());
      }
    }
  }
  return res;
}

/** La boucle la plus courte de « depart » à lui-même, dans la composante : [depart, …, depart]. */
function plusCourte(graphe, depart, dans) {
  const precedent = new Map();
  const file = [depart];
  for (let i = 0; i < file.length; i++) {
    const v = file[i];
    for (const w of graphe[v] || []) {
      if (!dans.has(w)) continue;
      if (w === depart) {
        const chemin = [v];
        while (chemin[0] !== depart) chemin.unshift(precedent.get(chemin[0]));
        return [...chemin, depart];
      }
      if (!precedent.has(w)) precedent.set(w, v), file.push(w);
    }
  }
  return [depart];
}

/** Les boucles d'un graphe { nœud: [voisins] } : [{ fichiers, chemin }]. */
function boucles(graphe) {
  return composantes(graphe).map((comp) => ({ fichiers: comp, chemin: plusCourte(graphe, comp[0], new Set(comp)) }));
}

function correspond(interdit, cible, paquet) {
  if (interdit.dossier) return cible !== null && cible.startsWith(interdit.dossier);
  return paquet !== null && (interdit.paquets || []).includes(paquet);
}

function dependances(entree) {
  const e = entree && typeof entree === "object" ? entree : {};
  const imports = e.imports || {};
  const graphe = {};
  for (const [f, liste] of Object.entries(imports)) graphe[f] = [...new Set((liste || []).map((i) => i.vers))];
  const ligne = (de, vers) => ((imports[de] || []).find((i) => i.vers === vers) || {}).ligne;
  const lesBoucles = boucles(graphe)
    .slice(0, BOUCLES_MAX)
    .map((b) => ({ fichiers: b.fichiers, etapes: b.chemin.slice(0, -1).map((de, i) => ({ de, vers: b.chemin[i + 1], ligne: ligne(de, b.chemin[i + 1]) })) }));

  const sens = [];
  for (const regle of e.sens || []) {
    for (const [f, liste] of Object.entries(imports).concat(Object.entries(e.paquets || {}).map(([f, l]) => [f, l.map((p) => ({ paquet: p.nom, ligne: p.ligne }))]))) {
      if (!f.startsWith(regle.depuis)) continue;
      for (const i of liste || []) {
        const cible = i.vers || null;
        const paquet = i.paquet || null;
        for (const interdit of regle.interdit || []) {
          if (!correspond(interdit, cible, paquet)) continue;
          if (interdit.saufTypes && i.types) continue;
          if ((regle.sauf || []).some((s) => f.startsWith(s.depuis) && cible && cible.startsWith(s.dossier))) continue;
          sens.push({ de: f, ligne: i.ligne, vers: cible || paquet, regle: `${regle.depuis} laisse de côté ${interdit.libelle}` });
        }
      }
    }
  }

  const groupesDe = e.groupes || {};
  const fourni = new Set(e.fourni || []);
  const parGroupe = new Map();
  for (const [f, g] of Object.entries(groupesDe)) {
    if (!parGroupe.has(g)) parGroupe.set(g, []);
    parGroupe.get(g).push(f);
  }
  const liens = new Map();
  for (const [f, vers] of Object.entries(graphe)) {
    for (const v of vers) {
      const a = groupesDe[f];
      const b = groupesDe[v];
      if (!a || !b || a === b) continue;
      liens.set(`${a}>${b}`, (liens.get(`${a}>${b}`) || 0) + 1);
    }
  }
  const lesGroupes = [...parGroupe].map(([id, fichiers]) => ({ id, fichiers: fichiers.sort(), fourni: fichiers.every((f) => fourni.has(f)) || undefined })).sort((a, b) => a.id.localeCompare(b.id));
  return {
    ...(lesGroupes.length ? { atlas: atlas(lesGroupes, graphe, e.mesures) } : {}),
    groupes: [...parGroupe].map(([id, fichiers]) => ({ id, fichiers: fichiers.sort(), fourni: fichiers.every((f) => fourni.has(f)) || undefined })).sort((a, b) => a.id.localeCompare(b.id)),
    liens: [...liens].map(([k, nombre]) => ({ de: k.split(">")[0], vers: k.split(">")[1], nombre })),
    boucles: lesBoucles,
    sens: sens.sort((a, b) => a.de.localeCompare(b.de) || a.ligne - b.ligne).slice(0, SENS_MAX),
    fichiers: Object.keys(groupesDe).length,
  };
}

module.exports = { dependances, boucles, composantes, atlas };
