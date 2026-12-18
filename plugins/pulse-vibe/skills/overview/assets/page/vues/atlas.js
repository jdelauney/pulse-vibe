// Pulse – vue Atlas du code (lot I, idée reprise d'Archify, code écrit pour Pulse) : tout le code lu d'un coup d'œil,
// avec sa légende. Couleur = rôle de la partie dans l'architecture (pages, écrans et actions, métier, stockage,
// services, commun ; gris : fourni par Pulse).
//   Cercle (SVG, dans le cadre des schémas) : les parties en arcs, rangées de l'adresse (pages) jusqu'au stockage ;
//   leurs fichiers en traits juste dedans ; chaque import entre fichiers en courbe, de la couleur de la partie qui
//   importe ; chaque fonction en pointe dehors (longueur selon sa complexité, point orange au-dessus de 10).
//   Infobulle sur tout élément ; clic sur une partie ou un fichier : son détail dans le panneau.
//   3D (canvas, sans bibliothèque) : un immeuble. Étage 0 : les parties qui ne s'appuient sur aucune autre ; chaque
//   étage s'appuie sur ceux du dessous. Sphère = partie (taille selon ses fichiers), trait fléché = imports.
// Données : meta.code.dependances (groupes, liens, boucles, atlas) calculées par scripts/overview/graphe.js.
(function (PO) {
  "use strict";

  const SEUIL = 10;
  // Rôles, dans l'ordre de l'architecture ; couleurs [thème sombre, thème clair] : une teinte par rôle (violet, rose,
  // jaune, bleu, indigo), commun en clair et fourni en sombre, sans vert ni orange (réservé à l'accent, charte).
  const ROLES = [
    { id: "pages", libelle: "Pages", aide: "les adresses de l'application", test: (id) => id === "app" || id.startsWith("app/"), couleurs: ["#B96AFF", "#7B2FD0"] },
    { id: "ecrans", libelle: "Écrans et actions", aide: "ce que la personne voit et lance", test: (id) => id.startsWith("src/features"), couleurs: ["#FF6FB5", "#C2357E"] },
    { id: "metier", libelle: "Métier", aide: "les règles et les traitements", test: (id) => id.startsWith("src/core"), couleurs: ["#F2C94C", "#9A7300"] },
    { id: "stockage", libelle: "Stockage", aide: "la lecture et l'écriture dans la base", test: (id) => id.startsWith("src/db"), couleurs: ["#4FA3E0", "#1F6FB0"] },
    { id: "services", libelle: "Services extérieurs", aide: "les branchements à d'autres services", test: (id) => id.startsWith("src/adapters"), couleurs: ["#8E93FF", "#454BC9"] },
    { id: "commun", libelle: "Commun", aide: "composants, réglages et outils partagés", test: () => true, couleurs: ["#E6E1EA", "#3D3846"] },
  ];
  const FOURNI = { id: "fourni", libelle: "Fourni par Pulse", aide: "le squelette et les recettes, repliés ailleurs", couleurs: ["#6E6878", "#A9A3B0"] };

  const deps = () => ((PO.donnees.meta || {}).code || {}).dependances || null;
  const style = (nom) => getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  const clair = () => document.documentElement.dataset.theme === "clair";
  const couleur = (role) => role.couleurs[clair() ? 1 : 0];
  // Pastille d'un rôle : ses deux couleurs en variables, le thème choisit (sans redessiner).
  const puce = (role) => PO.el("span", { class: "puce", style: "--puce-sombre:" + role.couleurs[0] + ";--puce-clair:" + role.couleurs[1] });
  const nom = (id) => (PO.nomGroupe ? PO.nomGroupe(id) : id);
  const nomFichier = (f) => f.split("/").pop();
  const pluriel = (n, un, plusieurs) => n + " " + (n > 1 ? plusieurs : un);

  /** Le modèle commun aux deux atlas : parties (avec rôle), fichiers, imports, fonctions, chiffres. */
  function modele() {
    const d = deps();
    const a = d.atlas || { fichiers: [], imports: [], fonctions: [] };
    const partieDe = new Map();
    for (const g of d.groupes) for (const f of g.fichiers) partieDe.set(f, g.id);
    const rangRole = (p) => (p.fourni ? ROLES.length : ROLES.indexOf(p.role));
    const parties = d.groupes.filter((g) => g.fichiers.some((f) => a.fichiers.includes(f))).map((g) => ({
      id: g.id, fourni: !!g.fourni, role: g.fourni ? FOURNI : ROLES.find((r) => r.test(g.id)), fichiers: a.fichiers.filter((f) => partieDe.get(f) === g.id),
      utiliseePar: new Set(), utilise: new Set(), imports: 0 }))
      .sort((x, y) => rangRole(x) - rangRole(y) || x.id.localeCompare(y.id));
    const parId = new Map(parties.map((p) => [p.id, p]));
    for (const l of d.liens || []) {
      if (!parId.has(l.de) || !parId.has(l.vers)) continue;
      parId.get(l.vers).utiliseePar.add(l.de);
      parId.get(l.de).utilise.add(l.vers);
      parId.get(l.de).imports += l.nombre;
    }
    const fichiers = a.fichiers.map((f) => ({ chemin: f, partie: partieDe.get(f), importe: [], importePar: [], fonctions: [] }));
    for (const [i, j] of a.imports) fichiers[i].importe.push(j), fichiers[j].importePar.push(i);
    for (const [i, v, n, l] of a.fonctions) fichiers[i].fonctions.push({ valeur: v, nom: n || null, ligne: l || null });
    const histogramme = new Array(20).fill(0);
    for (const [, v] of a.fonctions) histogramme[Math.min(20, v) - 1]++;
    const roles = [...ROLES, FOURNI].filter((r) => parties.some((p) => p.role === r));
    return { d, a, parties, parId, partieDe, fichiers, histogramme, roles };
  }

  // ------------------------------------------------------------------ choix (partie ou fichier), commun aux deux atlas
  let choix = null; // { type: "partie" | "fichier", id }
  const ecouteurs = new Set();
  function choisir(c) {
    choix = c && choix && choix.type === c.type && choix.id === c.id ? null : c;
    for (const f of ecouteurs) f(choix);
    PO.annoncer(choix ? (choix.type === "partie" ? "Partie choisie : " + nom(choix.id) : "Fichier choisi") : "Rien n'est choisi");
  }

  // ------------------------------------------------------------------ légende et lecture
  const icone = (contenu) => {
    const s = PO.svg("svg", { width: 28, height: 16, viewBox: "0 0 28 16", "aria-hidden": "true" });
    for (const c of contenu) s.appendChild(c);
    return s;
  };
  function legendeRoles(m) {
    return PO.el("ul", { class: "atlas-legende-roles" }, m.roles.map((r) => PO.el("li", {},
      puce(r), PO.el("strong", { texte: r.libelle }), PO.el("span", { class: "doux", texte: " · " + r.aide }))));
  }
  function legendeCercle(m) {
    const doux = style("--texte-doux");
    const accent = style("--accent");
    const formes = [
      [icone([PO.svg("path", { d: "M2 13 A16 16 0 0 1 26 13", stroke: couleur(ROLES[0]), "stroke-width": 4, fill: "none" })]), "Arc", "une partie du code (un dossier), de la couleur de son rôle"],
      [icone([PO.svg("line", { x1: 14, y1: 3, x2: 14, y2: 13, stroke: couleur(ROLES[1]), "stroke-width": 2 })]), "Trait juste dedans", "un fichier"],
      [icone([PO.svg("path", { d: "M2 13 C8 2 20 2 26 13", stroke: couleur(ROLES[0]), "stroke-width": 1.5, fill: "none" })]), "Courbe", "un fichier en utilise un autre (import), de la couleur de celui qui l'utilise"],
      [icone([PO.svg("line", { x1: 4, y1: 8, x2: 24, y2: 8, stroke: doux, "stroke-width": 1.5 })]), "Pointe dehors", "une fonction ; plus elle est longue, plus elle a de chemins possibles"],
      [icone([PO.svg("line", { x1: 4, y1: 8, x2: 20, y2: 8, stroke: accent, "stroke-width": 1.5 }), PO.svg("circle", { cx: 21, cy: 8, r: 3, fill: accent })]), "Point orange", "une fonction à plus de " + SEUIL + " chemins : à tester davantage, ou à découper"],
    ];
    return PO.el("div", { class: "atlas-legende", role: "group", "aria-label": "Légende de l'atlas" },
      PO.el("ul", { class: "atlas-legende-formes" }, formes.map(([i, t, a]) => PO.el("li", {}, i, PO.el("strong", { texte: t }), PO.el("span", { class: "doux", texte: " · " + a })))),
      legendeRoles(m));
  }
  function legende3d(m) {
    const formes = [
      ["Plateau", "un étage. L'étage 0 réunit les parties qui ne s'appuient sur aucune autre ; chaque étage s'appuie sur ceux du dessous"],
      ["Sphère", "une partie du code ; plus elle est grosse, plus elle a de fichiers ; les petits points autour sont ses fichiers"],
      ["Trait fléché", "une partie en utilise une autre ; plus il est épais, plus il y a d'imports"],
    ];
    return PO.el("div", { class: "atlas-legende", role: "group", "aria-label": "Légende de l'atlas 3D" },
      PO.el("ul", { class: "atlas-legende-formes" }, formes.map(([t, a]) => PO.el("li", {}, PO.el("strong", { texte: t }), PO.el("span", { class: "doux", texte: " · " + a })))),
      legendeRoles(m));
  }
  const aRegarder = () => PO.el("details", { class: "atlas-regarder", open: true },
    PO.el("summary", { texte: "Ce qu'il faut regarder" }),
    PO.el("ul", {},
      PO.el("li", { texte: "Une partie où arrivent beaucoup de courbes est utilisée partout : la modifier touche beaucoup d'endroits." }),
      PO.el("li", { texte: "Une courbe qui part du stockage ou du métier vers les écrans va à contre-sens de l'architecture : à vérifier." }),
      PO.el("li", { texte: "Les points orange : des fonctions compliquées, à tester davantage ou à découper." }),
      PO.el("li", { texte: "Une boucle d'imports (panneau de droite) : des fichiers qui dépendent l'un de l'autre." })));

  // ------------------------------------------------------------------ infobulle
  function bulle(conteneur) {
    const b = PO.el("div", { class: "atlas-bulle", hidden: true, role: "tooltip" });
    conteneur.appendChild(b);
    return {
      montrer(texte, ev) {
        const r = conteneur.getBoundingClientRect();
        b.replaceChildren(...texte.split("\n").map((l, i) => PO.el(i ? "span" : "strong", { texte: l })));
        b.hidden = false;
        b.style.left = Math.max(8, Math.min(ev.clientX - r.left + 14, r.width - b.offsetWidth - 8)) + "px";
        b.style.top = ev.clientY - r.top + 16 + "px";
      },
      cacher: () => (b.hidden = true),
    };
  }
  const texteFonction = (f, x) => (x.nom || "fonction sans nom") + (x.ligne ? " (ligne " + x.ligne + ")" : "") + "\n" + pluriel(x.valeur, "chemin possible", "chemins possibles") + " · " + nomFichier(f.chemin);
  const texteFichier = (f) => f.chemin + "\nutilise " + pluriel(f.importe.length, "fichier", "fichiers") + " · utilisé par " + f.importePar.length + (f.fonctions.length ? " · " + pluriel(f.fonctions.length, "fonction", "fonctions") : "");
  const textePartie = (p) => nom(p.id) + " · " + p.role.libelle + "\n" + pluriel(p.fichiers.length, "fichier", "fichiers") + " · utilisée par " + pluriel(p.utiliseePar.size, "partie", "parties") + " · en utilise " + p.utilise.size;

  // ------------------------------------------------------------------ atlas circulaire
  function dessinCercle(m) {
    const R = 300;
    const marge = 330;
    const T = 2 * (R + marge);
    const C = T / 2;
    const total = m.parties.reduce((n, p) => n + Math.max(1, p.fichiers.length), 0);
    const ecart = 0.03;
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
    const mil = (id) => (angles.get(id)[0] + angles.get(id)[1]) / 2;
    m.a.imports.forEach(([i, j]) => {
      const fa = m.fichiers[i];
      const fb = m.fichiers[j];
      const [x0, y0] = pt(angleFichier.get(fa.chemin), R - 14);
      const [x3, y3] = pt(angleFichier.get(fb.chemin), R - 14);
      const rc = fa.partie === fb.partie ? R * 0.72 : R * 0.4;
      const [x1, y1] = pt(mil(fa.partie), rc);
      const [x2, y2] = pt(mil(fb.partie), rc);
      couches.courbes.appendChild(PO.svg("path", { class: "atlas-courbe", "data-de": fa.partie, "data-vers": fb.partie, "data-i": i, "data-j": j, stroke: couleur(m.parId.get(fa.partie).role), "stroke-opacity": 0.4, "stroke-width": 1.1,
        d: "M" + f2(x0) + "," + f2(y0) + " C" + f2(x1) + "," + f2(y1) + " " + f2(x2) + "," + f2(y2) + " " + f2(x3) + "," + f2(y3) }));
    });
    m.fichiers.forEach((f, i) => {
      if (!f.fonctions.length) return;
      const p = m.parId.get(f.partie);
      const largeur = (angles.get(p.id)[1] - angles.get(p.id)[0]) / Math.max(1, p.fichiers.length);
      f.fonctions.forEach((x, k) => {
        const ang = angleFichier.get(f.chemin) + (f.fonctions.length > 1 ? (k / (f.fonctions.length - 1) - 0.5) * largeur * 0.8 : 0);
        const long = 6 + 7 * Math.sqrt(x.valeur);
        const [x0, y0] = pt(ang, R + 14);
        const [x1, y1] = pt(ang, R + 14 + long);
        const g = PO.svg("g", { class: "atlas-pointe", "data-partie": p.id, "data-fichier": i, "data-fonction": k });
        g.appendChild(PO.svg("line", { x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), stroke: x.valeur > SEUIL ? accent : doux, "stroke-opacity": x.valeur > SEUIL ? 0.95 : 0.55, "stroke-width": 1.2 }));
        if (x.valeur > SEUIL) g.appendChild(PO.svg("circle", { class: "atlas-haut", cx: f2(x1), cy: f2(y1), r: 3, fill: accent }));
        g.appendChild(PO.svg("line", { class: "atlas-prise", x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), stroke: "transparent", "stroke-width": 6 }));
        couches.pointes.appendChild(g);
      });
    });
    for (const p of m.parties) {
      const [d0, d1] = angles.get(p.id);
      const arc = (r) => {
        const [ax, ay] = pt(d0, r);
        const [bx, by] = pt(d1, r);
        return "M" + f2(ax) + "," + f2(ay) + " A" + r + "," + r + " 0 " + (d1 - d0 > Math.PI ? 1 : 0) + " 1 " + f2(bx) + "," + f2(by);
      };
      const g = PO.svg("g", { class: "atlas-partie", "data-partie": p.id, tabindex: "0", role: "button", "aria-label": textePartie(p).replace("\n", " : ") });
      g.appendChild(PO.svg("path", { d: arc(R), stroke: couleur(p.role), "stroke-width": 8, fill: "none" }));
      g.appendChild(PO.svg("path", { class: "atlas-prise", d: arc(R), stroke: "transparent", "stroke-width": 26, fill: "none" }));
      const milieu = (d0 + d1) / 2;
      const [lx, ly] = pt(milieu, R + 82);
      const deg = (milieu * 180) / Math.PI;
      const retourne = deg > 90 && deg < 270;
      const libelle = (nom(p.id).length > 30 ? nom(p.id).slice(0, 29) + "…" : nom(p.id)) + " · " + p.fichiers.length;
      g.appendChild(PO.svg("text", { x: f2(lx), y: f2(ly), fill: p.fourni ? doux : texte, "font-size": 17, "font-weight": 500, "text-anchor": retourne ? "end" : "start", "dominant-baseline": "middle",
        transform: "rotate(" + f2(retourne ? deg + 180 : deg) + " " + f2(lx) + " " + f2(ly) + ")", texte: libelle }));
      couches.arcs.appendChild(g);
      for (const f of p.fichiers) {
        const i = m.a.fichiers.indexOf(f);
        const [x0, y0] = pt(angleFichier.get(f), R - 11);
        const [x1, y1] = pt(angleFichier.get(f), R - 4);
        const t = PO.svg("g", { class: "atlas-fichier", "data-partie": p.id, "data-fichier": i });
        t.appendChild(PO.svg("line", { x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), stroke: couleur(p.role), "stroke-width": 1.6 }));
        t.appendChild(PO.svg("line", { class: "atlas-prise", x1: f2(x0), y1: f2(y0), x2: f2(x1), y2: f2(y1), stroke: "transparent", "stroke-width": 7 }));
        couches.fichiers.appendChild(t);
      }
    }
    svg.append(couches.courbes, couches.boucle, couches.pointes, couches.fichiers, couches.marques, couches.arcs);
    svg.atlas = { m, pt, angleFichier, R, couches };
    return svg;
  }

  /** L'atlas circulaire à l'état du choix (ou du survol) : partie ou fichier allumé, boucle dessinée. */
  function etatCercle(svg, c, boucle) {
    if (!svg || !svg.atlas) return;
    const { m, pt, angleFichier, R, couches } = svg.atlas;
    svg.classList.toggle("atlas-actif", !!c || !!boucle);
    const fichier = c && c.type === "fichier" ? Number(c.id) : null;
    const partie = c && (c.type === "partie" ? c.id : m.fichiers[fichier] && m.fichiers[fichier].partie);
    for (const x of couches.courbes.children) {
      const sort = fichier !== null ? Number(x.dataset.i) === fichier : !!partie && x.dataset.de === partie;
      const entre = fichier !== null ? Number(x.dataset.j) === fichier : !!partie && x.dataset.vers === partie && x.dataset.de !== partie;
      x.classList.toggle("allume", sort || entre);
      x.classList.toggle("entrant", entre && !sort);
    }
    for (const n of svg.querySelectorAll(".atlas-partie, .atlas-fichier, .atlas-pointe")) {
      const ok = fichier !== null ? n.dataset.fichier === String(fichier) || (n.classList.contains("atlas-partie") && n.dataset.partie === partie) : !!partie && n.dataset.partie === partie;
      n.classList.toggle("allume", ok);
    }
    // Les fichiers de la partie utilisés par d'autres parties : marque juste dedans (sa surface utilisée).
    couches.marques.replaceChildren();
    if (partie && fichier === null) {
      for (const f of m.fichiers) {
        if (f.partie !== partie) continue;
        const venues = new Set(f.importePar.map((i) => m.fichiers[i].partie).filter((x) => x !== partie));
        if (!venues.size) continue;
        const [x0, y0] = pt(angleFichier.get(f.chemin), R - 17);
        const [x1, y1] = pt(angleFichier.get(f.chemin), R - 17 - 6 * venues.size);
        couches.marques.appendChild(PO.svg("line", { x1: x0, y1: y0, x2: x1, y2: y1, stroke: style("--accent"), "stroke-width": 2.4, "stroke-linecap": "round" }));
      }
    }
    couches.boucle.replaceChildren();
    if (boucle) {
      const rang = new Map(m.a.fichiers.map((f, i) => [f, i]));
      for (const e of boucle.etapes) {
        const x = [...couches.courbes.children].find((y) => Number(y.dataset.i) === rang.get(e.de) && Number(y.dataset.j) === rang.get(e.vers));
        if (x) couches.boucle.appendChild(PO.svg("path", { d: x.getAttribute("d"), stroke: style("--accent"), "stroke-width": 2.6 }));
      }
    }
  }

  // ------------------------------------------------------------------ atlas 3D : un immeuble d'étages (canvas)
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
    const H = 120;
    const S = 210;
    const etages = new Map();
    for (const p of m.parties) etages.set(couche.get(p.id), [...(etages.get(couche.get(p.id)) || []), p]);
    const noeuds = new Map();
    const plateaux = [];
    for (const [c, liste] of [...etages].sort((a, b) => a[0] - b[0])) {
      const cols = Math.ceil(Math.sqrt(liste.length));
      const rangs = Math.ceil(liste.length / cols);
      liste.forEach((p, k) => {
        const col = k % cols;
        const rg = Math.floor(k / cols);
        noeuds.set(p.id, { p, x: (col - (cols - 1) / 2) * S, y: c * H, z: (rg - (rangs - 1) / 2) * S });
      });
      plateaux.push({ c, y: c * H, demiX: ((cols - 1) / 2) * S + 110, demiZ: ((rangs - 1) / 2) * S + 110 });
    }
    const points = [];
    for (const n of noeuds.values()) {
      const k = n.p.fichiers.length;
      const rayon = 16 + 5 * Math.sqrt(k);
      for (let i = 0; i < k; i++) {
        const t = Math.acos(1 - (2 * (i + 0.5)) / k);
        const f = Math.PI * (1 + Math.sqrt(5)) * i;
        points.push({ partie: n.p.id, x: n.x + rayon * Math.sin(t) * Math.cos(f), y: n.y + rayon * Math.cos(t), z: n.z + rayon * Math.sin(t) * Math.sin(f) });
      }
    }
    const haut = Math.max(...plateaux.map((p) => p.y));
    const large = 2 * Math.max(...plateaux.map((p) => Math.max(p.demiX, p.demiZ)));
    return { noeuds, plateaux, points, couche, haut, large, liens: (m.d.liens || []).filter((l) => noeuds.has(l.de) && noeuds.has(l.vers)) };
  }

  function atlas3d(m) {
    const sc = scene3d(m);
    const toile = PO.el("canvas", { class: "atlas-toile", role: "img", "aria-label": "Atlas 3D : " + sc.plateaux.length + " étages. Glissez pour tourner, molette pour zoomer ; la lecture en texte, sous l'atlas, dit la même chose." });
    const scene = PO.el("div", { class: "atlas-scene" }, toile);
    const info = bulle(scene);
    const DEPART = { lacet: 0.55, tangage: 0.42, zoom: 1 };
    const etat = Object.assign({ survol: null }, DEPART);
    toile.etat = etat;
    const cadre = PO.el("div", { class: "cadre-diagramme atlas-3d", role: "group", "aria-label": "Atlas 3D du code" });
    const bouton = (texte, aide, action) => PO.el("button", { type: "button", class: "bouton-schema", "aria-label": aide, title: aide, texte, onclick: () => (action(), dessiner()) });
    const outils = PO.el("div", { class: "schema-outils", role: "toolbar", "aria-label": "Tourner l'atlas 3D" },
      bouton("⟲", "Tourner vers la gauche", () => (etat.lacet -= Math.PI / 12)),
      bouton("⟳", "Tourner vers la droite", () => (etat.lacet += Math.PI / 12)),
      bouton("↑", "Voir de plus haut", () => (etat.tangage = Math.min(1.45, etat.tangage + 0.15))),
      bouton("↓", "Voir de plus bas", () => (etat.tangage = Math.max(0, etat.tangage - 0.15))),
      PO.el("span", { class: "separateur-outils", "aria-hidden": "true" }),
      bouton("−", "Zoom arrière", () => (etat.zoom = Math.max(0.3, etat.zoom / 1.2))),
      bouton("+", "Zoom avant", () => (etat.zoom = Math.min(4, etat.zoom * 1.2))),
      bouton("Ajuster", "Revenir à la vue de départ", () => Object.assign(etat, DEPART)),
      PO.el("span", { class: "separateur-outils", "aria-hidden": "true" }),
      PO.el("button", { type: "button", class: "bouton-schema", "aria-label": "Voir l'atlas en plein écran", title: "Plein écran", texte: "⛶", onclick: () => (document.fullscreenElement === cadre ? document.exitFullscreen() : cadre.requestFullscreen && cadre.requestFullscreen().catch(() => {})) }));
    cadre.append(outils, scene);

    // Cadrage : les contours projetés (plateaux et parties) à l'échelle 1, puis mis à la taille de la toile.
    function brut(x, y, z) {
      const cy = sc.haut / 2;
      const cl = Math.cos(etat.lacet), sl = Math.sin(etat.lacet), ct = Math.cos(etat.tangage), st = Math.sin(etat.tangage);
      const x1 = x * cl - z * sl;
      const z1 = x * sl + z * cl;
      const y0 = y - cy;
      const y1 = y0 * ct - z1 * st;
      const z2 = y0 * st + z1 * ct;
      const f = 1400 / (1400 + z2);
      return { x: x1 * f, y: -y1 * f, z: z2, f };
    }
    let cadrage = null;
    function cadrer(w, h) {
      const pts = [];
      for (const pl of sc.plateaux) for (const [x, z] of [[-pl.demiX, -pl.demiZ], [pl.demiX, -pl.demiZ], [pl.demiX, pl.demiZ], [-pl.demiX, pl.demiZ]]) pts.push(brut(x, pl.y, z));
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const bx = [Math.min(...xs) - 60, Math.max(...xs) + 60];
      const by = [Math.min(...ys) - 40, Math.max(...ys) + 40];
      const e = Math.min(w / (bx[1] - bx[0]), h / (by[1] - by[0])) * etat.zoom;
      cadrage = { e, ox: w / 2 - ((bx[0] + bx[1]) / 2) * e, oy: h / 2 - ((by[0] + by[1]) / 2) * e };
    }
    function projeter(x, y, z) {
      const p = brut(x, y, z);
      return { x: cadrage.ox + p.x * cadrage.e, y: cadrage.oy + p.y * cadrage.e, z: p.z, f: p.f * cadrage.e };
    }
    const partieActive = () => etat.survol || (choix && (choix.type === "partie" ? choix.id : (m.fichiers[choix.id] || {}).partie)) || null;
    function dessiner() {
      const dpr = window.devicePixelRatio || 1;
      const w = toile.clientWidth || 800;
      const h = toile.clientHeight || 520;
      toile.width = Math.round(w * dpr);
      toile.height = Math.round(h * dpr);
      const c = toile.getContext("2d");
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      cadrer(w, h);
      const texte = style("--texte");
      const doux = style("--texte-doux");
      const accent = style("--accent");
      const actif = partieActive();
      const lies = new Set(actif && m.parId.has(actif) ? [actif, ...m.parId.get(actif).utilise, ...m.parId.get(actif).utiliseePar] : []);
      const eteint = (id) => actif && !lies.has(id);
      // Plateaux (étages), du bas vers le haut, avec leur nom.
      c.font = "600 13px Figtree, ui-sans-serif, system-ui, sans-serif";
      for (const pl of sc.plateaux) {
        const coins = [[-pl.demiX, -pl.demiZ], [pl.demiX, -pl.demiZ], [pl.demiX, pl.demiZ], [-pl.demiX, pl.demiZ]].map(([x, z]) => projeter(x, pl.y, z));
        c.globalAlpha = 0.3;
        c.fillStyle = style("--fond-attenue");
        c.beginPath();
        coins.forEach((q, i) => (i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)));
        c.closePath();
        c.fill();
        c.globalAlpha = 0.9;
        c.strokeStyle = style("--bord-fort");
        c.lineWidth = 1;
        c.stroke();
        const g = coins.reduce((a, q) => (q.x < a.x ? q : a), coins[0]);
        c.globalAlpha = 1;
        c.fillStyle = doux;
        c.fillText("Étage " + pl.c + (pl.c === 0 ? " · ne s'appuie sur aucune autre partie" : ""), g.x + 6, g.y - 8);
      }
      // Liens entre parties : trait fléché vers la partie utilisée, épaisseur selon le nombre d'imports.
      const max = Math.max(1, ...sc.liens.map((l) => l.nombre));
      for (const l of sc.liens) {
        const a = sc.noeuds.get(l.de);
        const b = sc.noeuds.get(l.vers);
        const pa = projeter(a.x, a.y, a.z);
        const pb = projeter(b.x, b.y, b.z);
        const lie = actif && (l.de === actif || l.vers === actif);
        c.globalAlpha = actif ? (lie ? 0.95 : 0.05) : 0.45;
        c.strokeStyle = c.fillStyle = lie && l.vers === actif ? doux : couleur(a.p.role);
        c.lineWidth = 0.8 + (3.2 * l.nombre) / max;
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.hypot(dx, dy) || 1;
        const rb = (8 + 2.4 * Math.sqrt(b.p.fichiers.length)) * pb.f + 3;
        const fx = pb.x - (dx / d) * rb;
        const fy = pb.y - (dy / d) * rb;
        c.beginPath();
        c.moveTo(pa.x, pa.y);
        c.lineTo(fx, fy);
        c.stroke();
        const t = 7 + c.lineWidth;
        c.beginPath();
        c.moveTo(fx, fy);
        c.lineTo(fx - (dx / d) * t - (dy / d) * t * 0.5, fy - (dy / d) * t + (dx / d) * t * 0.5);
        c.lineTo(fx - (dx / d) * t + (dy / d) * t * 0.5, fy - (dy / d) * t - (dx / d) * t * 0.5);
        c.closePath();
        c.fill();
      }
      // Fichiers et parties, du plus loin au plus proche.
      const objets = [
        ...sc.points.map((p) => ({ type: "point", p, q: projeter(p.x, p.y, p.z) })),
        ...[...sc.noeuds.values()].map((n) => ({ type: "partie", n, q: projeter(n.x, n.y, n.z) })),
      ].sort((a, b) => b.q.z - a.q.z);
      toile.cibles = [];
      c.font = "500 12px Figtree, ui-sans-serif, system-ui, sans-serif";
      for (const o of objets) {
        if (o.type === "point") {
          c.globalAlpha = eteint(o.p.partie) ? 0.1 : 0.7;
          c.fillStyle = couleur(m.parId.get(o.p.partie).role);
          c.beginPath();
          c.arc(o.q.x, o.q.y, Math.max(1, 2 * o.q.f), 0, 2 * Math.PI);
          c.fill();
          continue;
        }
        const p = o.n.p;
        const r = Math.max(5, (8 + 2.4 * Math.sqrt(p.fichiers.length)) * o.q.f);
        const choisie = choix && choix.type === "partie" && choix.id === p.id;
        c.globalAlpha = eteint(p.id) ? 0.18 : 1;
        c.fillStyle = couleur(p.role);
        c.strokeStyle = choisie || p.id === etat.survol ? accent : texte;
        c.lineWidth = choisie ? 3 : 1;
        c.beginPath();
        c.arc(o.q.x, o.q.y, r, 0, 2 * Math.PI);
        c.fill();
        c.stroke();
        c.fillStyle = texte;
        const n = nom(p.id).length > 26 ? nom(p.id).slice(0, 25) + "…" : nom(p.id);
        c.fillText(n, o.q.x - c.measureText(n).width / 2, o.q.y + r + 14);
        toile.cibles.push({ id: p.id, x: o.q.x, y: o.q.y, r: r + 4 });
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
      if (toile.setPointerCapture) toile.setPointerCapture(ev.pointerId);
    });
    toile.addEventListener("pointermove", (ev) => {
      if (glisse) {
        const dx = ev.clientX - glisse.x;
        const dy = ev.clientY - glisse.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) glisse.bouge = true;
        etat.lacet = glisse.l + dx * 0.01;
        etat.tangage = Math.max(0, Math.min(1.45, glisse.t + dy * 0.008));
        info.cacher();
        dessiner();
        return;
      }
      const t = cibleSous(ev);
      const avant = etat.survol;
      etat.survol = t ? t.id : null;
      if (t) info.montrer(textePartie(m.parId.get(t.id)) + "\nétage " + sc.couche.get(t.id), ev);
      else info.cacher();
      if (avant !== etat.survol) dessiner();
    });
    toile.addEventListener("pointerleave", () => ((etat.survol = null), info.cacher(), dessiner()));
    toile.addEventListener("pointerup", (ev) => {
      const g = glisse;
      glisse = null;
      if (g && !g.bouge) {
        const t = cibleSous(ev);
        if (t) choisir({ type: "partie", id: t.id });
      }
    });
    toile.addEventListener("wheel", (ev) => {
      ev.preventDefault();
      etat.zoom = Math.max(0.3, Math.min(4, etat.zoom * (ev.deltaY < 0 ? 1.12 : 1 / 1.12)));
      dessiner();
    }, { passive: false });
    toile.dessiner = dessiner;
    if (window.ResizeObserver) new ResizeObserver(() => dessiner()).observe(toile);
    new MutationObserver(() => document.contains(toile) && dessiner()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    ecouteurs.add(() => (document.contains(toile) ? dessiner() : null));
    requestAnimationFrame(dessiner);
    return { cadre, sc };
  }

  // ------------------------------------------------------------------ panneau
  function panneau(m, boucles) {
    const detail = PO.el("div", { class: "atlas-detail", "aria-live": "polite" });
    const lienFichier = (i) => PO.el("li", {}, PO.el("button", { type: "button", class: "lien-voisin", texte: m.fichiers[i].chemin, onclick: () => choisir({ type: "fichier", id: i }) }));
    const remplir = (...x) => (detail.replaceChildren(), PO.ajouter(detail, ...x));
    const majDetail = (c) => {
      if (c && c.type === "partie" && m.parId.has(c.id)) {
        const p = m.parId.get(c.id);
        remplir(PO.el("p", { class: "titre-choix", texte: "Partie choisie" }), PO.el("p", { class: "atlas-nom", texte: nom(p.id) }),
          PO.el("p", { class: "aide" }, puce(p.role), " " + p.role.libelle + " · " + pluriel(p.fichiers.length, "fichier", "fichiers") + " · ", PO.el("code", { texte: p.id })),
          PO.el("p", { class: "fiche-rapide-sous", texte: "Utilisée par (" + p.utiliseePar.size + ")" }), PO.el("p", { class: "aide", texte: [...p.utiliseePar].map(nom).join(", ") || "aucune autre partie" }),
          PO.el("p", { class: "fiche-rapide-sous", texte: "Utilise (" + p.utilise.size + ")" }), PO.el("p", { class: "aide", texte: [...p.utilise].map(nom).join(", ") || "aucune autre partie" }),
          PO.el("button", { type: "button", class: "bouton-discret", texte: "Ne plus choisir", onclick: () => choisir(c) }));
      } else if (c && c.type === "fichier" && m.fichiers[c.id]) {
        const f = m.fichiers[c.id];
        const racine = ((PO.donnees.meta || {}).racine || "").replace(/\/$/, "");
        remplir(PO.el("p", { class: "titre-choix", texte: "Fichier choisi" }), PO.el("p", { class: "atlas-nom", texte: nomFichier(f.chemin) }),
          PO.el("p", { class: "aide" }, PO.el("code", { texte: f.chemin }), racine ? [" · ", PO.el("a", { class: "lien-editeur", href: "vscode://file/" + encodeURI(racine + "/" + f.chemin), texte: "Ouvrir dans VS Code" })] : null),
          PO.el("p", { class: "aide", texte: "Partie : " + nom(f.partie) }),
          f.fonctions.length ? [PO.el("p", { class: "fiche-rapide-sous", texte: "Fonctions mesurées" }), PO.el("ul", { class: "atlas-liste" }, f.fonctions.map((x) => PO.el("li", { class: x.valeur > SEUIL ? "haut" : null, texte: (x.nom || "sans nom") + (x.ligne ? ", ligne " + x.ligne : "") + " : " + pluriel(x.valeur, "chemin", "chemins") })))] : null,
          PO.el("p", { class: "fiche-rapide-sous", texte: "Utilise (" + f.importe.length + ")" }), f.importe.length ? PO.el("ul", { class: "atlas-liste" }, f.importe.map(lienFichier)) : PO.el("p", { class: "aide", texte: "aucun autre fichier lu" }),
          PO.el("p", { class: "fiche-rapide-sous", texte: "Utilisé par (" + f.importePar.length + ")" }), f.importePar.length ? PO.el("ul", { class: "atlas-liste" }, f.importePar.map(lienFichier)) : PO.el("p", { class: "aide", texte: "aucun autre fichier lu" }),
          PO.el("button", { type: "button", class: "bouton-discret", texte: "Ne plus choisir", onclick: () => choisir(c) }));
      } else remplir(PO.el("p", { class: "aide", texte: "Survolez un élément pour son nom ; cliquez une partie ou un fichier pour son détail ici." }));
    };
    majDetail(choix);
    ecouteurs.add(majDetail);
    const max = Math.max(1, ...m.histogramme);
    return PO.el("aside", { class: "atlas-panneau", "aria-label": "Détail et chiffres de l'atlas" },
      detail,
      PO.el("p", { class: "titre-choix", texte: "En tout" }),
      PO.el("ul", { class: "atlas-totaux" },
        [[m.a.fichiers.length, "fichiers"], [m.a.imports.length, "imports entre fichiers"], [m.a.fonctions.length, "fonctions mesurées"], [m.parties.length, "parties"]].map(([n, t]) => PO.el("li", {}, PO.el("strong", { texte: String(n) }), PO.el("span", { texte: t })))),
      m.a.tronque ? PO.el("p", { class: "aide", texte: "Projet très grand : l'atlas montre les 3 000 premiers fichiers et 20 000 imports." }) : null,
      m.a.fonctions.length ? [
        PO.el("p", { class: "titre-choix", texte: "Complexité des fonctions" }),
        PO.el("div", { class: "atlas-histo", role: "img", "aria-label": "Nombre de fonctions par nombre de chemins possibles : " + m.histogramme.map((n, i) => (i === 19 ? "20 et plus" : i + 1) + " chemins : " + n).filter((x) => !/ : 0$/.test(x)).join(", ") },
          m.histogramme.map((n, i) => PO.el("span", { class: i + 1 > SEUIL ? "haut" : null, style: "height:" + Math.round((100 * Math.sqrt(n)) / Math.sqrt(max)) + "%", title: (i === 19 ? "20 et plus" : i + 1) + " chemins : " + pluriel(n, "fonction", "fonctions") }))),
        PO.el("p", { class: "atlas-axe" }, PO.el("span", { texte: "1 chemin" }), PO.el("span", { texte: "10" }), PO.el("span", { texte: "20 et plus" })),
        PO.el("p", { class: "aide", texte: "Hauteur : nombre de fonctions. Au-dessus de 10 chemins (orange), une fonction demande plus de tests." }),
      ] : null,
      PO.el("p", { class: "titre-choix", texte: "Les parties" }),
      PO.el("table", { class: "atlas-tableau" },
        PO.el("colgroup", {}, PO.el("col", { class: "atlas-col-nom" }), PO.el("col", {}), PO.el("col", {}), PO.el("col", {})),
        PO.el("thead", {}, PO.el("tr", {}, PO.el("th", { scope: "col", texte: "Partie" }), PO.el("th", { scope: "col", texte: "Fichiers" }), PO.el("th", { scope: "col", texte: "Utilisée par" }), PO.el("th", { scope: "col", texte: "Utilise" }))),
        PO.el("tbody", {}, m.parties.slice().sort((a, b) => b.utiliseePar.size - a.utiliseePar.size || b.utilise.size - a.utilise.size).map((p) => PO.el("tr", {},
          PO.el("th", { scope: "row" }, PO.el("button", { type: "button", "data-partie": p.id, onclick: () => choisir({ type: "partie", id: p.id }) }, puce(p.role), PO.el("span", { class: "atlas-nom-court", texte: nom(p.id) }))),
          PO.el("td", { texte: String(p.fichiers.length) }), PO.el("td", { texte: String(p.utiliseePar.size) }), PO.el("td", { texte: String(p.utilise.size) }))))),
      PO.el("p", { class: "aide", texte: "« Utilisée par » et « Utilise » comptent les autres parties. Une partie utilisée par beaucoup d'autres est délicate à modifier." }),
      boucles && (m.d.boucles || []).length ? [PO.el("p", { class: "titre-choix", texte: "Boucles d'imports" }),
        PO.el("ul", { class: "atlas-classement" }, m.d.boucles.map((b, i) => PO.el("li", {}, PO.el("button", { type: "button", "aria-pressed": String(boucles.courante === i), onclick: () => boucles.choisir(boucles.courante === i ? null : i), texte: "Boucle " + (i + 1) + " : " + b.fichiers.map(nomFichier).join(" → ") }))))] : null);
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
      if (choix && ((choix.type === "partie" && !m.parId.has(choix.id)) || (choix.type === "fichier" && !m.fichiers[choix.id]))) choix = null;
      PO.ajouter(main,
        PO.el("h1", { texte: "Atlas du code" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("div", { class: "bascule-atlas", role: "group", "aria-label": "Forme de l'atlas" },
          PO.el("a", { class: "bouton", href: PO.adresse("atlas"), "aria-current": en3d ? null : "true", texte: "Cercle" }),
          PO.el("a", { class: "bouton", href: PO.adresse("atlas", "3d"), "aria-current": en3d ? "true" : null, texte: "Étages en 3D" })),
        en3d ? legende3d(m) : legendeCercle(m),
        aRegarder());
      const zone = PO.el("div", { class: "atlas-mise" });
      main.appendChild(zone);
      if (en3d) zone.append(atlas3d(m).cadre, panneau(m, null));
      else {
        let svg = null;
        let boucle = null;
        let survol = null;
        let info = null;
        const maj = () => etatCercle(svg, survol || choix, boucle);
        const sous = (cible) => cible && cible.closest && cible.closest(".atlas-partie, .atlas-fichier, .atlas-pointe, .atlas-courbe");
        const cadre = PO.schema(() => (svg = dessinCercle(m)), "Atlas du code", () => {
          // Le dessin maison arrive avant le retour de PO.schema : le cadre se retrouve par le dessin.
          if (!info) info = bulle(svg.closest(".schema-mermaid"));
          svg.addEventListener("mouseover", (ev) => {
            const n = sous(ev.target);
            if (!n) return;
            if (n.classList.contains("atlas-partie")) survol = { type: "partie", id: n.dataset.partie };
            else if (n.classList.contains("atlas-fichier") || n.classList.contains("atlas-pointe")) survol = { type: "fichier", id: Number(n.dataset.fichier) };
            else return;
            maj();
          });
          svg.addEventListener("mousemove", (ev) => {
            const n = sous(ev.target);
            if (!n) return info.cacher();
            if (n.classList.contains("atlas-partie")) info.montrer(textePartie(m.parId.get(n.dataset.partie)), ev);
            else if (n.classList.contains("atlas-fichier")) info.montrer(texteFichier(m.fichiers[n.dataset.fichier]), ev);
            else if (n.classList.contains("atlas-pointe")) {
              const f = m.fichiers[n.dataset.fichier];
              info.montrer(texteFonction(f, f.fonctions[n.dataset.fonction]), ev);
            } else info.montrer(nomFichier(m.fichiers[n.dataset.i].chemin) + " utilise " + nomFichier(m.fichiers[n.dataset.j].chemin) + "\n" + nom(n.dataset.de) + " → " + nom(n.dataset.vers), ev);
          });
          svg.addEventListener("mouseout", (ev) => {
            if (sous(ev.target) && !sous(ev.relatedTarget)) {
              survol = null;
              maj();
              info.cacher();
            }
          });
          svg.addEventListener("click", (ev) => {
            const n = sous(ev.target);
            if (!n) return;
            if (n.classList.contains("atlas-partie")) choisir({ type: "partie", id: n.dataset.partie });
            else if (n.classList.contains("atlas-fichier") || n.classList.contains("atlas-pointe")) choisir({ type: "fichier", id: Number(n.dataset.fichier) });
          });
          for (const g of svg.querySelectorAll(".atlas-partie")) {
            g.addEventListener("focus", () => ((survol = { type: "partie", id: g.dataset.partie }), maj()));
            g.addEventListener("blur", () => ((survol = null), maj()));
            g.addEventListener("keydown", (ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), choisir({ type: "partie", id: g.dataset.partie })));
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
        PO.el("li", { texte: nom(p.id) + " (" + p.role.libelle + ") : " + pluriel(p.fichiers.length, "fichier", "fichiers") + ", utilisée par " + pluriel(p.utiliseePar.size, "partie", "parties") + ", en utilise " + p.utilise.size + ", " + pluriel(p.imports, "import", "imports") + " vers d'autres parties." })))));
    },
  });
})(window.PulseOverview);
