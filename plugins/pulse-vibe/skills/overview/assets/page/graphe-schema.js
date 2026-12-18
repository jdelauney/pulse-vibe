// Pulse – interactions sur les organigrammes Mermaid (lot I) : le graphe d'un schéma lu dans son texte Mermaid,
// la fiche rapide d'un nœud (clic ou Entrée), ce qui y mène et ce qui en découle (amont et aval), le chemin entre
// deux nœuds, et le pas à pas à côté du schéma. Allumer = classe « allume » sur les nœuds et traits retenus,
// « graphe-actif » sur le dessin (le reste s'atténue, CSS). Rien n'est recalculé par le dessin : seuls les liens
// écrits dans le texte du schéma comptent.
(function (PO) {
  "use strict";

  const LIEN = /^\s*([A-Za-z]\w*)\s+(?:-->|-\.->|==>)(?:\|[^|]*\|)?\s+([A-Za-z]\w*)\s*$/;

  /** Le graphe d'un cadre de schéma : noeuds (id Mermaid → groupe du dessin) et liens ({ de, vers, dessins }). */
  PO.grapheDe = function (cadre) {
    if (cadre.graphe) return cadre.graphe;
    const svg = cadre.vue && cadre.vue.querySelector("svg");
    const noeuds = new Map();
    const liens = [];
    if (svg && typeof cadre.schema.source === "string") {
      for (const g of svg.querySelectorAll("g.node[id]")) {
        const m = /flowchart-([A-Za-z]\w*)-\d+$/.exec(g.id);
        if (m) noeuds.set(m[1], g);
      }
      const traits = [...svg.querySelectorAll("path[id]")];
      const compte = new Map();
      for (const ligne of cadre.schema.source.split("\n")) {
        const m = LIEN.exec(ligne);
        if (!m) continue;
        const cle = m[1] + "_" + m[2];
        const k = compte.get(cle) || 0;
        compte.set(cle, k + 1);
        const nom = "L_" + cle + "_" + k;
        const trait = traits.find((p) => p.id === nom || p.id.endsWith("-" + nom));
        const etiquette = svg.querySelector('.edgeLabel [data-id="' + nom + '"], .edgeLabel[data-id="' + nom + '"]');
        liens.push({ de: m[1], vers: m[2], dessins: [trait, etiquette && (etiquette.closest(".edgeLabel") || etiquette)].filter(Boolean) });
      }
    }
    cadre.graphe = { noeuds, liens };
    return cadre.graphe;
  };

  /** Ce qui atteint le nœud (sens « amont ») ou ce qu'il atteint (« aval ») : { noeuds, liens (indices) }. */
  PO.atteints = function (graphe, depart, sens) {
    const noeuds = new Set([depart]);
    const liens = new Set();
    const file = [depart];
    while (file.length) {
      const x = file.shift();
      graphe.liens.forEach((l, i) => {
        const [de, vers] = sens === "amont" ? [l.vers, l.de] : [l.de, l.vers];
        if (de !== x) return;
        liens.add(i);
        if (!noeuds.has(vers)) noeuds.add(vers), file.push(vers);
      });
    }
    return { noeuds, liens };
  };

  /** Le plus court chemin de a à b dans le sens des flèches, ou null. */
  PO.cheminEntre = function (graphe, a, b) {
    const venu = new Map([[a, null]]);
    const file = [a];
    while (file.length) {
      const x = file.shift();
      if (x === b) break;
      graphe.liens.forEach((l, i) => {
        if (l.de === x && !venu.has(l.vers)) venu.set(l.vers, i), file.push(l.vers);
      });
    }
    if (!venu.has(b)) return null;
    const noeuds = new Set([b]);
    const liens = new Set();
    for (let x = b; venu.get(x) !== null; ) {
      const i = venu.get(x);
      liens.add(i);
      x = graphe.liens[i].de;
      noeuds.add(x);
    }
    return { noeuds, liens };
  };

  // ------------------------------------------------------------------ allumer, éteindre, bandeau
  function bandeau(cadre) {
    if (!cadre.bandeau) {
      cadre.bandeauTexte = PO.el("span", {});
      cadre.bandeau = PO.el("p", { class: "etat-graphe", role: "status", hidden: true }, cadre.bandeauTexte,
        PO.el("button", { type: "button", class: "bouton-discret", texte: "Tout afficher", onclick: () => PO.eteindre(cadre) }));
      cadre.outils.after(cadre.bandeau);
    }
    return cadre.bandeau;
  }
  /** Allume une sélection ({ noeuds, liens }) et dit pourquoi dans le bandeau. */
  PO.allumer = function (cadre, choix, texte) {
    const graphe = PO.grapheDe(cadre);
    const svg = cadre.vue.querySelector("svg");
    if (!svg) return;
    for (const n of svg.querySelectorAll(".allume")) n.classList.remove("allume");
    svg.classList.add("graphe-actif");
    for (const id of choix.noeuds) graphe.noeuds.get(id) && graphe.noeuds.get(id).classList.add("allume");
    for (const i of choix.liens) for (const d of graphe.liens[i].dessins) d.classList.add("allume");
    const b = bandeau(cadre);
    cadre.bandeauTexte.textContent = texte;
    b.hidden = false;
    PO.annoncer(texte);
  };
  PO.eteindre = function (cadre) {
    const svg = cadre.vue && cadre.vue.querySelector("svg");
    if (svg) {
      svg.classList.remove("graphe-actif");
      for (const n of svg.querySelectorAll(".allume")) n.classList.remove("allume");
    }
    cadre.cheminDepuis = null;
    if (cadre.bandeau) cadre.bandeau.hidden = true;
    for (const p of cadre.querySelectorAll(".pas-courant")) p.classList.remove("pas-courant");
  };
  /** Après un nouveau dessin (thème, taille), le graphe se relit et rien ne reste allumé. */
  PO.oublierGraphe = function (cadre) {
    cadre.graphe = null;
    fermerFiche(cadre, false);
    PO.eteindre(cadre);
  };

  // ------------------------------------------------------------------ fiche rapide
  const libelleDe = (cadre, id) => ((cadre.infos && cadre.infos.get(id)) || {}).etiquette || id;
  function fermerFiche(cadre, rendreFocus) {
    const f = cadre.querySelector(".fiche-rapide");
    if (!f) return;
    const retour = f.retour;
    f.remove();
    if (rendreFocus && retour && document.contains(retour)) retour.focus();
  }

  /** Clic ou Entrée sur un nœud : la fiche rapide, ou l'arrivée d'un chemin en cours de choix. */
  PO.choisirNoeud = function (g, n, ouvrir) {
    const cadre = g.closest(".schema-mermaid");
    if (!cadre) return ouvrir();
    const graphe = PO.grapheDe(cadre);
    if (cadre.cheminDepuis && cadre.cheminDepuis !== n.id) {
      const a = cadre.cheminDepuis;
      const aller = PO.cheminEntre(graphe, a, n.id);
      const retour = aller ? null : PO.cheminEntre(graphe, n.id, a);
      cadre.cheminDepuis = null;
      if (aller || retour) PO.allumer(cadre, aller || retour, "Chemin de « " + libelleDe(cadre, aller ? a : n.id) + " » à « " + libelleDe(cadre, aller ? n.id : a) + " »" + (aller ? "" : " (dans l'autre sens)") + ".");
      else {
        PO.eteindre(cadre);
        const b = bandeau(cadre);
        cadre.bandeauTexte.textContent = "Aucun chemin entre « " + libelleDe(cadre, a) + " » et « " + libelleDe(cadre, n.id) + " ».";
        b.hidden = false;
        PO.annoncer(cadre.bandeauTexte.textContent);
      }
      g.focus();
      return;
    }
    ficheRapide(cadre, graphe, g, n, ouvrir);
  };

  function ficheRapide(cadre, graphe, g, n, ouvrir) {
    fermerFiche(cadre, false);
    const entrees = graphe.liens.filter((l) => l.vers === n.id).map((l) => l.de);
    const sorties = graphe.liens.filter((l) => l.de === n.id).map((l) => l.vers);
    const amont = PO.atteints(graphe, n.id, "amont");
    const aval = PO.atteints(graphe, n.id, "aval");
    const e = PO.element(n.cle);
    const voisin = (id) => PO.el("li", {}, PO.el("button", { type: "button", class: "lien-voisin", texte: libelleDe(cadre, id), onclick: () => {
      const cible = graphe.noeuds.get(id);
      const info = cadre.infos && cadre.infos.get(id);
      if (cible && info) cible.focus(), ficheRapide(cadre, graphe, cible, info, cible.ouvrir || ouvrir);
    } }));
    const fiche = PO.el("div", { class: "fiche-rapide", role: "dialog", "aria-label": "Fiche rapide : " + n.etiquette },
      PO.el("div", { class: "fiche-rapide-tete" },
        PO.el("p", { class: "fiche-rapide-titre", texte: n.etiquette }),
        PO.el("button", { type: "button", class: "bouton-discret", "aria-label": "Fermer la fiche rapide", texte: "×", onclick: () => fermerFiche(cadre, true) })),
      e ? PO.el("p", { class: "fiche-rapide-nature" }, PO.TYPES[e.type] || e.type, " ", PO.pastille(e.niveau, e.raison)) : null,
      entrees.length ? [PO.el("p", { class: "fiche-rapide-sous", texte: "Y mène" }), PO.el("ul", {}, entrees.map(voisin))] : null,
      sorties.length ? [PO.el("p", { class: "fiche-rapide-sous", texte: "En découle" }), PO.el("ul", {}, sorties.map(voisin))] : null,
      PO.el("div", { class: "fiche-rapide-actions" },
        PO.el("button", { type: "button", texte: "Ce qui y mène (" + (amont.noeuds.size - 1) + ")", disabled: amont.noeuds.size < 2,
          onclick: () => (fermerFiche(cadre, true), PO.allumer(cadre, amont, "Ce qui mène à « " + n.etiquette + " » : " + (amont.noeuds.size - 1) + " élément(s).")) }),
        PO.el("button", { type: "button", texte: "Ce qui en découle (" + (aval.noeuds.size - 1) + ")", disabled: aval.noeuds.size < 2,
          onclick: () => (fermerFiche(cadre, true), PO.allumer(cadre, aval, "Ce qui découle de « " + n.etiquette + " » : " + (aval.noeuds.size - 1) + " élément(s).")) }),
        PO.el("button", { type: "button", texte: "Chemin vers…", disabled: graphe.noeuds.size < 2, onclick: () => {
          fermerFiche(cadre, true);
          PO.eteindre(cadre);
          cadre.cheminDepuis = n.id;
          const b = bandeau(cadre);
          cadre.bandeauTexte.textContent = "Chemin depuis « " + n.etiquette + " » : choisissez l'arrivée sur le schéma.";
          b.hidden = false;
          PO.annoncer(cadre.bandeauTexte.textContent);
        } }),
        PO.el("button", { type: "button", class: "bouton-principal", texte: ouvrir.libelle || "Ouvrir la fiche", onclick: () => (fermerFiche(cadre, false), ouvrir()) })));
    fiche.retour = g;
    fiche.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") ev.preventDefault(), ev.stopPropagation(), fermerFiche(cadre, true);
    });
    fiche.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    cadre.appendChild(fiche);
    // Posée à côté du nœud, dans le cadre.
    const rc = cadre.getBoundingClientRect();
    const rn = g.getBoundingClientRect();
    const largeur = fiche.offsetWidth;
    let x = rn.right - rc.left + 12;
    if (x + largeur > rc.width - 8) x = Math.max(8, rn.left - rc.left - largeur - 12);
    const y = Math.min(Math.max(8, rn.top - rc.top), Math.max(8, rc.height - fiche.offsetHeight - 8));
    fiche.style.left = x + "px";
    fiche.style.top = y + "px";
    const premier = fiche.querySelector(".fiche-rapide-actions button:not([disabled])");
    if (premier) premier.focus();
  }

  // Échap : ferme d'abord une fiche rapide (gérée par la fiche), sinon éteint le schéma où se trouve le focus.
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    const cadre = document.activeElement && document.activeElement.closest && document.activeElement.closest(".schema-mermaid");
    const svg = cadre && cadre.vue && cadre.vue.querySelector("svg");
    if (cadre && ((svg && svg.classList.contains("graphe-actif")) || cadre.cheminDepuis || (cadre.bandeau && !cadre.bandeau.hidden))) {
      ev.stopPropagation();
      PO.eteindre(cadre);
    }
  }, true);
  document.addEventListener("pointerdown", (ev) => {
    for (const f of document.querySelectorAll(".fiche-rapide")) if (!f.contains(ev.target)) fermerFiche(f.closest(".schema-mermaid"), false);
  });

  // ------------------------------------------------------------------ pas à pas
  /**
   * Le pas à pas d'un schéma : etapes = [{ texte, noeuds: [id Mermaid], liens: [[de, vers]] }]. Rend le schéma et la
   * liste côte à côte ; survol, focus ou choix d'une étape l'allume ; « Précédent » / « Suivant ».
   */
  PO.pasAPas = function (cadre, etapes, titre) {
    if (!etapes.length) return cadre;
    let courant = -1;
    const compteur = PO.el("span", { class: "pas-compteur", "aria-live": "polite", texte: "" });
    const items = etapes.map((e, i) => PO.el("li", {},
      PO.el("button", { type: "button", class: "pas", texte: e.texte, onclick: () => aller(i), onmouseenter: () => montrer(i), onfocus: () => montrer(i), onmouseleave: () => montrer(courant) })));
    function choixDe(i) {
      const graphe = PO.grapheDe(cadre);
      const e = etapes[i];
      const liens = new Set();
      graphe.liens.forEach((l, k) => e.liens.some(([de, vers]) => l.de === de && l.vers === vers) && liens.add(k));
      return { noeuds: new Set(e.noeuds), liens };
    }
    function montrer(i) {
      if (i < 0) return PO.eteindre(cadre);
      PO.allumer(cadre, choixDe(i), "Étape " + (i + 1) + " sur " + etapes.length + " : " + etapes[i].texte);
      items.forEach((li, k) => li.classList.toggle("pas-courant", k === i));
    }
    function aller(i) {
      courant = Math.max(0, Math.min(etapes.length - 1, i));
      compteur.textContent = "Étape " + (courant + 1) + " sur " + etapes.length;
      montrer(courant);
    }
    const nav = PO.el("nav", { class: "pas-a-pas", "aria-label": "Pas à pas : " + titre },
      PO.el("div", { class: "pas-tete" },
        PO.el("p", { class: "titre-choix", texte: "Pas à pas" }), compteur),
      PO.el("ol", {}, items),
      PO.el("div", { class: "pas-boutons" },
        PO.el("button", { type: "button", texte: "Précédent", onclick: () => aller(courant - 1) }),
        PO.el("button", { type: "button", class: "bouton-principal", texte: "Suivant", onclick: () => aller(courant + 1) })));
    return PO.el("div", { class: "conteneur-etapes" }, PO.el("div", { class: "schema-et-etapes" }, cadre, nav));
  };
})(window.PulseOverview);
