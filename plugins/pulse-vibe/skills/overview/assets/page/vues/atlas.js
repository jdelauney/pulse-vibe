// Pulse – vue Atlas du code (lot I, idée reprise d'Archify, code écrit pour Pulse) : tout le code lu d'un coup d'œil,
// avec sa légende. Couleur = rôle de la partie dans l'architecture (pages, écrans et actions, métier, stockage,
// services, commun ; gris : fourni par Pulse).
//   Plan en couches (SVG, dans le cadre des schémas) : une bande par rôle, de l'adresse (en haut) jusqu'au stockage ;
//   une carte par partie (largeur selon ses fichiers, point orange : fonctions à plus de 10 chemins) ; une flèche par
//   paire de parties (épaisseur selon les imports, orange quand elle remonte) ; contour pointillé : boucle d'imports.
//   Clic sur une carte : ses fichiers en tuiles (taille selon leur complexité) ; clic sur une tuile : son détail.
//   3D (canvas, sans bibliothèque) : un immeuble. Étage 0 : les parties qui ne s'appuient sur aucune autre ; chaque
//   étage s'appuie sur ceux du dessous. Sphère = partie (taille selon ses fichiers), trait fléché = imports.
// PO.atlas partage le modèle, le choix et le panneau avec les vues Matrice des dépendances et Carte en tuiles.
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
    // Sens à vérifier : les imports que les règles d'architecture du projet laissent de côté (lus par le pack),
    // regroupés par paire de parties « de|vers », avec la règle en cause.
    const aVerifier = new Map();
    for (const s of d.sens || []) {
      const de = partieDe.get(s.de);
      const vers = partieDe.get(s.vers);
      if (!de || !vers || de === vers) continue;
      const k = de + "|" + vers;
      if (!aVerifier.has(k)) aVerifier.set(k, new Set());
      aVerifier.get(k).add(s.regle);
    }
    return { d, a, parties, parId, partieDe, fichiers, histogramme, roles, aVerifier };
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
  function legendePlan(m) {
    const doux = style("--texte-doux");
    const accent = style("--accent");
    const c0 = couleur(ROLES[1]);
    const fleche = (coul) => [PO.svg("line", { x1: 3, y1: 8, x2: 20, y2: 8, stroke: coul, "stroke-width": 2 }), PO.svg("path", { d: "M19 4 L26 8 L19 12 z", fill: coul })];
    const formes = [
      [icone([PO.svg("rect", { x: 1, y: 2, width: 26, height: 12, rx: 2, fill: c0, "fill-opacity": 0.15 })]), "Bande", "un rôle dans l'architecture, de l'adresse (en haut) jusqu'au stockage (en bas)"],
      [icone([PO.svg("rect", { x: 2, y: 2, width: 24, height: 12, rx: 4, fill: c0, "fill-opacity": 0.2, stroke: c0, "stroke-width": 1.5 })]), "Carte", "une partie du code (un dossier) ; plus elle est large, plus elle a de fichiers"],
      [icone(fleche(doux)), "Flèche", "une partie en utilise une autre ; plus elle est épaisse, plus il y a d'imports"],
      [icone(fleche(accent)), "Flèche orange", "un import dans un sens que les règles d'architecture du projet laissent de côté : à vérifier"],
      [icone([PO.svg("rect", { x: 2, y: 2, width: 24, height: 12, rx: 4, fill: "none", stroke: accent, "stroke-width": 1.5, "stroke-dasharray": "3 2" })]), "Contour pointillé orange", "une boucle d'imports : des fichiers qui dépendent l'un de l'autre"],
      [icone([PO.svg("circle", { cx: 14, cy: 8, r: 4, fill: accent })]), "Point orange", "des fonctions à plus de " + SEUIL + " chemins : à tester davantage, ou à découper"],
      [icone([PO.svg("rect", { x: 2, y: 3, width: 10, height: 10, rx: 2, fill: c0, "fill-opacity": 0.6 }), PO.svg("rect", { x: 14, y: 6, width: 7, height: 7, rx: 2, fill: c0, "fill-opacity": 0.4 }), PO.svg("rect", { x: 23, y: 8, width: 5, height: 5, rx: 1, fill: c0, "fill-opacity": 0.3 })]), "Tuiles", "cliquez une carte : ses fichiers apparaissent, plus grands quand ils sont plus compliqués"],
    ];
    return PO.el("div", { class: "atlas-legende", role: "group", "aria-label": "Légende du plan en couches" },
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
      PO.el("li", { texte: "Une partie où arrivent beaucoup de flèches est utilisée partout : la modifier touche beaucoup d'endroits." }),
      PO.el("li", { texte: "Une flèche orange : un import dans un sens que les règles d'architecture du projet laissent de côté (le métier qui utilise la base, par exemple). À vérifier." }),
      PO.el("li", { texte: "Les points orange : des fonctions compliquées, à tester davantage ou à découper." }),
      PO.el("li", { texte: "Une boucle d'imports (contour pointillé, panneau de droite) : des fichiers qui dépendent l'un de l'autre." })));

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

  // ------------------------------------------------------------------ plan en couches (SVG, dans le cadre des schémas)
  // Une bande par rôle, de l'adresse (en haut) jusqu'au stockage ; une carte par partie ; une flèche par paire de parties,
  // orange quand l'un de ses imports va dans un sens que les règles d'architecture du projet laissent de côté.
  // Le code fourni par Pulse forme une bande à part, repliée en une carte tant qu'on ne la déplie pas.
  let fourniOuvert = false;
  let numeroPlan = 0;
  const valeurFichier = (f) => f.fonctions.reduce((n, x) => n + x.valeur, 0);
  const compliquees = (f) => f.fonctions.filter((x) => x.valeur > SEUIL).length;
  const couper = (t, n) => (t.length > n ? t.slice(0, Math.max(1, n - 1)) + "…" : t);
  function partieChoisie(m) {
    if (!choix) return null;
    if (choix.type === "partie") return m.parId.has(choix.id) ? choix.id : null;
    return m.fichiers[choix.id] ? m.fichiers[choix.id].partie : null;
  }
  function planModele(m) {
    const ouverte = partieChoisie(m);
    const voirFourni = fourniOuvert || !!(ouverte && m.parId.get(ouverte).fourni);
    const bandes = [];
    for (const r of ROLES) {
      const ps = m.parties.filter((p) => !p.fourni && p.role === r);
      if (ps.length) bandes.push({ role: r, parties: ps });
    }
    const fournies = m.parties.filter((p) => p.fourni);
    if (fournies.length) bandes.push({ role: FOURNI, fourni: true, parties: voirFourni ? fournies : [{ id: "@fourni", resume: true, role: FOURNI, fichiers: fournies.flatMap((p) => p.fichiers), nombre: fournies.length }] });
    const carteDe = (id) => (m.parId.has(id) && m.parId.get(id).fourni && !voirFourni ? "@fourni" : id);
    return { ouverte, voirFourni, bandes, carteDe };
  }
  const lignesAide = (texte, n) => texte.split(" ").reduce((l, mot) => ((l.length && (l[l.length - 1] + " " + mot).length <= n ? (l[l.length - 1] += " " + mot) : l.push(mot)), l), []);

  function dessinPlan(m) {
    const W = 1400;
    const G = 210;
    const MARGE = 28;
    const ECART = 22;
    const H = 72;
    const pm = planModele(m);
    const texte = style("--texte");
    const doux = style("--texte-doux");
    const accent = style("--accent");
    const fond = style("--fond-doux");
    const cartes = new Map();
    const bandes = [];
    let y = 12;
    pm.bandes.forEach((b, rang) => {
      const y0 = y;
      let x = G + MARGE;
      let ligneH = 0;
      y += 22;
      for (const p of b.parties) {
        const ouverte = p.id === pm.ouverte;
        let w;
        let h = H;
        let tuiles = null;
        if (ouverte) {
          w = Math.min(W - G - 2 * MARGE, 680);
          const liste = p.fichiers.map((c) => m.a.fichiers.indexOf(c)).filter((i) => i >= 0).map((i) => ({ i, f: m.fichiers[i], v: valeurFichier(m.fichiers[i]) })).sort((a, b) => b.v - a.v);
          tuiles = [];
          let tx = 14;
          let ty = 60;
          let rangH = 0;
          for (const t of liste) {
            const s = Math.round(Math.min(84, 30 + 7 * Math.sqrt(t.v)));
            if (tx + s > w - 14 && tx > 14) {
              tx = 14;
              ty += rangH + 6;
              rangH = 0;
            }
            tuiles.push(Object.assign(t, { x: tx, y: ty, s }));
            tx += s + 6;
            rangH = Math.max(rangH, s);
          }
          h = ty + rangH + 14;
        } else w = Math.min(360, Math.max(170, 90 + 12 * p.fichiers.length));
        if (x + w > W - MARGE && x > G + MARGE) {
          x = G + MARGE;
          y += ligneH + ECART;
          ligneH = 0;
        }
        cartes.set(p.id, { p, x, y, w, h, rang, ouverte, tuiles });
        x += w + ECART;
        ligneH = Math.max(ligneH, h);
      }
      y += ligneH + 26;
      bandes.push({ b, y0, y1: y, rang });
    });
    const T = y + 6;
    // Largeur réelle : jusqu'à la carte la plus à droite, pour que le plan remplisse son cadre.
    const L = Math.max(900, Math.ceil(Math.max(...[...cartes.values()].map((c) => c.x + c.w)) + MARGE));
    const no = ++numeroPlan;
    const svg = PO.svg("svg", { class: "atlas-plan", viewBox: "0 0 " + L + " " + T, width: L, height: T, role: "group", "aria-label": "Plan du code en couches : " + m.parties.length + " parties, " + m.a.fichiers.length + " fichiers" });
    const defs = PO.svg("defs", {});
    for (const [id, c] of [["n", doux], ["c", accent]]) {
      const mk = PO.svg("marker", { id: "plan-" + no + "-" + id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: "userSpaceOnUse", orient: "auto-start-reverse" });
      mk.appendChild(PO.svg("path", { d: "M0,0 L10,5 L0,10 z", fill: c }));
      defs.appendChild(mk);
    }
    svg.appendChild(defs);
    // Bandes : fond léger de la couleur du rôle, nom et rôle à gauche.
    const gBandes = PO.svg("g", { class: "plan-bandes" });
    for (const { b, y0, y1, rang } of bandes) {
      const c = couleur(b.role);
      gBandes.appendChild(PO.svg("rect", { x: 0, y: y0, width: L, height: y1 - y0 - 8, rx: 14, fill: c, "fill-opacity": rang % 2 ? 0.05 : 0.08 }));
      const lab = PO.svg("text", { x: 22, y: y0 + 34, fill: texte, "font-size": 17, "font-weight": 600, texte: b.role.libelle });
      gBandes.appendChild(PO.svg("rect", { x: 22, y: y0 + 44, width: 30, height: 4, rx: 2, fill: c }));
      gBandes.appendChild(lab);
      lignesAide(b.role.aide, 24).forEach((l, k) => gBandes.appendChild(PO.svg("text", { x: 22, y: y0 + 68 + k * 18, fill: doux, "font-size": 13, texte: l })));
      if (b.fourni && pm.voirFourni && !(pm.ouverte && m.parId.get(pm.ouverte).fourni)) {
        const bas = PO.svg("g", { class: "plan-bascule", tabindex: "0", role: "button", "aria-label": "Replier le code fourni par Pulse" });
        bas.appendChild(PO.svg("text", { x: 22, y: y0 + 72 + lignesAide(b.role.aide, 24).length * 18, fill: style("--lien"), "font-size": 14, "font-weight": 500, texte: "▾ Replier" }));
        gBandes.appendChild(bas);
      }
    }
    svg.appendChild(gBandes);
    // Flèches : une par paire de parties, épaisseur selon les imports, orange quand elle remonte.
    const paires = new Map();
    for (const l of m.d.liens || []) {
      const de = pm.carteDe(l.de);
      const vers = pm.carteDe(l.vers);
      if (de === vers || !cartes.has(de) || !cartes.has(vers)) continue;
      const k = de + "|" + vers;
      const avant = paires.get(k);
      paires.set(k, { de, vers, nombre: (avant ? avant.nombre : 0) + l.nombre, contre: !!(avant && avant.contre) || m.aVerifier.has(l.de + "|" + l.vers) });
    }
    const liste = [...paires.values()].map((l) => Object.assign(l, { a: cartes.get(l.de), b: cartes.get(l.vers) }));
    const ports = new Map();
    const port = (c, cote, l, bout, autreX) => {
      const k = c.p.id + "|" + cote;
      if (!ports.has(k)) ports.set(k, { c, cote, liste: [] });
      ports.get(k).liste.push({ l, bout, autreX });
    };
    const cx = (c) => c.x + c.w / 2;
    for (const l of liste) {
      if (l.b.y >= l.a.y + l.a.h) port(l.a, "bas", l, "a", cx(l.b)), port(l.b, "haut", l, "b", cx(l.a));
      else if (l.b.y + l.b.h <= l.a.y) port(l.a, "haut", l, "a", cx(l.b)), port(l.b, "bas", l, "b", cx(l.a));
      else port(l.a, "haut", l, "a", cx(l.b)), port(l.b, "haut", l, "b", cx(l.a));
    }
    for (const { c, cote, liste: ls } of ports.values()) {
      ls.sort((u, v) => u.autreX - v.autreX);
      ls.forEach((e, i) => (e.l[e.bout === "a" ? "pa" : "pb"] = [c.x + 14 + ((c.w - 28) * (i + 1)) / (ls.length + 1), cote === "bas" ? c.y + c.h : c.y, cote === "bas" ? 1 : -1]));
    }
    const max = Math.max(1, ...liste.map((l) => l.nombre));
    const gFleches = PO.svg("g", { class: "plan-fleches", fill: "none" });
    for (const l of liste) {
      const [x0, y0, d0] = l.pa;
      const [x1, y1b, d1] = l.pb;
      const y1 = y1b + d1 * 2;
      const k = Math.max(36, Math.abs(y1 - y0) / 2);
      const d = "M" + x0.toFixed(1) + "," + y0 + " C" + x0.toFixed(1) + "," + (y0 + d0 * k).toFixed(1) + " " + x1.toFixed(1) + "," + (y1 + d1 * k).toFixed(1) + " " + x1.toFixed(1) + "," + y1;
      const g = PO.svg("g", { class: "plan-fleche" + (l.contre ? " contre" : ""), "data-de": l.de, "data-vers": l.vers, "data-nombre": l.nombre });
      g.appendChild(PO.svg("path", { d, stroke: l.contre ? accent : doux, "stroke-opacity": l.contre ? 0.9 : 0.5, "stroke-width": (1.2 + (3.5 * l.nombre) / max).toFixed(2), "marker-end": "url(#plan-" + no + "-" + (l.contre ? "c" : "n") + ")" }));
      g.appendChild(PO.svg("path", { class: "plan-prise", d, stroke: "transparent", "stroke-width": 12 }));
      gFleches.appendChild(g);
    }
    svg.appendChild(gFleches);
    // Boucles d'imports : contour pointillé orange autour des cartes concernées.
    const enBoucle = new Map();
    (m.d.boucles || []).forEach((b, i) => {
      for (const f of b.fichiers) {
        const id = pm.carteDe(m.partieDe.get(f));
        if (cartes.has(id)) enBoucle.set(id, [...(enBoucle.get(id) || []), i]);
      }
    });
    // Cartes.
    const gCartes = PO.svg("g", { class: "plan-cartes" });
    for (const c of cartes.values()) {
      const p = c.p;
      const col = couleur(p.role);
      const fichiers = p.fichiers.map((f) => m.fichiers[m.a.fichiers.indexOf(f)]).filter(Boolean);
      const chaudes = fichiers.reduce((n, f) => n + compliquees(f), 0);
      const titre = p.resume ? "Code fourni par Pulse" : nom(p.id);
      const g = PO.svg("g", { class: "plan-carte" + (p.resume ? " plan-resume" : "") + (c.ouverte ? " ouverte" : ""), "data-partie": p.id, tabindex: "0", role: "button",
        "aria-label": p.resume ? "Déplier le code fourni par Pulse : " + pluriel(p.nombre, "partie", "parties") : textePartie(p).replace("\n", " : ") });
      g.appendChild(PO.svg("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 12, fill: fond }));
      g.appendChild(PO.svg("rect", { x: c.x, y: c.y, width: c.w, height: c.h, rx: 12, fill: col, "fill-opacity": 0.16, stroke: col, "stroke-width": c.ouverte ? 2.5 : 1.5, "stroke-dasharray": p.resume ? "6 4" : null }));
      g.appendChild(PO.svg("text", { x: c.x + 14, y: c.y + 27, fill: texte, "font-size": 15, "font-weight": 600, texte: couper(titre, Math.floor((c.w - (chaudes ? 70 : 28)) / 8.3)) }));
      const sous = p.resume ? pluriel(p.nombre, "partie", "parties") + " · " + pluriel(p.fichiers.length, "fichier", "fichiers") + " · cliquez pour déplier"
        : pluriel(p.fichiers.length, "fichier", "fichiers") + (c.ouverte ? " · cliquez une tuile pour le détail d'un fichier" : "");
      g.appendChild(PO.svg("text", { x: c.x + 14, y: c.y + 49, fill: doux, "font-size": 13, texte: sous }));
      if (chaudes && !p.resume) {
        g.appendChild(PO.svg("circle", { cx: c.x + c.w - 18, cy: c.y + 22, r: 5, fill: accent }));
        g.appendChild(PO.svg("text", { x: c.x + c.w - 29, y: c.y + 27, fill: accent, "font-size": 13, "font-weight": 600, "text-anchor": "end", texte: String(chaudes) }));
      }
      for (const t of c.tuiles || []) {
        const chaud = compliquees(t.f) > 0;
        const tg = PO.svg("g", { class: "plan-tuile", "data-fichier": t.i, "data-partie": p.id });
        tg.appendChild(PO.svg("rect", { x: c.x + t.x, y: c.y + t.y, width: t.s, height: t.s, rx: 6, fill: col, "fill-opacity": (0.25 + 0.5 * Math.min(1, t.v / 30)).toFixed(2), stroke: chaud ? accent : col, "stroke-width": chaud ? 2 : 1 }));
        if (t.s >= 44) tg.appendChild(PO.svg("text", { x: c.x + t.x + 5, y: c.y + t.y + 15, fill: texte, "font-size": 10, texte: couper(nomFichier(t.f.chemin).replace(/\.[^.]+$/, ""), Math.floor(t.s / 6.2)) }));
        if (chaud) tg.appendChild(PO.svg("circle", { cx: c.x + t.x + t.s - 8, cy: c.y + t.y + t.s - 8, r: 3.5, fill: accent }));
        g.appendChild(tg);
      }
      if (enBoucle.has(p.id)) g.appendChild(PO.svg("rect", { class: "plan-boucle", x: c.x - 5, y: c.y - 5, width: c.w + 10, height: c.h + 10, rx: 15, fill: "none", stroke: accent, "stroke-width": 1.8, "stroke-dasharray": "6 4", "data-boucles": enBoucle.get(p.id).join(" ") }));
      gCartes.appendChild(g);
    }
    svg.appendChild(gCartes);
    svg.plan = { m, pm, liste };
    return svg;
  }

  /** Le plan à l'état du choix (ou du survol) : parties et flèches liées allumées, fichier et fichiers liés marqués. */
  function etatPlan(svg, c, boucle) {
    if (!svg || !svg.plan) return;
    const { m, pm, liste } = svg.plan;
    const allumees = new Set();
    const fleches = new Set();
    let fichier = null;
    let lies = new Set();
    if (boucle) {
      for (const f of boucle.fichiers) allumees.add(pm.carteDe(m.partieDe.get(f)));
      for (const l of liste) if (allumees.has(l.de) && allumees.has(l.vers)) fleches.add(l);
    } else if (c && c.type === "partie" && m.parId.has(c.id)) {
      const id = pm.carteDe(c.id);
      allumees.add(id);
      for (const l of liste) if (l.de === id || l.vers === id) fleches.add(l), allumees.add(l.de), allumees.add(l.vers);
    } else if (c && c.type === "fichier" && m.fichiers[c.id]) {
      fichier = Number(c.id);
      const f = m.fichiers[fichier];
      lies = new Set([...f.importe, ...f.importePar]);
      const id = pm.carteDe(f.partie);
      allumees.add(id);
      const autres = new Set([...lies].map((j) => pm.carteDe(m.fichiers[j].partie)));
      for (const a of autres) allumees.add(a);
      for (const l of liste) if ((l.de === id && autres.has(l.vers)) || (l.vers === id && autres.has(l.de))) fleches.add(l);
    }
    svg.classList.toggle("atlas-actif", allumees.size > 0);
    for (const g of svg.querySelectorAll(".plan-carte")) g.classList.toggle("allume", allumees.has(g.dataset.partie));
    for (const g of svg.querySelectorAll(".plan-fleche")) g.classList.toggle("allume", [...fleches].some((l) => l.de === g.dataset.de && l.vers === g.dataset.vers));
    for (const g of svg.querySelectorAll(".plan-tuile")) {
      g.classList.toggle("choisi", Number(g.dataset.fichier) === fichier);
      g.classList.toggle("lie", lies.has(Number(g.dataset.fichier)));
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
          PO.el("button", { type: "button", class: "bouton-discret", texte: "Tout réafficher", onclick: () => choisir(c) }));
      } else if (c && c.type === "fichier" && m.fichiers[c.id]) {
        const f = m.fichiers[c.id];
        const racine = ((PO.donnees.meta || {}).racine || "").replace(/\/$/, "");
        remplir(PO.el("p", { class: "titre-choix", texte: "Fichier choisi" }), PO.el("p", { class: "atlas-nom", texte: nomFichier(f.chemin) }),
          PO.el("p", { class: "aide" }, PO.el("code", { texte: f.chemin }), racine ? [" · ", PO.el("a", { class: "lien-editeur", href: "vscode://file/" + encodeURI(racine + "/" + f.chemin), texte: "Ouvrir dans VS Code" })] : null),
          PO.el("p", { class: "aide", texte: "Partie : " + nom(f.partie) }),
          f.fonctions.length ? [PO.el("p", { class: "fiche-rapide-sous", texte: "Fonctions mesurées" }), PO.el("ul", { class: "atlas-liste" }, f.fonctions.map((x) => PO.el("li", { class: x.valeur > SEUIL ? "haut" : null, texte: (x.nom || "sans nom") + (x.ligne ? ", ligne " + x.ligne : "") + " : " + pluriel(x.valeur, "chemin", "chemins") })))] : null,
          PO.el("p", { class: "fiche-rapide-sous", texte: "Utilise (" + f.importe.length + ")" }), f.importe.length ? PO.el("ul", { class: "atlas-liste" }, f.importe.map(lienFichier)) : PO.el("p", { class: "aide", texte: "aucun autre fichier lu" }),
          PO.el("p", { class: "fiche-rapide-sous", texte: "Utilisé par (" + f.importePar.length + ")" }), f.importePar.length ? PO.el("ul", { class: "atlas-liste" }, f.importePar.map(lienFichier)) : PO.el("p", { class: "aide", texte: "aucun autre fichier lu" }),
          PO.el("button", { type: "button", class: "bouton-discret", texte: "Tout réafficher", onclick: () => choisir(c) }));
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

  // ------------------------------------------------------------------ partagé avec la matrice et la carte en tuiles
  PO.atlas = {
    SEUIL, ROLES, FOURNI, deps, modele, couleur, puce, nom, nomFichier, pluriel, bulle, panneau, legendeRoles, icone,
    textePartie, texteFichier, texteFonction, valeurFichier, compliquees, couper, choisir,
    choix: () => choix,
    ecouter: (f) => ecouteurs.add(f),
    disponible: () => (deps() && deps().atlas && deps().atlas.fichiers.length ? true : "Aucun fichier de code lu dans ce projet : la carte du code apparaîtra avec le code de l'application."),
    preparer(m) {
      ecouteurs.clear();
      if (choix && ((choix.type === "partie" && !m.parId.has(choix.id)) || (choix.type === "fichier" && !m.fichiers[choix.id]))) choix = null;
    },
  };

  // ------------------------------------------------------------------ la vue
  PO.enregistrer({
    id: "atlas",
    titre: "Atlas du code",
    question: "Comment le code est-il construit, d'un coup d'œil ?",
    menu: 13,
    disponible: () => PO.atlas.disponible(),
    rendre(main, _po, cible) {
      const m = modele();
      const en3d = cible === "3d";
      PO.atlas.preparer(m);
      PO.ajouter(main,
        PO.el("h1", { texte: "Atlas du code" }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("div", { class: "bascule-atlas", role: "group", "aria-label": "Forme de l'atlas" },
          PO.el("a", { class: "bouton", href: PO.adresse("atlas"), "aria-current": en3d ? null : "true", texte: "Plan en couches" }),
          PO.el("a", { class: "bouton", href: PO.adresse("atlas", "3d"), "aria-current": en3d ? "true" : null, texte: "Étages en 3D" })),
        en3d ? legende3d(m) : legendePlan(m),
        aRegarder());
      const zone = PO.el("div", { class: "atlas-mise" });
      main.appendChild(zone);
      if (en3d) zone.append(atlas3d(m).cadre, panneau(m, null));
      else {
        let svg = null;
        let boucle = null;
        let survol = null;
        let info = null;
        const maj = () => etatPlan(svg, survol || choix, boucle);
        const redessiner = () => PO.redessinerSchema(cadre);
        const sous = (cible) => cible && cible.closest && cible.closest(".plan-tuile, .plan-carte, .plan-fleche, .plan-bascule");
        const activer = (n) => {
          if (n.classList.contains("plan-bascule")) return ((fourniOuvert = false), redessiner());
          if (n.classList.contains("plan-tuile")) return choisir({ type: "fichier", id: Number(n.dataset.fichier) });
          if (n.classList.contains("plan-resume")) return ((fourniOuvert = true), redessiner());
          if (n.classList.contains("plan-carte")) choisir({ type: "partie", id: n.dataset.partie });
        };
        const cadre = PO.schema(() => (svg = dessinPlan(m)), "Plan du code en couches", () => {
          // Le dessin maison arrive avant le retour de PO.schema : le cadre se retrouve par le dessin.
          if (!info) info = bulle(svg.closest(".schema-mermaid"));
          svg.addEventListener("mouseover", (ev) => {
            const n = sous(ev.target);
            const avant = survol;
            if (n && n.classList.contains("plan-tuile")) survol = { type: "fichier", id: Number(n.dataset.fichier) };
            else if (n && n.classList.contains("plan-carte") && !n.classList.contains("plan-resume")) survol = { type: "partie", id: n.dataset.partie };
            else survol = null;
            if (JSON.stringify(avant) !== JSON.stringify(survol)) maj();
          });
          svg.addEventListener("mousemove", (ev) => {
            const n = sous(ev.target);
            if (!n || n.classList.contains("plan-bascule")) return info.cacher();
            if (n.classList.contains("plan-tuile")) {
              const f = m.fichiers[n.dataset.fichier];
              const fortes = f.fonctions.slice(0, 3).map((x) => (x.nom || "sans nom") + " : " + pluriel(x.valeur, "chemin", "chemins"));
              info.montrer([texteFichier(f), ...fortes].join("\n"), ev);
            } else if (n.classList.contains("plan-resume")) info.montrer("Code fourni par Pulse\nle squelette et les recettes · cliquez pour déplier", ev);
            else if (n.classList.contains("plan-carte")) info.montrer(textePartie(m.parId.get(n.dataset.partie)), ev);
            else {
              const nomCarte = (id) => (id === "@fourni" ? "le code fourni par Pulse" : nom(id));
              info.montrer(nomCarte(n.dataset.de) + " utilise " + nomCarte(n.dataset.vers) + "\n" + pluriel(Number(n.dataset.nombre), "import", "imports") + (n.classList.contains("contre") ? "\nun import dans un sens que les règles d'architecture laissent de côté : à vérifier" : ""), ev);
            }
          });
          svg.addEventListener("mouseleave", () => ((survol = null), maj(), info.cacher()));
          svg.addEventListener("click", (ev) => {
            const n = sous(ev.target);
            if (n) activer(n);
          });
          for (const g of svg.querySelectorAll(".plan-carte, .plan-bascule")) g.addEventListener("keydown", (ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), activer(g)));
          maj();
        });
        // Un autre choix de partie déplie une autre carte : le plan se redessine ; sinon, seul l'éclairage change.
        ecouteurs.add(() => (svg && svg.plan && partieChoisie(m) !== svg.plan.pm.ouverte ? redessiner() : maj()));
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
