// Pulse – vue Atlas du code (lot I, idée reprise d'Archify, code écrit pour Pulse) : tout le code lu d'un coup d'œil.
//   Cercle (SVG, dans le cadre des schémas) : les parties du code en arcs ; leurs fichiers en traits juste dedans ;
//   chaque import entre fichiers en courbe, groupée par ses parties ; chaque fonction en pointe dehors, longueur selon
//   sa complexité, point orange au-dessus de 10. Survol ou focus d'une partie : ses imports en couleur, ceux qui y
//   arrivent en neutre, le reste atténué ; un clic la garde choisie.
//   3D (canvas, sans bibliothèque) : la partie la plus utilisée en tronc, les autres en branches à la hauteur de leur
//   couche (plus longue chaîne d'imports jusqu'à une partie qui n'importe rien), leurs fichiers en points autour.
//   Panneau : totaux, répartition de la complexité, parties par « utilisée par / utilise », boucles d'imports.
// Données : meta.code.dependances (groupes, liens, boucles, atlas) calculées par scripts/overview/graphe.js.
(function (PO) {
  "use strict";

  const SEUIL = 10;
  const PALETTE = ["#B96AFF", "#E068D8", "#9B59B6", "#C56CF0", "#8E44AD", "#D08CF0", "#7E5BB8", "#EA8FD9"];
  const deps = () => ((PO.donnees.meta || {}).code || {}).dependances || null;
  const style = (nom) => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  const nom = (id) => (PO.nomGroupe ? PO.nomGroupe(id) : id);

  /** Le modèle commun aux deux atlas : parties, fichiers, imports, fonctions, chiffres par partie. */
  function modele() {
    const d = deps();
    const a = d.atlas || { fichiers: [], imports: [], fonctions: [] };
    const partieDe = new Map();
    for (const g of d.groupes) for (const f of g.fichiers) partieDe.set(f, g.id);
    const parties = d.groupes.filter((g) => g.fichiers.some((f) => a.fichiers.includes(f)) || !a.fichiers.length).map((g, i) => ({
      id: g.id, fourni: !!g.fourni, fichiers: a.fichiers.filter((f) => partieDe.get(f) === g.id),
      couleur: g.fourni ? "#8a8494" : PALETTE[i % PALETTE.length], utiliseePar: new Set(), utilise: new Set(), imports: 0 }));
    const parId = new Map(parties.map((p) => [p.id, p]));
    for (const l of d.liens || []) {
      if (!parId.has(l.de) || !parId.has(l.vers)) continue;
      parId.get(l.vers).utiliseePar.add(l.de);
      parId.get(l.de).utilise.add(l.vers);
      parId.get(l.de).imports += l.nombre;
    }
    const histogramme = new Array(20).fill(0);
    for (const [, v] of a.fonctions) histogramme[Math.min(20, v) - 1]++;
    return { d, a, parties, parId, partieDe, histogramme };
  }

  // ------------------------------------------------------------------ choix d'une partie (commun aux deux atlas)
  let choisie = null;
  const ecouteurs = new Set();
  function choisir(id) {
    choisie = choisie === id ? null : id;
    for (const f of ecouteurs) f(choisie);
    PO.annoncer(choisie ? "Partie choisie : " + nom(choisie) : "Aucune partie choisie");
  }

  // ------------------------------------------------------------------ atlas circulaire
  function dessinCercle(m) {
    const R = 300;
    const marge = 330;
    const T = 2 * (R + marge);
    const C = T / 2;
    const total = m.parties.reduce((n, p) => n + Math.max(1, p.fichiers.length), 0);
    const ecart = 0.025;
    const libre = 2 * Math.PI - ecart * m.parties.length;
    const angleFichier = new Map();
    const angles = new Map();
    let a0 = -Math.PI / 2;
    for (const p of m.parties) {
      const span = (libre * Math.max(1, p.fichiers.length)) / total;
      angles.set(p.id, [a0, a0 + span]);
      p.fichiers.forEach((f, i) => angleFichier.set(f, a0 + (span * (i + 0.5)) / p.fichiers.length));
      a0 += span + ecart;
    }
    const pt = (ang, r) => [C + r * Math.cos(ang), C + r * Math.sin(ang)];
    const f2 = (n) => Math.round(n * 10) / 10;
    const texte = style("--texte") || "#eee";
    const doux = style("--texte-doux") || "#aaa";
    const accent = style("--accent") || "#f60";
    const svg = PO.svg("svg", { class: "atlas-cercle", viewBox: "0 0 " + T + " " + T, width: T, height: T, role: "group", "aria-label": "Atlas du code : " + m.parties.length + " parties, " + m.a.fichiers.length + " fichiers, " + m.a.imports.length + " imports" });
    const couches = { courbes: PO.svg("g", { class: "atlas-courbes", fill: "none" }), pointes: PO.svg("g", { class: "atlas-pointes" }), fichiers: PO.svg("g", { class: "atlas-fichiers" }), arcs: PO.svg("g", { class: "atlas-arcs" }), marques: PO.svg("g", { class: "atlas-marques" }), boucle: PO.svg("g", { class: "atlas-boucle", fill: "none" }) };
    // Les imports : courbes de Bézier qui passent près du milieu de leurs deux parties (regroupement par partie).
    for (const [i, j] of m.a.imports) {
      const fa = m.a.fichiers[i];
      const fb = m.a.fichiers[j];
      const pa = m.partieDe.get(fa);
      const pb = m.partieDe.get(fb);
      const [x0, y0] = pt(angleFichier.get(fa), R - 14);
      const [x3, y3] = pt(angleFichier.get(fb), R - 14);
      const mil = (id) => (angles.get(id)[0] + angles.get(id)[1]) / 2;
      const rc = pa === pb ? R * 0.72 : R * 0.42;
      const [x1, y1] = pt(mil(pa), rc);
      const [x2, y2] = pt(mil(pb), rc);
      couches.courbes.appendChild(PO.svg("path", { class: "atlas-courbe", "data-de": pa, "data-vers": pb, "data-i": i, "data-j": j, stroke: m.parId.get(pa).couleur, "stroke-opacity": 0.38, "stroke-width": 1,
        d: "M" + f2(x0) + "," + f2(y0) + " C" + f2(x1) + "," + f2(y1) + " " + f2(x2) + "," + f2(y2) + " " + f2(x3) + "," + f2(y3) }));
    }
    // Les fonctions : pointes dehors, réparties dans la place de leur fichier.
    const parFichier = new Map();
    for (const [i, v] of m.a.fonctions) {
      if (!parFichier.has(i)) parFichier.set(i, []);
      parFichier.get(i).push(v);
    }
    for (const [i, valeurs] of parFichier) {
      const f = m.a.fichiers[i];
      const p = m.parId.get(m.partieDe.get(f));
      const largeur = (angles.get(p.id)[1] - angles.get(p.id)[0]) / Math.max(1, p.fichiers.length);
      valeurs.forEach((v, k) => {
        const ang = angleFichier.get(f) + (valeurs.length > 1 ? (k / (valeurs.length - 1) - 0.5) * largeur * 0.8 : 0);
        const long = 6 + 7 * Math.sqrt(v);
        const [x0, y0] = pt(ang, R + 14);
        const [x1, y1] = pt(ang, R + 14 + long);
        couches.pointes.appendChild(PO.svg("line", { class: "atlas-pointe", "data-partie": p.id, x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), stroke: v > SEUIL ? accent : doux, "stroke-opacity": v > SEUIL ? 0.9 : 0.45, "stroke-width": 1 }));
        if (v > SEUIL) couches.pointes.appendChild(PO.svg("circle", { class: "atlas-pointe", "data-partie": p.id, cx: f2(x1), cy: f2(y1), r: 2.6, fill: accent }));
      });
    }
    // Les parties : arc, fichiers en traits juste dedans, libellé dehors.
    for (const p of m.parties) {
      const [d0, d1] = angles.get(p.id);
      const [ax, ay] = pt(d0, R);
      const [bx, by] = pt(d1, R);
      const g = PO.svg("g", { class: "atlas-partie", "data-partie": p.id, tabindex: "0", role: "button", "aria-label": "Partie " + nom(p.id) + " : " + p.fichiers.length + " fichiers, utilisée par " + p.utiliseePar.size + " parties, en utilise " + p.utilise.size });
      g.appendChild(PO.svg("path", { d: "M" + f2(ax) + "," + f2(ay) + " A" + R + "," + R + " 0 " + (d1 - d0 > Math.PI ? 1 : 0) + " 1 " + f2(bx) + "," + f2(by), stroke: p.couleur, "stroke-width": 7, fill: "none", "stroke-linecap": "butt" }));
      // Zone de clic plus large que l'arc.
      g.appendChild(PO.svg("path", { class: "atlas-prise", d: "M" + f2(ax) + "," + f2(ay) + " A" + R + "," + R + " 0 " + (d1 - d0 > Math.PI ? 1 : 0) + " 1 " + f2(bx) + "," + f2(by), stroke: "transparent", "stroke-width": 26, fill: "none" }));
      const mil = (d0 + d1) / 2;
      const [lx, ly] = pt(mil, R + 86);
      const deg = (mil * 180) / Math.PI;
      const retourne = deg > 90 && deg < 270;
      g.appendChild(PO.svg("text", { x: f2(lx), y: f2(ly), fill: texte, "font-size": 17, "font-weight": 500, "text-anchor": retourne ? "end" : "start", "dominant-baseline": "middle",
        transform: "rotate(" + f2(retourne ? deg + 180 : deg) + " " + f2(lx) + " " + f2(ly) + ")", texte: nom(p.id).length > 30 ? nom(p.id).slice(0, 29) + "…" : nom(p.id) }));
      couches.arcs.appendChild(g);
      for (const f of p.fichiers) {
        const [x0, y0] = pt(angleFichier.get(f), R - 10);
        const [x1, y1] = pt(angleFichier.get(f), R - 4);
        couches.fichiers.appendChild(PO.svg("line", { class: "atlas-fichier", "data-partie": p.id, x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), stroke: p.couleur, "stroke-width": 1.4 }));
      }
    }
    svg.append(couches.courbes, couches.boucle, couches.pointes, couches.fichiers, couches.marques, couches.arcs);
    svg.atlas = { m, pt, angleFichier, R, couches };
    return svg;
  }

  /** Met l'atlas circulaire à l'état du choix : partie choisie (ou survolée), boucle dessinée. */
  function etatCercle(svg, id, boucle) {
    if (!svg || !svg.atlas) return;
    const { m, pt, angleFichier, R, couches } = svg.atlas;
    svg.classList.toggle("atlas-actif", !!id || !!boucle);
    for (const c of couches.courbes.children) {
      const sort = id && c.dataset.de === id;
      const entre = id && c.dataset.vers === id && !sort;
      c.classList.toggle("allume", !!(sort || entre));
      c.classList.toggle("entrant", !!entre);
    }
    for (const n of svg.querySelectorAll("[data-partie]")) n.classList.toggle("allume", !!id && n.dataset.partie === id);
    // Les fichiers de la partie importés par d'autres parties : marque juste dedans (sa surface utilisée).
    couches.marques.replaceChildren();
    if (id) {
      const venus = new Map();
      for (const [i, j] of m.a.imports) {
        const fb = m.a.fichiers[j];
        if (m.partieDe.get(fb) === id && m.partieDe.get(m.a.fichiers[i]) !== id) venus.set(fb, (venus.get(fb) || new Set()).add(m.partieDe.get(m.a.fichiers[i])));
      }
      for (const [f, s] of venus) {
        const [x0, y0] = pt(angleFichier.get(f), R - 16);
        const [x1, y1] = pt(angleFichier.get(f), R - 16 - 5 * s.size);
        couches.marques.appendChild(PO.svg("line", { x1: x0, y1: y0, x2: x1, y2: y1, stroke: style("--accent"), "stroke-width": 2.2, "stroke-linecap": "round" }));
      }
    }
    couches.boucle.replaceChildren();
    if (boucle) {
      const rang = new Map(m.a.fichiers.map((f, i) => [f, i]));
      for (const e of boucle.etapes) {
        const c = [...couches.courbes.children].find((x) => Number(x.dataset.i) === rang.get(e.de) && Number(x.dataset.j) === rang.get(e.vers));
        if (c) couches.boucle.appendChild(PO.svg("path", { d: c.getAttribute("d"), stroke: style("--accent"), "stroke-width": 2.5 }));
      }
    }
  }

  // ------------------------------------------------------------------ atlas 3D (canvas)
  function couches3d(m) {
    const sorties = new Map(m.parties.map((p) => [p.id, [...p.utilise]]));
    const couche = new Map();
    const enCours = new Set();
    const calc = (id) => {
      if (couche.has(id)) return couche.get(id);
      if (enCours.has(id)) return 0;
      enCours.add(id);
      const v = Math.max(-1, ...(sorties.get(id) || []).map(calc)) + 1;
      enCours.delete(id);
      couche.set(id, v);
      return v;
    };
    m.parties.forEach((p) => calc(p.id));
    return couche;
  }

  function scene3d(m) {
    const couche = couches3d(m);
    const tronc = m.parties.slice().sort((a, b) => b.utiliseePar.size - a.utiliseePar.size || b.fichiers.length - a.fichiers.length)[0];
    const H = 110;
    const parCouche = new Map();
    for (const p of m.parties) if (p !== tronc) parCouche.set(couche.get(p.id), [...(parCouche.get(couche.get(p.id)) || []), p]);
    const noeuds = new Map();
    const hautTronc = Math.max(1, ...couche.values()) * H;
    noeuds.set(tronc.id, { p: tronc, x: 0, y: couche.get(tronc.id) * H, z: 0 });
    let decalage = 0;
    for (const [c, liste] of parCouche) {
      const r = 150 + 22 * liste.length;
      liste.forEach((p, k) => {
        const ang = decalage + (2 * Math.PI * k) / liste.length;
        noeuds.set(p.id, { p, x: r * Math.cos(ang), y: c * H, z: r * Math.sin(ang) });
      });
      decalage += 0.7;
    }
    // Les fichiers en points autour de leur partie (spirale dorée, toujours la même place).
    const points = [];
    for (const n of noeuds.values()) {
      const k = n.p.fichiers.length;
      const rayon = 10 + 5 * Math.sqrt(k);
      for (let i = 0; i < k; i++) {
        const t = Math.acos(1 - (2 * (i + 0.5)) / k);
        const f = Math.PI * (1 + Math.sqrt(5)) * i;
        points.push({ partie: n.p.id, x: n.x + rayon * Math.sin(t) * Math.cos(f), y: n.y + rayon * Math.cos(t), z: n.z + rayon * Math.sin(t) * Math.sin(f) });
      }
    }
    const ys = [...noeuds.values()].map((n) => n.y);
    const bas = Math.min(...ys) - 30;
    const haut = Math.max(...ys) + 30;
    const large = 2 * Math.max(60, ...[...noeuds.values()].map((n) => Math.hypot(n.x, n.z) + 40));
    return { noeuds, points, tronc, hautTronc, bas, haut, large, liens: (m.d.liens || []).filter((l) => noeuds.has(l.de) && noeuds.has(l.vers)), couche };
  }

  function atlas3d(m, panneauMaj) {
    const sc = scene3d(m);
    const toile = PO.el("canvas", { class: "atlas-toile", role: "img", "aria-label": "Atlas 3D : " + nom(sc.tronc.id) + " en tronc, les autres parties en branches selon leur couche. Glissez pour tourner, molette pour zoomer." });
    const bulle = PO.el("div", { class: "atlas-bulle", hidden: true });
    const etat = { lacet: 0.6, tangage: 0.35, zoom: 1, survol: null };
    toile.etat = etat;
    const cadre = PO.el("div", { class: "cadre-diagramme atlas-3d", role: "group", "aria-label": "Atlas 3D du code" });
    const bouton = (texte, aide, action) => PO.el("button", { type: "button", class: "bouton-schema", "aria-label": aide, title: aide, texte, onclick: () => (action(), dessiner()) });
    const outils = PO.el("div", { class: "schema-outils", role: "toolbar", "aria-label": "Tourner l'atlas 3D" },
      bouton("⟲", "Tourner vers la gauche", () => (etat.lacet -= Math.PI / 12)),
      bouton("⟳", "Tourner vers la droite", () => (etat.lacet += Math.PI / 12)),
      bouton("↑", "Voir de plus haut", () => (etat.tangage = Math.min(1.4, etat.tangage + 0.15))),
      bouton("↓", "Voir de plus bas", () => (etat.tangage = Math.max(-0.4, etat.tangage - 0.15))),
      PO.el("span", { class: "separateur-outils", "aria-hidden": "true" }),
      bouton("−", "Zoom arrière", () => (etat.zoom = Math.max(0.3, etat.zoom / 1.2))),
      bouton("+", "Zoom avant", () => (etat.zoom = Math.min(4, etat.zoom * 1.2))),
      bouton("Ajuster", "Revenir à la vue de départ", () => Object.assign(etat, { lacet: 0.6, tangage: 0.35, zoom: 1 })),
      PO.el("span", { class: "separateur-outils", "aria-hidden": "true" }),
      PO.el("button", { type: "button", class: "bouton-schema", "aria-label": "Voir l'atlas en plein écran", title: "Plein écran", texte: "⛶", onclick: () => (document.fullscreenElement === cadre ? document.exitFullscreen() : cadre.requestFullscreen && cadre.requestFullscreen().catch(() => {})) }));
    cadre.append(outils, PO.el("div", { class: "atlas-scene" }, toile, bulle));

    function projeter(x, y, z, w, h) {
      const cy = (sc.bas + sc.haut) / 2;
      const cl = Math.cos(etat.lacet), sl = Math.sin(etat.lacet), ct = Math.cos(etat.tangage), st = Math.sin(etat.tangage);
      const x1 = x * cl - z * sl;
      const z1 = x * sl + z * cl;
      const y0 = y - cy;
      const y1 = y0 * ct - z1 * st;
      const z2 = y0 * st + z1 * ct;
      const f = 900 / (900 + z2);
      const echelle = Math.min(w / (sc.large + 80), h / (Math.max(sc.haut - sc.bas, sc.large * 0.6) + 360)) * etat.zoom;
      return { x: w / 2 + x1 * f * echelle, y: h / 2 - y1 * f * echelle, z: z2, f: f * echelle };
    }
    function dessiner() {
      const dpr = window.devicePixelRatio || 1;
      const w = toile.clientWidth || 800;
      const h = toile.clientHeight || 520;
      toile.width = Math.round(w * dpr);
      toile.height = Math.round(h * dpr);
      const c = toile.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      const texte = style("--texte");
      const doux = style("--texte-doux");
      const accent = style("--accent");
      const actif = etat.survol || choisie;
      const ombre = (id) => actif && id !== actif;
      // Tronc, puis branches (du tronc à chaque partie, à sa hauteur).
      const base = projeter(0, sc.bas, 0, w, h);
      const sommet = projeter(0, sc.haut, 0, w, h);
      c.strokeStyle = doux;
      c.globalAlpha = 0.5;
      c.lineWidth = Math.max(2, 6 * base.f);
      c.beginPath();
      c.moveTo(base.x, base.y);
      c.lineTo(sommet.x, sommet.y);
      c.stroke();
      c.lineWidth = 1.5;
      for (const n of sc.noeuds.values()) {
        if (n.p === sc.tronc) continue;
        const a = projeter(0, n.y, 0, w, h);
        const b = projeter(n.x, n.y, n.z, w, h);
        c.globalAlpha = ombre(n.p.id) ? 0.08 : 0.3;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
      // Liens entre parties : épaisseur selon le nombre d'imports.
      const max = Math.max(1, ...sc.liens.map((l) => l.nombre));
      for (const l of sc.liens) {
        const a = sc.noeuds.get(l.de);
        const b = sc.noeuds.get(l.vers);
        const pa = projeter(a.x, a.y, a.z, w, h);
        const pb = projeter(b.x, b.y, b.z, w, h);
        const lie = actif && (l.de === actif || l.vers === actif);
        c.globalAlpha = actif ? (lie ? 0.9 : 0.05) : 0.35;
        c.strokeStyle = lie && l.vers === actif && l.de !== actif ? doux : a.p.couleur;
        c.lineWidth = 0.8 + (3 * l.nombre) / max;
        c.beginPath();
        c.moveTo(pa.x, pa.y);
        c.quadraticCurveTo((pa.x + pb.x) / 2, Math.min(pa.y, pb.y) - 30 * pa.f, pb.x, pb.y);
        c.stroke();
      }
      // Fichiers et parties, du plus loin au plus proche.
      const objets = [
        ...sc.points.map((p) => ({ type: "point", p, q: projeter(p.x, p.y, p.z, w, h) })),
        ...[...sc.noeuds.values()].map((n) => ({ type: "partie", n, q: projeter(n.x, n.y, n.z, w, h) })),
      ].sort((a, b) => b.q.z - a.q.z);
      toile.cibles = [];
      for (const o of objets) {
        if (o.type === "point") {
          c.globalAlpha = ombre(o.p.partie) ? 0.12 : 0.85;
          c.fillStyle = sc.noeuds.get(o.p.partie).p.couleur;
          c.beginPath();
          c.arc(o.q.x, o.q.y, Math.max(1, 2.2 * o.q.f), 0, 2 * Math.PI);
          c.fill();
        } else {
          const p = o.n.p;
          const r = Math.max(4, (6 + 2.2 * Math.sqrt(p.fichiers.length)) * o.q.f);
          c.globalAlpha = ombre(p.id) ? 0.2 : 1;
          c.fillStyle = p.couleur;
          c.strokeStyle = p.id === choisie ? accent : texte;
          c.lineWidth = p.id === choisie ? 3 : 1;
          c.beginPath();
          c.arc(o.q.x, o.q.y, r, 0, 2 * Math.PI);
          c.fill();
          c.stroke();
          c.fillStyle = texte;
          c.font = "500 12px Figtree, ui-sans-serif, system-ui, sans-serif";
          c.fillText(nom(p.id).length > 26 ? nom(p.id).slice(0, 25) + "…" : nom(p.id), o.q.x + r + 4, o.q.y + 4);
          toile.cibles.push({ id: p.id, x: o.q.x, y: o.q.y, r: r + 4 });
        }
      }
      c.globalAlpha = 1;
    }
    const cibleSous = (ev) => {
      const r = toile.getBoundingClientRect();
      const x = ev.clientX - r.left;
      const y = ev.clientY - r.top;
      return (toile.cibles || []).slice().reverse().find((t) => (t.x - x) ** 2 + (t.y - y) ** 2 <= t.r ** 2);
    };
    let glisse = null;
    toile.addEventListener("pointerdown", (ev) => {
      glisse = { x: ev.clientX, y: ev.clientY, l: etat.lacet, t: etat.tangage, bouge: false };
      toile.setPointerCapture && toile.setPointerCapture(ev.pointerId);
    });
    toile.addEventListener("pointermove", (ev) => {
      if (glisse) {
        const dx = ev.clientX - glisse.x;
        const dy = ev.clientY - glisse.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) glisse.bouge = true;
        etat.lacet = glisse.l + dx * 0.01;
        etat.tangage = Math.max(-0.4, Math.min(1.4, glisse.t + dy * 0.008));
        dessiner();
        return;
      }
      const t = cibleSous(ev);
      const avant = etat.survol;
      etat.survol = t ? t.id : null;
      if (t) {
        const p = m.parId.get(t.id);
        bulle.textContent = nom(p.id) + " · " + p.fichiers.length + " fichiers · utilisée par " + p.utiliseePar.size + " · en utilise " + p.utilise.size + " · couche " + sc.couche.get(p.id);
        bulle.style.left = ev.clientX - toile.getBoundingClientRect().left + 14 + "px";
        bulle.style.top = ev.clientY - toile.getBoundingClientRect().top + 14 + "px";
        bulle.hidden = false;
      } else bulle.hidden = true;
      if (avant !== etat.survol) dessiner();
    });
    toile.addEventListener("pointerleave", () => ((etat.survol = null), (bulle.hidden = true), dessiner()));
    toile.addEventListener("pointerup", (ev) => {
      const g = glisse;
      glisse = null;
      if (g && !g.bouge) {
        const t = cibleSous(ev);
        if (t) choisir(t.id);
      }
    });
    toile.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      etat.zoom = Math.max(0.3, Math.min(4, etat.zoom * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
      dessiner();
    }, { passive: false });
    toile.dessiner = dessiner;
    if (window.ResizeObserver) new ResizeObserver(() => dessiner()).observe(toile);
    new MutationObserver(() => dessiner()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    ecouteurs.add(() => (document.contains(toile) ? dessiner() : null));
    requestAnimationFrame(dessiner);
    return { cadre, sc };
  }

  // ------------------------------------------------------------------ panneau
  function panneau(m, boucles) {
    const nb = (n, un, plusieurs) => n + " " + (n > 1 ? plusieurs : un);
    const detail = PO.el("div", { class: "atlas-detail", "aria-live": "polite" });
    const majDetail = (id) => {
      const p = id && m.parId.get(id);
      detail.replaceChildren(p
        ? PO.el("div", {}, PO.el("p", { class: "titre-choix", texte: "Partie choisie" }), PO.el("p", { class: "atlas-nom", texte: nom(p.id) }),
            PO.el("p", { class: "aide", texte: nb(p.fichiers.length, "fichier", "fichiers") + " · utilisée par " + nb(p.utiliseePar.size, "partie", "parties") + " · en utilise " + p.utilise.size + (p.fourni ? " · fournie par Pulse" : "") }),
            p.utiliseePar.size ? PO.el("p", { class: "aide", texte: "Utilisée par : " + [...p.utiliseePar].map(nom).join(", ") }) : null,
            p.utilise.size ? PO.el("p", { class: "aide", texte: "Utilise : " + [...p.utilise].map(nom).join(", ") }) : null,
            PO.el("button", { type: "button", class: "bouton-discret", texte: "Ne plus choisir", onclick: () => choisir(p.id) }))
        : PO.el("p", { class: "aide", texte: "Survolez ou choisissez une partie : ses imports s'allument." }));
    };
    majDetail(choisie);
    ecouteurs.add(majDetail);
    const max = Math.max(1, ...m.histogramme);
    const classement = m.parties.slice().sort((a, b) => b.utiliseePar.size - a.utiliseePar.size || b.utilise.size - a.utilise.size);
    return PO.el("aside", { class: "atlas-panneau", "aria-label": "Chiffres de l'atlas" },
      detail,
      PO.el("p", { class: "titre-choix", texte: "En tout" }),
      PO.el("ul", { class: "atlas-totaux" },
        [[m.a.fichiers.length, "fichiers"], [m.a.imports.length, "imports entre fichiers"], [m.a.fonctions.length, "fonctions mesurées"], [m.parties.length, "parties"]].map(([n, t]) => PO.el("li", {}, PO.el("strong", { texte: String(n) }), PO.el("span", { texte: t })))),
      m.a.tronque ? PO.el("p", { class: "aide", texte: "Projet très grand : l'atlas montre les 3 000 premiers fichiers et 20 000 imports." }) : null,
      m.a.fonctions.length ? [
        PO.el("p", { class: "titre-choix", texte: "Complexité des fonctions" }),
        PO.el("div", { class: "atlas-histo", role: "img", "aria-label": "Répartition de la complexité : " + m.histogramme.map((n, i) => (i === 19 ? "20 et plus" : i + 1) + " : " + n).filter((x) => !/ : 0$/.test(x)).join(", ") },
          m.histogramme.map((n, i) => PO.el("span", { class: i + 1 > SEUIL ? "haut" : "", style: "height:" + Math.round((100 * Math.sqrt(n)) / Math.sqrt(max)) + "%", title: (i === 19 ? "20 et plus" : i + 1) + " chemins : " + n + " fonction(s)" }))),
        PO.el("p", { class: "atlas-axe" }, PO.el("span", { texte: "1" }), PO.el("span", { texte: "10" }), PO.el("span", { texte: "20+" })),
        PO.el("p", { class: "aide", texte: "Nombre de chemins possibles dans une fonction. Au-dessus de 10 (en orange), elle demande plus de tests." }),
      ] : null,
      PO.el("p", { class: "titre-choix", texte: "Parties : utilisée par / utilise" }),
      PO.el("ul", { class: "atlas-classement" }, classement.map((p) => PO.el("li", {},
        PO.el("button", { type: "button", "data-partie": p.id, onclick: () => choisir(p.id) },
          PO.el("span", { class: "puce", style: "background:" + p.couleur }), PO.el("span", { class: "atlas-nom-court", texte: nom(p.id) }), PO.el("span", { class: "doux", texte: p.utiliseePar.size + " / " + p.utilise.size }))))),
      boucles && (m.d.boucles || []).length ? [PO.el("p", { class: "titre-choix", texte: "Boucles d'imports" }),
        PO.el("ul", { class: "atlas-classement" }, m.d.boucles.map((b, i) => PO.el("li", {}, PO.el("button", { type: "button", "aria-pressed": String(boucles.courante === i), onclick: () => boucles.choisir(boucles.courante === i ? null : i), texte: "Boucle " + (i + 1) + " : " + b.fichiers.length + " fichiers" }))))] : null);
  }

  // ------------------------------------------------------------------ la vue
  PO.enregistrer({
    id: "atlas",
    titre: "Atlas du code",
    question: "Comment le code est-il construit, d'un coup d'œil ?",
    menu: 13,
    disponible: () => (deps() && deps().atlas && deps().atlas.fichiers.length ? true : "L'atlas s'appuie sur le module de votre pile, qui lit le code de l'application."),
    rendre(main, _po, cible) {
      const m = modele();
      const en3d = cible === "3d";
      ecouteurs.clear();
      if (choisie && !m.parId.has(choisie)) choisie = null;
      PO.ajouter(main,
        PO.el("h1", { texte: "Atlas du code" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("div", { class: "bascule-atlas", role: "group", "aria-label": "Forme de l'atlas" },
          PO.el("a", { class: "bouton", href: PO.adresse("atlas"), "aria-current": en3d ? null : "true", texte: "Cercle" }),
          PO.el("a", { class: "bouton", href: PO.adresse("atlas", "3d"), "aria-current": en3d ? "true" : null, texte: "3D" })),
        PO.el("p", { class: "aide", texte: en3d
          ? "La partie la plus utilisée forme le tronc ; les autres s'y rattachent à la hauteur de leur couche : plus une partie s'appuie sur d'autres, plus elle est haute. Glissez pour tourner, molette pour zoomer."
          : "Chaque arc est une partie du code, chaque trait juste dedans un fichier. Les courbes sont les imports entre fichiers ; les pointes dehors, les fonctions (plus longues = plus de chemins possibles, point orange au-dessus de 10)." }));
      const zone = PO.el("div", { class: "atlas-mise" });
      main.appendChild(zone);
      if (en3d) {
        const { cadre } = atlas3d(m);
        zone.append(cadre, panneau(m, null));
      } else {
        let svg = null;
        let boucle = null;
        let survol = null;
        const maj = () => etatCercle(svg, survol || choisie, boucle);
        const cadre = PO.schema(() => (svg = dessinCercle(m)), "Atlas du code", () => {
          for (const g of svg.querySelectorAll(".atlas-partie")) {
            const id = g.dataset.partie;
            g.addEventListener("mouseenter", () => ((survol = id), maj()));
            g.addEventListener("mouseleave", () => ((survol = null), maj()));
            g.addEventListener("focus", () => ((survol = id), maj()));
            g.addEventListener("blur", () => ((survol = null), maj()));
            g.addEventListener("click", () => choisir(id));
            g.addEventListener("keydown", (ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), choisir(id)));
          }
          maj();
        });
        ecouteurs.add(maj);
        const choixBoucle = (i) => {
          boucle = i === null ? null : m.d.boucles[i];
          maj();
          zone.replaceChild(panneau(m, { courante: i, choisir: choixBoucle }), zone.lastChild);
        };
        zone.append(cadre, panneau(m, { courante: null, choisir: choixBoucle }));
      }
      PO.ajouter(main, PO.lecture("L'atlas en texte", PO.el("ul", {}, m.parties.map((p) =>
        PO.el("li", { texte: nom(p.id) + " : " + p.fichiers.length + " fichiers, utilisée par " + p.utiliseePar.size + " parties, en utilise " + p.utilise.size + ", " + p.imports + " imports vers d'autres parties." })))));
    },
  });
})(window.PulseOverview);
