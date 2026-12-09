// Pulse – mise en couches des diagrammes de la visite (processus, cycle de vie, carte, tables, classes, dépendances).
// Fonctions pures, utilisées dans la page et testées par Node (tests/overview-disposition.test.js).
//
// disposer(noeuds, liens, options) → { positions: { id: { x, y, largeur, hauteur } }, traces: [{ de, vers, points }], largeur, hauteur }
//   noeuds : [{ id, largeur, hauteur }] ; liens : [{ de, vers }] ; options : { ecartX = 32, ecartY = 56, marge = 16 }
//   Couches par plus long chemin depuis les nœuds sans entrée (un lien qui reviendrait en arrière est ignoré pour le
//   calcul des couches) ; ordre dans chaque couche par barycentre, 4 passes ; coudes à angle droit, du bas d'un nœud au
//   haut du suivant. Même entrée, même sortie.
// couper(texte, largeurMax = 28, lignesMax = 3) → les lignes d'un libellé, la dernière terminée par « … » si le texte est coupé.
(function (racine) {
  "use strict";

  function couper(texte, largeurMax, lignesMax) {
    largeurMax = largeurMax || 28;
    lignesMax = lignesMax || 3;
    const mots = String(texte || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    const lignes = [];
    let courante = "";
    for (const mot of mots) {
      const essai = courante ? courante + " " + mot : mot;
      if (essai.length <= largeurMax || !courante) courante = essai.length > largeurMax ? mot.slice(0, largeurMax - 1) + "…" : essai;
      else {
        lignes.push(courante);
        courante = mot.length > largeurMax ? mot.slice(0, largeurMax - 1) + "…" : mot;
      }
    }
    if (courante) lignes.push(courante);
    if (lignes.length > lignesMax) {
      const gardees = lignes.slice(0, lignesMax);
      const derniere = gardees[lignesMax - 1];
      gardees[lignesMax - 1] = (derniere.length >= largeurMax ? derniere.slice(0, largeurMax - 1) : derniere) + "…";
      return gardees;
    }
    return lignes;
  }

  function couches(noeuds, liens) {
    const ids = noeuds.map((n) => n.id);
    const sortants = new Map(ids.map((id) => [id, []]));
    const entrants = new Map(ids.map((id) => [id, 0]));
    for (const l of liens) {
      if (!sortants.has(l.de) || !sortants.has(l.vers) || l.de === l.vers) continue;
      sortants.get(l.de).push(l.vers);
      entrants.set(l.vers, entrants.get(l.vers) + 1);
    }
    // Liens vers l'arrière (cycles) : repérés par un parcours en profondeur, écartés du calcul des couches.
    const etat = new Map();
    const arriere = new Set();
    const pile = [];
    const departs = ids.filter((id) => entrants.get(id) === 0).concat(ids);
    for (const d of departs) {
      if (etat.has(d)) continue;
      pile.push([d, 0]);
      etat.set(d, 1);
      while (pile.length) {
        const sommet = pile[pile.length - 1];
        const voisins = sortants.get(sommet[0]);
        if (sommet[1] < voisins.length) {
          const v = voisins[sommet[1]++];
          if (etat.get(v) === 1) arriere.add(sommet[0] + "\u0000" + v);
          else if (!etat.has(v)) {
            etat.set(v, 1);
            pile.push([v, 0]);
          }
        } else {
          etat.set(sommet[0], 2);
          pile.pop();
        }
      }
    }
    const rang = new Map(ids.map((id) => [id, 0]));
    // Ordre topologique (Kahn) sur les liens gardés, puis plus long chemin.
    const degre = new Map(ids.map((id) => [id, 0]));
    const garde = (de, vers) => !arriere.has(de + "\u0000" + vers);
    for (const [de, vs] of sortants) for (const v of vs) if (garde(de, v)) degre.set(v, degre.get(v) + 1);
    const file = ids.filter((id) => degre.get(id) === 0);
    while (file.length) {
      const id = file.shift();
      for (const v of sortants.get(id)) {
        if (!garde(id, v)) continue;
        rang.set(v, Math.max(rang.get(v), rang.get(id) + 1));
        degre.set(v, degre.get(v) - 1);
        if (degre.get(v) === 0) file.push(v);
      }
    }
    return rang;
  }

  function disposer(noeuds, liens, options) {
    const o = Object.assign({ ecartX: 32, ecartY: 56, marge: 16 }, options || {});
    const rang = couches(noeuds, liens);
    const parCouche = [];
    noeuds.forEach((n) => {
      const r = rang.get(n.id);
      (parCouche[r] = parCouche[r] || []).push(n.id);
    });
    const position = new Map();
    const reordonner = () => parCouche.forEach((c) => c.forEach((id, i) => position.set(id, i)));
    reordonner();
    const voisins = (id, sens) => liens.filter((l) => (sens < 0 ? l.vers === id : l.de === id)).map((l) => (sens < 0 ? l.de : l.vers)).filter((v) => position.has(v) && rang.get(v) === rang.get(id) + sens);
    for (let passe = 0; passe < 4; passe++) {
      const sens = passe % 2 === 0 ? -1 : 1;
      const ordre = sens < 0 ? parCouche.map((_, i) => i) : parCouche.map((_, i) => parCouche.length - 1 - i);
      for (const i of ordre) {
        const c = parCouche[i];
        if (!c) continue;
        const bary = new Map(c.map((id) => {
          const vs = voisins(id, sens);
          return [id, vs.length ? vs.reduce((s, v) => s + position.get(v), 0) / vs.length : position.get(id)];
        }));
        c.sort((a, b) => bary.get(a) - bary.get(b) || position.get(a) - position.get(b));
        c.forEach((id, k) => position.set(id, k));
      }
    }
    const taille = new Map(noeuds.map((n) => [n.id, n]));
    const largeurs = parCouche.map((c) => (c || []).reduce((s, id) => s + taille.get(id).largeur, 0) + Math.max(0, (c || []).length - 1) * o.ecartX);
    const largeurTotale = Math.max(0, ...largeurs) + 2 * o.marge;
    const positions = {};
    let y = o.marge;
    parCouche.forEach((c, i) => {
      if (!c) return;
      const hauteur = Math.max(...c.map((id) => taille.get(id).hauteur));
      let x = (largeurTotale - largeurs[i]) / 2;
      for (const id of c) {
        const n = taille.get(id);
        positions[id] = { x: Math.round(x), y: Math.round(y + (hauteur - n.hauteur) / 2), largeur: n.largeur, hauteur: n.hauteur };
        x += n.largeur + o.ecartX;
      }
      y += hauteur + o.ecartY;
    });
    const traces = liens
      .filter((l) => positions[l.de] && positions[l.vers] && l.de !== l.vers)
      .map((l) => {
        const a = positions[l.de];
        const b = positions[l.vers];
        const x1 = a.x + a.largeur / 2;
        const x2 = b.x + b.largeur / 2;
        if (b.y > a.y) {
          const y1 = a.y + a.hauteur;
          const y2 = b.y;
          const ym = Math.round(y1 + (y2 - y1) / 2);
          return { de: l.de, vers: l.vers, points: [[x1, y1], [x1, ym], [x2, ym], [x2, y2]] };
        }
        // Lien vers l'arrière ou dans la même couche : par le côté droit.
        const xd = Math.max(a.x + a.largeur, b.x + b.largeur) + o.ecartX / 2;
        return { de: l.de, vers: l.vers, points: [[a.x + a.largeur, a.y + a.hauteur / 2], [xd, a.y + a.hauteur / 2], [xd, b.y + b.hauteur / 2], [b.x + b.largeur, b.y + b.hauteur / 2]] };
      });
    const droite = Math.max(largeurTotale, ...traces.map((t) => Math.max(...t.points.map((p) => p[0])) + o.marge));
    return { positions, traces, largeur: Math.ceil(droite), hauteur: Math.ceil(Math.max(o.marge * 2, y - o.ecartY + o.marge)) };
  }

  const api = { disposer, couper };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else racine.PulseDisposition = api;
})(this);
