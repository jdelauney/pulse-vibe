// Pulse – vue Carte en tuiles : toute la surface découpée partie par partie, puis fichier par fichier. La surface
// d'un fichier suit sa complexité (somme des chemins de ses fonctions) ou, au choix, son usage (nombre de fichiers
// qui l'utilisent). Couleur = rôle de sa partie ; bord orange : une fonction à plus de 10 chemins.
// Découpage « squarifié » (des tuiles aussi carrées que possible). Dessin SVG dans le cadre des schémas
// (déplacer, zoomer, plein écran, export). Modèle, choix et panneau partagés avec l'atlas (PO.atlas).
(function (PO) {
  "use strict";

  /** Découpe le rectangle (x, y, w, h) en tuiles d'aires proportionnelles aux valeurs v (triées, décroissantes). */
  function decouper(elements, x, y, w, h) {
    const total = elements.reduce((n, e) => n + e.v, 0);
    if (!total || w <= 0 || h <= 0) return [];
    const restants = elements.map((e) => ({ e, a: (e.v * w * h) / total }));
    const sortie = [];
    while (restants.length) {
      const cote = Math.min(w, h);
      const pire = (l) => {
        const s = l.reduce((n, r) => n + r.a, 0);
        const grand = Math.max(...l.map((r) => r.a));
        const petit = Math.min(...l.map((r) => r.a));
        return Math.max((cote * cote * grand) / (s * s), (s * s) / (cote * cote * petit));
      };
      const ligne = [restants.shift()];
      while (restants.length && pire([...ligne, restants[0]]) <= pire(ligne)) ligne.push(restants.shift());
      const s = ligne.reduce((n, r) => n + r.a, 0);
      if (w >= h) {
        const lw = s / h;
        let yy = y;
        for (const r of ligne) {
          sortie.push({ e: r.e, x, y: yy, w: lw, h: r.a / lw });
          yy += r.a / lw;
        }
        x += lw;
        w -= lw;
      } else {
        const lh = s / w;
        let xx = x;
        for (const r of ligne) {
          sortie.push({ e: r.e, x: xx, y, w: r.a / lh, h: lh });
          xx += r.a / lh;
        }
        y += lh;
        h -= lh;
      }
    }
    return sortie;
  }

  const MESURES = {
    complexite: { libelle: "Taille selon la complexité", aide: "la somme des chemins possibles de ses fonctions", valeur: (A, f) => Math.max(1, A.valeurFichier(f)) },
    usage: { libelle: "Taille selon l'usage", aide: "le nombre de fichiers qui l'utilisent", valeur: (_A, f) => 1 + f.importePar.length },
  };

  function dessin(A, m, mesure) {
    const W = 1400;
    const H = 1150;
    const texte = getComputedStyle(document.documentElement).getPropertyValue("--texte").trim();
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    const svg = PO.svg("svg", { class: "carte-tuiles", viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "group", "aria-label": "Carte en tuiles : " + m.a.fichiers.length + " fichiers, " + MESURES[mesure].libelle.toLowerCase() });
    const parties = m.parties.map((p) => {
      const fichiers = p.fichiers.map((c) => m.a.fichiers.indexOf(c)).filter((i) => i >= 0).map((i) => ({ i, f: m.fichiers[i], v: MESURES[mesure].valeur(A, m.fichiers[i]) })).sort((a, b) => b.v - a.v);
      return { p, fichiers, v: fichiers.reduce((n, f) => n + f.v, 0) };
    }).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    for (const bloc of decouper(parties, 0, 0, W, H)) {
      const { p, fichiers } = bloc.e;
      const col = A.couleur(p.role);
      const g = PO.svg("g", { class: "tuiles-partie", "data-partie": p.id });
      g.appendChild(PO.svg("rect", { x: bloc.x + 2, y: bloc.y + 2, width: Math.max(0, bloc.w - 4), height: Math.max(0, bloc.h - 4), rx: 8, fill: col, "fill-opacity": 0.06, stroke: col, "stroke-width": 2 }));
      const entete = bloc.h > 60 && bloc.w > 70 ? 26 : 4;
      if (entete > 4) g.appendChild(PO.svg("text", { class: "tuiles-titre", x: bloc.x + 10, y: bloc.y + 19, fill: texte, "font-size": 14, "font-weight": 600, texte: A.couper(A.nom(p.id) + " · " + fichiers.length, Math.floor((bloc.w - 16) / 7.6)) }));
      const max = Math.max(1, ...fichiers.map((f) => f.v));
      for (const t of decouper(fichiers, bloc.x + 5, bloc.y + entete, bloc.w - 10, bloc.h - entete - 5)) {
        const { i, f, v } = t.e;
        const chaud = A.compliquees(f) > 0;
        const tg = PO.svg("g", { class: "tuile", "data-fichier": i, "data-partie": p.id, tabindex: "0", role: "button", "aria-label": A.texteFichier(f).replace("\n", " : ") });
        tg.appendChild(PO.svg("rect", { x: t.x + 1.5, y: t.y + 1.5, width: Math.max(0, t.w - 3), height: Math.max(0, t.h - 3), rx: 4, fill: col, "fill-opacity": (0.22 + (0.55 * v) / max).toFixed(2), stroke: chaud ? accent : col, "stroke-width": chaud ? 2.5 : 0.8 }));
        if (t.w > 64 && t.h > 24) tg.appendChild(PO.svg("text", { x: t.x + 7, y: t.y + 17, fill: texte, "font-size": 12, texte: A.couper(A.nomFichier(f.chemin), Math.floor((t.w - 12) / 6.6)) }));
        if (t.w > 64 && t.h > 42) tg.appendChild(PO.svg("text", { x: t.x + 7, y: t.y + 33, fill: texte, "fill-opacity": 0.75, "font-size": 11, texte: mesure === "usage" ? "utilisé par " + f.importePar.length : A.pluriel(v, "chemin", "chemins") }));
        if (chaud && t.w > 14 && t.h > 14) tg.appendChild(PO.svg("circle", { cx: t.x + t.w - 9, cy: t.y + 9, r: 3.5, fill: accent }));
        g.appendChild(tg);
      }
      svg.appendChild(g);
    }
    return svg;
  }

  PO.enregistrer({
    id: "tuiles",
    titre: "Carte en tuiles",
    question: "Où se trouve le code le plus compliqué, ou le plus utilisé ?",
    menu: 15,
    disponible: () => PO.atlas.disponible(),
    rendre(main, _po, cible) {
      const A = PO.atlas;
      const m = A.modele();
      A.preparer(m);
      const mesure = cible === "usage" ? "usage" : "complexite";
      let svg = null;
      let info = null;
      let survol = null;
      const maj = () => {
        if (!svg) return;
        const c = survol || A.choix();
        const fichier = c && c.type === "fichier" ? Number(c.id) : null;
        const partie = c && c.type === "partie" ? c.id : null;
        const lies = fichier !== null ? new Set([...m.fichiers[fichier].importe, ...m.fichiers[fichier].importePar]) : new Set();
        svg.classList.toggle("atlas-actif", fichier !== null || !!partie);
        for (const t of svg.querySelectorAll(".tuile")) {
          const i = Number(t.dataset.fichier);
          t.classList.toggle("choisi", i === fichier);
          t.classList.toggle("lie", lies.has(i));
          t.classList.toggle("allume", i === fichier || lies.has(i) || t.dataset.partie === partie);
        }
      };
      const cadre = PO.schema(() => (svg = dessin(A, m, mesure)), "Carte en tuiles", () => {
        if (!info) info = A.bulle(svg.closest(".schema-mermaid"));
        const sous = (n) => n && n.closest && n.closest(".tuile");
        svg.addEventListener("mousemove", (ev) => {
          const t = sous(ev.target);
          const avant = survol;
          survol = t ? { type: "fichier", id: Number(t.dataset.fichier) } : null;
          if ((avant && avant.id) !== (survol && survol.id)) maj();
          if (!t) return info.cacher();
          const f = m.fichiers[t.dataset.fichier];
          info.montrer([A.texteFichier(f), ...f.fonctions.slice(0, 3).map((x) => (x.nom || "sans nom") + " : " + A.pluriel(x.valeur, "chemin", "chemins"))].join("\n"), ev);
        });
        svg.addEventListener("mouseleave", () => ((survol = null), maj(), info.cacher()));
        svg.addEventListener("click", (ev) => {
          const t = sous(ev.target);
          if (t) A.choisir({ type: "fichier", id: Number(t.dataset.fichier) });
        });
        svg.addEventListener("keydown", (ev) => {
          const t = sous(ev.target);
          if (t && (ev.key === "Enter" || ev.key === " ")) (ev.preventDefault(), A.choisir({ type: "fichier", id: Number(t.dataset.fichier) }));
        });
        maj();
      });
      A.ecouter(maj);
      const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
      const c0 = A.couleur(A.ROLES[1]);
      const formes = [
        [A.icone([PO.svg("rect", { x: 2, y: 2, width: 24, height: 12, rx: 3, fill: c0, "fill-opacity": 0.08, stroke: c0, "stroke-width": 1.5 })]), "Rectangle bordé", "une partie du code (un dossier), de la couleur de son rôle"],
        [A.icone([PO.svg("rect", { x: 2, y: 2, width: 14, height: 12, rx: 2, fill: c0, "fill-opacity": 0.7 }), PO.svg("rect", { x: 18, y: 2, width: 8, height: 12, rx: 2, fill: c0, "fill-opacity": 0.35 })]), "Tuile", "un fichier ; sa surface suit " + MESURES[mesure].aide + " ; plus elle est foncée, plus la valeur est haute"],
        [A.icone([PO.svg("rect", { x: 2, y: 2, width: 24, height: 12, rx: 2, fill: c0, "fill-opacity": 0.4, stroke: accent, "stroke-width": 2 })]), "Bord orange", "le fichier contient une fonction à plus de " + A.SEUIL + " chemins : à tester davantage, ou à découper"],
      ];
      const plus = m.fichiers.map((f, i) => ({ f, i, v: MESURES[mesure].valeur(A, f) })).sort((a, b) => b.v - a.v).slice(0, 10);
      PO.ajouter(main,
        PO.el("h1", { texte: this.titre }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("div", { class: "bascule-atlas", role: "group", "aria-label": "Taille des tuiles" },
          Object.entries(MESURES).map(([id, x]) => PO.el("a", { class: "bouton", href: PO.adresse("tuiles", id === "complexite" ? null : id), "aria-current": id === mesure ? "true" : null, texte: x.libelle }))),
        PO.el("div", { class: "atlas-legende", role: "group", "aria-label": "Légende de la carte en tuiles" },
          PO.el("ul", { class: "atlas-legende-formes" }, formes.map(([i, t, a]) => PO.el("li", {}, i, PO.el("strong", { texte: t }), PO.el("span", { class: "doux", texte: " · " + a })))),
          A.legendeRoles(m)),
        PO.el("div", { class: "atlas-mise" }, cadre, A.panneau(m, null)),
        PO.lecture("Les 10 plus grandes tuiles", PO.el("ol", {}, plus.map((x) => PO.el("li", { texte: x.f.chemin + " (" + A.nom(x.f.partie) + ") : " + (mesure === "usage" ? "utilisé par " + A.pluriel(x.f.importePar.length, "fichier", "fichiers") : A.pluriel(x.v, "chemin", "chemins")) + "." })))));
    },
  });
})(window.PulseOverview);
