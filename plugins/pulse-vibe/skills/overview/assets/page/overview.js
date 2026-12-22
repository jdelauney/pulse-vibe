// Pulse – coquille de la visite : données, adresse (#vue=…&element=…), menu latéral repliable, thème sombre ou clair, sections repliables, panneau des sources, rafraîchissement.
// Chaque vue s'inscrit par PulseOverview.enregistrer({ id, titre, question, menu, disponible(PO), rendre(conteneur, PO, element) }).
// Aucune ressource réseau ; scripts classiques (les modules ES sont refusés quand la page est ouverte depuis le disque).
(function () {
  "use strict";

  const NIVEAUX = {
    decrit: { libelle: "Décrit dans le projet", court: "Décrit" },
    repere: { libelle: "Repéré dans le code", court: "Repéré" },
    "a-confirmer": { libelle: "À confirmer", court: "À confirmer" },
  };
  const TYPES = {
    application: "Application",
    acteur: "Personne",
    fonctionnalite: "Fonctionnalité annoncée",
    groupe: "Groupe de fonctionnalités",
    us: "Fonctionnalité",
    critere: "Résultat attendu",
    regle: "Règle",
    scenario: "Exemple de parcours",
    test: "Test automatique",
    objet: "Information",
    service: "Service extérieur",
    partie: "Partie de l'application",
    ecran: "Écran",
    entree: "Point d'entrée",
    action: "Action",
    lecture: "Lecture d'informations",
    champ: "Champ à remplir",
    cas: "Traitement",
    entite: "Objet du code",
    stockage: "Accès aux informations",
    adaptateur: "Branchement à un service",
    table: "Table",
    colonne: "Colonne",
    enumeration: "Liste de choix",
    fichier: "Fichier du code",
    port: "Contrat du code",
    regles: "Règles du métier (code)",
    classe: "Classe",
    "fiche-test": "Fiche de test à la main",
    reglage: "Réglage",
    decision: "Décision",
    piege: "Piège à éviter",
  };
  const RAFRAICHIR_MS = 3000;
  const RAFRAICHIR_MAX_MS = 15 * 60 * 1000;

  const PO = {
    vues: [],
    donnees: { meta: {}, inventaire: [], vues: [] },
    index: new Map(),
    entrants: new Map(),
    NIVEAUX,
    TYPES,
  };
  window.PulseOverview = PO;

  // ------------------------------------------------------------------ outils DOM (textContent seulement : aucun HTML injecté)
  PO.el = function (balise, attributs) {
    const n = document.createElement(balise);
    for (const [cle, valeur] of Object.entries(attributs || {})) {
      if (valeur === undefined || valeur === null || valeur === false) continue;
      if (cle === "texte") n.textContent = valeur;
      else if (cle.startsWith("on")) n.addEventListener(cle.slice(2), valeur);
      else n.setAttribute(cle, valeur === true ? "" : valeur);
    }
    for (let i = 2; i < arguments.length; i++) ajouter(n, arguments[i]);
    return n;
  };
  function ajouter(parent, enfant) {
    if (enfant === undefined || enfant === null || enfant === false) return;
    if (Array.isArray(enfant)) enfant.forEach((e) => ajouter(parent, e));
    else parent.appendChild(typeof enfant === "string" ? document.createTextNode(enfant) : enfant);
  }
  /** Ajoute des enfants (nœuds, textes, listes) en ignorant les valeurs vides. */
  PO.ajouter = function (parent) {
    for (let i = 1; i < arguments.length; i++) ajouter(parent, arguments[i]);
    return parent;
  };
  PO.svg = function (balise, attributs) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", balise);
    for (const [cle, valeur] of Object.entries(attributs || {})) {
      if (valeur === undefined || valeur === null) continue;
      if (cle === "texte") n.textContent = valeur;
      else if (cle.startsWith("on")) n.addEventListener(cle.slice(2), valeur);
      else n.setAttribute(cle, valeur);
    }
    for (let i = 2; i < arguments.length; i++) ajouter(n, arguments[i]);
    return n;
  };

  // ------------------------------------------------------------------ données
  PO.charger = function () {
    const d = window.PULSE_OVERVIEW || {};
    PO.donnees = { meta: d.meta || {}, inventaire: d.inventaire || [], vues: d.vues || [] };
    PO.index = new Map(PO.donnees.inventaire.map((e) => [e.id, e]));
    PO.entrants = new Map();
    for (const e of PO.donnees.inventaire) {
      for (const l of e.liens || []) {
        if (!PO.entrants.has(l)) PO.entrants.set(l, []);
        PO.entrants.get(l).push(e.id);
      }
    }
  };
  PO.element = (id) => PO.index.get(id);
  PO.parType = (type) => PO.donnees.inventaire.filter((e) => e.type === type);
  /** Les éléments reliés à id, dans un sens ou dans l'autre, d'un type donné (facultatif). */
  PO.lies = function (id, type) {
    const e = PO.element(id);
    const ids = new Set([...((e && e.liens) || []), ...(PO.entrants.get(id) || [])]);
    return [...ids].map(PO.element).filter((x) => x && (!type || x.type === type));
  };
  const numero = (id) => Number(String(id).replace(/\D/g, "")) || 0;
  /** Les fonctionnalités (US) dans l'ordre du parcours, puis de réalisation, puis du numéro. */
  PO.usOrdonnees = function () {
    const ordre = [].concat(PO.donnees.meta.parcours || [], PO.donnees.meta.ordre || []);
    const rang = (e) => {
      const i = ordre.indexOf(e.id.slice(3));
      return i < 0 ? ordre.length : i;
    };
    return PO.parType("us").sort((a, b) => rang(a) - rang(b) || numero(a.id) - numero(b.id));
  };
  PO.titreApplication = function () {
    const a = PO.element("application:application");
    return a && a.titre ? a.titre : "Votre application";
  };

  // ------------------------------------------------------------------ éléments communs
  PO.pastille = function (niveau, raison) {
    const n = NIVEAUX[niveau] || NIVEAUX.decrit;
    return PO.el("span", { class: "pastille pastille-" + (niveau || "decrit"), title: raison || n.libelle, texte: n.libelle });
  };
  /** Un bouton qui ouvre le panneau « D'où vient cette information ? » de l'élément. */
  PO.boutonSources = function (id) {
    return PO.el("button", { type: "button", class: "bouton-sources", "aria-label": "D'où vient cette information ?", title: "D'où vient cette information ? (touche i)", onclick: () => PO.ouvrirSources(id), texte: "i" });
  };
  PO.lien = function (texte, vue, element, classe) {
    return PO.el("a", { href: PO.adresse(vue, element), class: classe, texte });
  };
  PO.adresse = function (vue, element) {
    const p = [];
    if (vue) p.push("vue=" + encodeURIComponent(vue));
    if (element) p.push("element=" + encodeURIComponent(element));
    return "#" + p.join("&");
  };
  PO.annoncer = function (texte) {
    const a = document.getElementById("annonce");
    a.textContent = "";
    setTimeout(() => (a.textContent = texte), 30);
  };

  // ------------------------------------------------------------------ panneau des sources
  let retourFocus = null;
  PO.ouvrirSources = function (id) {
    const redige = String(id).startsWith("redige:") && rediges.has(id);
    const e = redige ? null : PO.element(id);
    if (!e && !redige) return;
    const panneau = document.getElementById("sources");
    retourFocus = document.activeElement;
    panneau.replaceChildren();
    PO.ajouter(
      panneau,
      PO.el("div", { class: "sources-entete" },
        PO.el("h2", { id: "sources-titre", tabindex: "-1", texte: "D'où vient cette information ?" }),
        PO.el("button", { type: "button", class: "bouton-fermer", onclick: PO.fermerSources, texte: "Fermer" })));
    if (redige) {
      PO.ajouter(panneau, sourcesRedigees(id));
      panneau.hidden = false;
      document.getElementById("sources-titre").focus();
      return;
    }
    PO.ajouter(
      panneau,
      PO.el("p", { class: "sources-sujet" }, PO.el("strong", { texte: e.titre || e.id }), " · ", TYPES[e.type] || e.type),
      PO.el("p", {}, PO.pastille(e.niveau, e.raison)),
      e.raison ? PO.el("p", { class: "raison", texte: e.raison }) : null,
      (e.sources || []).length
        ? PO.el("ul", { class: "liste-sources" }, e.sources.map((s) => PO.el("li", {},
            PO.el("code", { texte: s.chemin + (s.ligne ? " · ligne " + s.ligne : "") }),
            s.extrait ? PO.el("q", { texte: s.extrait }) : null,
            PO.lienEditeur(s))))
        : PO.el("p", { texte: "Aucun fichier ne le dit." }),
      PO.el("p", { class: "aide", texte: "Chemin relatif au dossier du projet. « Repéré dans le code » veut dire qu'un test cite cet exemple, pas que le test réussit." }),
    );
    panneau.hidden = false;
    document.getElementById("sources-titre").focus();
  };
  /** Le lien « Ouvrir dans VS Code » d'une source (chemin du projet connu : meta.racine), ou null. */
  PO.lienEditeur = function (s) {
    const racine = PO.donnees.meta.racine;
    if (!racine || !s || !s.chemin) return null;
    const href = "vscode://file/" + encodeURI(racine.replace(/\/+$/, "") + "/" + s.chemin) + (s.ligne ? ":" + s.ligne : "");
    return PO.el("a", { class: "lien-editeur", href, texte: "Ouvrir dans VS Code" });
  };
  PO.fermerSources = function () {
    const panneau = document.getElementById("sources");
    if (panneau.hidden) return;
    panneau.hidden = true;
    if (retourFocus && document.contains(retourFocus)) retourFocus.focus();
  };

  // ------------------------------------------------------------------ lecture textuelle d'un diagramme
  /** Un bloc « Lire ce diagramme en texte » : affiché d'office sur un petit écran (CSS), à la demande ailleurs. */
  PO.lecture = function (titre, contenu) {
    const id = "lecture-" + Math.random().toString(36).slice(2, 8);
    const bloc = PO.el("div", { class: "lecture", id, hidden: true }, contenu);
    const bouton = PO.el("button", {
      type: "button",
      class: "bouton-lecture",
      "aria-expanded": "false",
      "aria-controls": id,
      texte: "Lire « " + titre + " » en texte",
      onclick: () => {
        const ouvert = bouton.getAttribute("aria-expanded") === "true";
        bouton.setAttribute("aria-expanded", String(!ouvert));
        bloc.hidden = ouvert;
      },
    });
    return PO.el("div", { class: "bloc-lecture" }, bouton, bloc);
  };

  // ------------------------------------------------------------------ schémas dessinés par Mermaid (séquence, base de données)
  // Mermaid 12.4.1 (vendor/mermaid.min.js, licence MIT dans vendor/mermaid.LICENSE, un seul fichier sans chargement
  // réseau) dessine à partir d'un texte ; ses couleurs suivent le thème de la page
  // (en hexadécimal : Mermaid ne lit pas oklch). Un schéma se redessine quand le thème change ; s'il ne peut pas être
  // dessiné, une phrase renvoie à sa lecture en texte.
  const PALETTES = {
    sombre: { fond: "#0d0c15", boite: "#1c1923", texte: "#f2f2f2", doux: "#a19baf", bord: "#7a4d84", trait: "#a19baf", note: "#2f1c19", impair: "#0d0c15", pair: "#15131f", numero: "#09090b" },
    clair: { fond: "#faf9fc", boite: "#e9e6f1", texte: "#16151f", doux: "#585264", bord: "#785480", trait: "#585264", note: "#f8e9e2", impair: "#faf9fc", pair: "#f4f2f8", numero: "#faf9fc" },
  };
  let numeroSchema = 0;
  function configurerMermaid() {
    const p = PALETTES[document.documentElement.dataset.theme === "clair" ? "clair" : "sombre"];
    window.mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: "base",
      fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif",
      themeVariables: {
        fontFamily: "Figtree, ui-sans-serif, system-ui, sans-serif",
        fontSize: "15px",
        background: p.fond, mainBkg: p.boite, primaryColor: p.boite, primaryTextColor: p.texte, primaryBorderColor: p.bord,
        secondaryColor: p.note, tertiaryColor: p.fond, lineColor: p.trait, textColor: p.texte,
        actorBkg: p.boite, actorBorder: p.bord, actorTextColor: p.texte, actorLineColor: p.bord,
        signalColor: p.trait, signalTextColor: p.texte, sequenceNumberColor: p.numero,
        noteBkgColor: p.note, noteTextColor: p.texte, noteBorderColor: p.bord,
        attributeBackgroundColorOdd: p.impair, attributeBackgroundColorEven: p.pair, rowOdd: p.impair, rowEven: p.pair,
      },
      sequence: { useMaxWidth: false, mirrorActors: false, wrap: true, width: 170 },
      er: { useMaxWidth: false },
      flowchart: { useMaxWidth: false, wrappingWidth: 280, nodeSpacing: 32, rankSpacing: 44, padding: 12 },
    });
  }
  /** Un texte prêt pour Mermaid : sur une ligne, « # », « ; » et « " » écrits en codes (ils ont un sens pour Mermaid). */
  PO.texteMermaid = (t) => String(t || "").replace(/[\r\n]+/g, " ").replace(/[#;"]/g, (c) => ({ "#": "#35;", ";": "#59;", '"': "#quot;" })[c]);
  async function dessinerSchema(cadre) {
    const { source, apres } = cadre.schema;
    const repli = () => {
      cadre.outils.hidden = true;
      cadre.vue.replaceChildren(PO.el("p", { class: "vide", texte: "Ce schéma n'a pas pu être dessiné. Sa lecture en texte, juste dessous, dit la même chose." }));
      cadre.vue.style.removeProperty("--hauteur-schema");
    };
    const id = "schema-" + ++numeroSchema;
    if (typeof source !== "function" && !window.mermaid) return repli();
    try {
      // Un dessin maison (fonction qui rend un SVG) passe par le même cadre que Mermaid : navigation, export, plein écran.
      if (typeof source === "function") cadre.vue.replaceChildren(source());
      else {
        configurerMermaid();
        const { svg } = await window.mermaid.render(id, source);
        cadre.vue.innerHTML = svg;
      }
      if (PO.oublierGraphe) PO.oublierGraphe(cadre);
      cadre.outils.hidden = false;
      if (apres) apres(cadre.vue.querySelector("svg"));
      PO.marquer(cadre.vue);
      naviguer(cadre);
      // L'élément visé par l'adresse est surligné une fois le schéma dessiné (le dessin arrive après l'affichage).
      const vise = document.getElementById("contenu").dataset.element;
      const cible = vise && !document.querySelector("#contenu .surligne") ? cadre.querySelector('[data-id="' + CSS.escape(vise) + '"]') : null;
      if (cible) {
        cible.classList.add("surligne");
        cadre.scrollIntoView({ block: "center" });
      }
    } catch (e) {
      const reste = document.getElementById("d" + id);
      if (reste) reste.remove();
      repli();
    }
  }

  // Navigation dans un schéma : glisser avec la souris pour le déplacer, molette pour zoomer (autour du pointeur),
  // boutons et touches (flèches, + et −, 0 pour ajuster, f pour le plein écran). Le schéma s'ajuste à sa place tant qu'on n'a pas bougé.
  const ZOOM_MIN = 0.2;
  const ZOOM_MAX = 4;
  const PAS_DEPLACEMENT = 80;
  const borne = (s) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, s));
  function naviguer(cadre) {
    const vue = cadre.vue;
    const svg = vue.querySelector("svg");
    if (!svg) return;
    const vb = svg.viewBox && svg.viewBox.baseVal;
    const w = (vb && vb.width) || svg.getBBox().width || 1;
    const h = (vb && vb.height) || svg.getBBox().height || 1;
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    svg.style.maxWidth = "none";
    // Hauteur de la zone : celle du schéma, entre 20 % et 50 % de la hauteur de la fenêtre (CSS).
    vue.style.setProperty("--hauteur-schema", Math.ceil(h + 32) + "px");
    const e = cadre.etat;
    const appliquer = () => {
      svg.style.transform = "translate(" + e.x + "px, " + e.y + "px) scale(" + e.s + ")";
      cadre.niveauZoom.textContent = Math.round(e.s * 100) + " %";
    };
    const ajuster = () => {
      const W = vue.clientWidth;
      const H = vue.clientHeight;
      if (!W || !H) return;
      e.s = borne(Math.min((W - 24) / w, (H - 24) / h, 1.25));
      e.x = (W - w * e.s) / 2;
      e.y = (H - h * e.s) / 2;
      e.manuel = false;
      appliquer();
    };
    const zoomer = (facteur, px = vue.clientWidth / 2, py = vue.clientHeight / 2) => {
      const s = borne(e.s * facteur);
      e.x = px - ((px - e.x) * s) / e.s;
      e.y = py - ((py - e.y) * s) / e.s;
      e.s = s;
      e.manuel = true;
      appliquer();
    };
    const deplacer = (dx, dy) => {
      e.x += dx;
      e.y += dy;
      e.manuel = true;
      appliquer();
    };
    cadre.nav = { zoomer, deplacer, ajuster };
    if (e.manuel) appliquer();
    else ajuster();
  }

  /** Les écouteurs de la zone d'un schéma, posés une fois (le dessin, lui, change avec le thème). */
  function ecouterNavigation(cadre) {
    const vue = cadre.vue;
    const nav = () => cadre.nav;
    vue.addEventListener("wheel", (ev) => {
      if (!nav()) return;
      ev.preventDefault();
      const r = vue.getBoundingClientRect();
      nav().zoomer(Math.exp(-ev.deltaY * 0.0015), ev.clientX - r.left, ev.clientY - r.top);
    }, { passive: false });
    let prise = null;
    vue.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 || !nav()) return;
      prise = { x: ev.clientX, y: ev.clientY, bouge: false, id: ev.pointerId };
    });
    vue.addEventListener("pointermove", (ev) => {
      if (!prise || ev.pointerId !== prise.id) return;
      const dx = ev.clientX - prise.x;
      const dy = ev.clientY - prise.y;
      if (!prise.bouge && Math.hypot(dx, dy) < 4) return;
      if (!prise.bouge) {
        prise.bouge = true;
        vue.setPointerCapture(ev.pointerId);
        vue.classList.add("glisse");
      }
      prise.x = ev.clientX;
      prise.y = ev.clientY;
      nav().deplacer(dx, dy);
    });
    const lacher = () => {
      if (prise && prise.bouge) {
        // Le clic qui suit un glissé n'ouvre pas le nœud lâché.
        vue.dataset.glisse = "1";
        setTimeout(() => delete vue.dataset.glisse, 0);
      }
      prise = null;
      vue.classList.remove("glisse");
    };
    vue.addEventListener("pointerup", lacher);
    vue.addEventListener("pointercancel", lacher);
    vue.addEventListener("click", (ev) => {
      if (vue.dataset.glisse) {
        ev.stopPropagation();
        ev.preventDefault();
      }
    }, true);
    vue.addEventListener("keydown", (ev) => {
      if (ev.target !== vue || !nav()) return;
      const actions = { ArrowLeft: () => nav().deplacer(PAS_DEPLACEMENT, 0), ArrowRight: () => nav().deplacer(-PAS_DEPLACEMENT, 0), ArrowUp: () => nav().deplacer(0, PAS_DEPLACEMENT), ArrowDown: () => nav().deplacer(0, -PAS_DEPLACEMENT), "+": () => nav().zoomer(1.25), "=": () => nav().zoomer(1.25), "-": () => nav().zoomer(0.8), "0": () => nav().ajuster(), f: () => basculerPleinEcran(cadre) };
      if (!actions[ev.key]) return;
      ev.preventDefault();
      actions[ev.key]();
    });
    if (window.ResizeObserver) new ResizeObserver(() => cadre.nav && !cadre.etat.manuel && cadre.nav.ajuster()).observe(vue);
  }

  // Plein écran : celui du navigateur quand il l'accepte, sinon le cadre étendu à toute la fenêtre. Échap en sort ;
  // le schéma s'ajuste à sa nouvelle place, à l'entrée comme à la sortie.
  function etatPleinEcran(cadre, actif) {
    cadre.classList.toggle("plein-ecran", actif);
    document.documentElement.classList.toggle("schema-plein-ecran", actif);
    cadre.pleinEcran.setAttribute("aria-pressed", String(actif));
    const aide = actif ? "Quitter le plein écran" : "Voir le schéma en plein écran";
    cadre.pleinEcran.setAttribute("aria-label", aide);
    cadre.pleinEcran.title = aide + (actif ? " (Échap)" : " (touche f)");
    requestAnimationFrame(() => cadre.nav && cadre.nav.ajuster());
    if (actif) cadre.vue.focus();
  }
  function basculerPleinEcran(cadre) {
    const actif = cadre.classList.contains("plein-ecran");
    if (document.fullscreenElement === cadre) document.exitFullscreen();
    else if (actif) etatPleinEcran(cadre, false);
    else if (cadre.requestFullscreen) cadre.requestFullscreen().catch(() => etatPleinEcran(cadre, true));
    else etatPleinEcran(cadre, true);
  }
  document.addEventListener("fullscreenchange", () => {
    for (const c of document.querySelectorAll(".schema-mermaid")) {
      const dedans = document.fullscreenElement === c;
      if (dedans !== c.classList.contains("plein-ecran")) etatPleinEcran(c, dedans);
    }
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    const c = document.querySelector(".schema-mermaid.plein-ecran");
    if (c && document.fullscreenElement !== c) {
      ev.stopPropagation();
      etatPleinEcran(c, false);
    }
  }, true);

  // Export d'un schéma : le SVG tel que dessiné (styles de Mermaid compris, fond du thème, à sa taille réelle), ou une
  // image PNG deux fois plus grande. Si le navigateur refuse l'image PNG (étiquettes HTML dans le dessin), le dire.
  PO.texteSvg = function (cadre) {
    const svg = cadre.vue.querySelector("svg");
    if (!svg) return "";
    const copie = svg.cloneNode(true);
    const vb = svg.viewBox.baseVal;
    copie.removeAttribute("style");
    copie.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copie.setAttribute("width", vb.width);
    copie.setAttribute("height", vb.height);
    const fond = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({ x: vb.x, y: vb.y, width: vb.width, height: vb.height, fill: getComputedStyle(document.body).backgroundColor })) fond.setAttribute(k, v);
    copie.insertBefore(fond, copie.firstChild);
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(copie);
  };
  const nomFichier = (cadre, ext) => "schema-" + String(cadre.getAttribute("aria-label") || "visite").replace(/^Schéma : /, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "." + ext;
  function telecharger(blob, nom) {
    const a = PO.el("a", { href: URL.createObjectURL(blob), download: nom });
    document.body.append(a);
    a.click();
    setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
  }
  PO.exporterSchema = function (cadre, format) {
    const texte = PO.texteSvg(cadre);
    if (!texte) return Promise.resolve(false);
    if (format === "svg") {
      telecharger(new Blob([texte], { type: "image/svg+xml" }), nomFichier(cadre, "svg"));
      return Promise.resolve(true);
    }
    return new Promise((ok) => {
      const vb = cadre.vue.querySelector("svg").viewBox.baseVal;
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = Math.ceil(vb.width * 2);
          c.height = Math.ceil(vb.height * 2);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          c.toBlob((b) => (b ? (telecharger(b, nomFichier(cadre, "png")), ok(true)) : (refusPng(cadre), ok(false))), "image/png");
        } catch (e) {
          refusPng(cadre);
          ok(false);
        }
      };
      img.onerror = () => (refusPng(cadre), ok(false));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(texte);
    });
  };
  function refusPng(cadre) {
    PO.annoncer("Le navigateur refuse l'image PNG de ce schéma : téléchargez le SVG, qui s'ouvre dans tout navigateur.");
    const p = cadre.querySelector(".refus-export") || cadre.insertBefore(PO.el("p", { class: "aide refus-export" }), cadre.vue);
    p.textContent = "Le navigateur refuse l'image PNG de ce schéma : téléchargez le SVG, qui s'ouvre dans tout navigateur.";
  }
  function menuExport(cadre, bouton) {
    const ouvert = cadre.querySelector(".menu-export");
    if (ouvert) {
      ouvert.remove();
      bouton.setAttribute("aria-expanded", "false");
      return;
    }
    const fermer = () => (menu.remove(), bouton.setAttribute("aria-expanded", "false"), bouton.focus());
    const choix = (texte, format) => PO.el("button", { type: "button", role: "menuitem", class: "bouton-schema", texte, onclick: () => (PO.exporterSchema(cadre, format), fermer()) });
    const menu = PO.el("div", { class: "menu-export", role: "menu", "aria-label": "Format du schéma",
      onkeydown: (ev) => ev.key === "Escape" && (ev.stopPropagation(), fermer()) }, choix("Image SVG", "svg"), choix("Image PNG", "png"));
    cadre.outils.after(menu);
    bouton.setAttribute("aria-expanded", "true");
    menu.querySelector("button").focus();
  }

  /** Un schéma Mermaid dessiné dans un cadre, avec ses boutons de navigation ; apres(svg) reçoit le dessin (liens, touches). */
  PO.schema = function (source, titre, apres) {
    const bouton = (texte, aide, action) => PO.el("button", { type: "button", class: "bouton-schema", "aria-label": aide, title: aide, texte, onclick: () => cadre.nav && action(cadre.nav) });
    const niveauZoom = PO.el("span", { class: "niveau-zoom", "aria-live": "polite", texte: "100 %" });
    const outils = PO.el("div", { class: "schema-outils", role: "toolbar", "aria-label": "Se déplacer dans le schéma", hidden: true },
      bouton("←", "Déplacer vers la gauche", (n) => n.deplacer(PAS_DEPLACEMENT, 0)),
      bouton("↑", "Déplacer vers le haut", (n) => n.deplacer(0, PAS_DEPLACEMENT)),
      bouton("↓", "Déplacer vers le bas", (n) => n.deplacer(0, -PAS_DEPLACEMENT)),
      bouton("→", "Déplacer vers la droite", (n) => n.deplacer(-PAS_DEPLACEMENT, 0)),
      PO.el("span", { class: "separateur-outils", "aria-hidden": "true" }),
      bouton("−", "Zoom arrière", (n) => n.zoomer(0.8)),
      niveauZoom,
      bouton("+", "Zoom avant", (n) => n.zoomer(1.25)),
      bouton("Ajuster", "Ajuster le schéma à sa place", (n) => n.ajuster()),
      PO.el("span", { class: "separateur-outils", "aria-hidden": "true" }));
    const exporter = PO.el("button", { type: "button", class: "bouton-schema", "aria-haspopup": "menu", "aria-expanded": "false", "aria-label": "Télécharger le schéma", title: "Télécharger le schéma (SVG ou PNG)", texte: "⤓",
      onclick: (ev) => menuExport(cadre, ev.currentTarget) });
    outils.append(exporter);
    const pleinEcran = PO.el("button", { type: "button", class: "bouton-schema bouton-plein-ecran", "aria-pressed": "false", "aria-label": "Voir le schéma en plein écran", title: "Voir le schéma en plein écran (touche f)", texte: "⛶", onclick: () => basculerPleinEcran(cadre) });
    outils.append(pleinEcran);
    const vue = PO.el("div", { class: "schema-vue", tabindex: "0", "aria-label": "Schéma : " + titre + ". Glissez pour le déplacer, molette pour zoomer ; au clavier : flèches, + et −, 0 pour ajuster, f pour le plein écran." });
    const cadre = PO.el("div", { class: "cadre-diagramme schema-mermaid", role: "group", "aria-label": "Schéma : " + titre }, outils, vue);
    Object.assign(cadre, { schema: { source, apres }, outils, vue, niveauZoom, pleinEcran, etat: { s: 1, x: 0, y: 0, manuel: false } });
    ecouterNavigation(cadre);
    dessinerSchema(cadre);
    return cadre;
  };
  /**
   * Rend cliquables les nœuds d'un organigramme Mermaid : noeuds = [{ id (nom dans le texte Mermaid), cle (élément de
   * l'inventaire ou rédigé), classes, etiquette, libelle (bouton de la fiche rapide, facultatif) }]. Entrée ou clic ouvre la fiche (ou ouvrir(n)) ; touche i : sources.
   */
  PO.noeudsCliquables = function (svg, noeuds, ouvrir) {
    if (!svg) return;
    const groupes = [...svg.querySelectorAll("g[id]")];
    const cadre = svg.closest(".schema-mermaid");
    if (cadre) cadre.infos = new Map(noeuds.map((n) => [n.id, n]));
    for (const n of noeuds) {
      const motif = new RegExp("(^|-)flowchart-" + n.id + "-\\d+$");
      const g = groupes.find((x) => motif.test(x.id));
      if (!g) continue;
      const ouvrirFiche = () => (ouvrir ? ouvrir(n) : (location.hash = PO.adresse("fiche", n.cle)));
      ouvrirFiche.libelle = n.libelle || (ouvrir ? "D'où vient l'information" : "Ouvrir la fiche");
      g.ouvrir = ouvrirFiche;
      // Clic ou Entrée : la fiche rapide posée sur le schéma (graphe-schema.js), qui mène à la fiche complète.
      const aller = () => (PO.choisirNoeud ? PO.choisirNoeud(g, n, ouvrirFiche) : ouvrirFiche());
      g.setAttribute("data-id", n.cle);
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", n.etiquette);
      g.classList.add("schema-noeud", ...(n.classes || []));
      g.addEventListener("click", aller);
      g.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          aller();
        }
      });
    }
  };
  PO.redessinerSchemas = () => Promise.all([...document.querySelectorAll(".schema-mermaid")].map(dessinerSchema));
  PO.redessinerSchema = (cadre) => dessinerSchema(cadre);

  // ------------------------------------------------------------------ vues rédigées par Pulse (voie hybride)
  /** Les vues rédigées d'un type, dans l'ordre de vues.json. */
  PO.vuesRedigees = (type) => (PO.donnees.vues || []).filter((v) => v.type === type);
  PO.vueRedigee = (id) => (PO.donnees.vues || []).find((v) => v.id === id);
  /** Le nom d'un élément : le nom du métier rédigé par Pulse pour une classe (vue noms), sinon son titre. */
  PO.nomMetier = function (e) {
    const n = ((PO.vueRedigee("noms") || {}).noms || []).find((x) => x.element === e.id);
    return n ? n.libelle : e.titre || e.id;
  };
  // Les éléments rédigés affichés par la vue en cours, retrouvés par leur clé « redige:n » (panneau des sources, touche i).
  const rediges = new Map();
  /** Enregistre un élément rédigé affiché ; rend sa clé, à poser en data-id. */
  PO.cleRedigee = function (e) {
    const cle = "redige:" + rediges.size;
    rediges.set(cle, e);
    return cle;
  };
  /** Les attributs communs d'un élément rédigé affiché en HTML : clé, focus, classes de niveau et de prévision. */
  PO.attributsRediges = function (e, classe) {
    return { "data-id": PO.cleRedigee(e), tabindex: "0", class: [classe, "redige", "niveau-" + (e.niveau || "decrit"), e.prevu ? "prevu" : ""].filter(Boolean).join(" ") };
  };
  /** Le premier élément de l'inventaire cité par un élément rédigé, parmi les types donnés (une colonne mène à sa table). */
  PO.sourceDeType = function (e, types) {
    for (const s of (e && e.sources) || []) {
      const x = PO.element(typeof s === "string" ? s : s && s.id);
      if (!x) continue;
      if (types.includes(x.type)) return x;
      if (x.type === "colonne" && types.includes("table")) {
        const t = PO.lies(x.id, "table")[0];
        if (t) return t;
      }
    }
    return null;
  };
  /** Pastille, mention « prévu » et bouton des sources d'un élément rédigé déjà enregistré par cleRedigee. */
  PO.marquesRedigees = function (cle) {
    const e = rediges.get(cle);
    return [" ", e.prevu ? PO.el("span", { class: "mention-prevu", texte: "prévu dans la spec" }) : null, " ", PO.pastille(e.niveau), PO.boutonSources(cle)];
  };
  /** Le bandeau d'une vue rédigée dont une source a changé depuis sa rédaction. */
  PO.bandeauRevoir = function (vue) {
    return vue && vue.aRevoir ? PO.el("p", { class: "a-revoir", role: "note", texte: "Le projet a changé depuis la rédaction de cette vue : certaines phrases ne sont peut-être plus exactes. Relancez /pulse:overview pour la mettre à jour." }) : null;
  };
  /** Le message d'une vue rédigée absente. */
  PO.SANS_REDACTION = "Pulse rédige cette vue pendant /pulse:overview, à partir des documents et du code. Relancez la commande (sans le mode rapide) pour l'obtenir.";
  /** Choix entre plusieurs vues rédigées d'un même type. */
  PO.choixRediges = function (vue, liste, actuelle, libelle) {
    if (liste.length < 2) return null;
    return PO.el("nav", { class: "choix-us", "aria-label": libelle }, PO.el("ul", {}, liste.map((v) => PO.el("li", {}, PO.el("a", { href: PO.adresse(vue, v.id), "aria-current": v.id === actuelle.id ? "true" : null, texte: v.titre || v.id })))));
  };
  /** La vue rédigée visée par l'adresse (son id), ou la première. */
  PO.redigeeVisee = function (type, cible) {
    const liste = PO.vuesRedigees(type);
    return { liste, vue: liste.find((v) => v.id === cible) || liste[0] };
  };

  function sourcesRedigees(cle) {
    const e = rediges.get(cle);
    return [
      PO.el("p", { class: "sources-sujet" }, PO.el("strong", { texte: e.libelle || e.texte }), " · rédigé par Pulse"),
      PO.el("p", {}, PO.pastille(e.niveau)),
      e.prevu ? PO.el("p", { class: "raison", texte: "Prévu dans la spec : le code ne le montre pas encore." }) : null,
      PO.el("p", { texte: "Pulse a écrit cette phrase à partir de :" }),
      PO.el("ul", { class: "liste-sources" }, (e.sources || []).map((s) => {
        if (s.id) {
          const x = PO.element(s.id);
          return PO.el("li", {}, x ? PO.lien(x.titre || x.id, "fiche", x.id) : PO.el("span", { texte: s.id + " (n'existe plus)" }), x ? " · " + (TYPES[x.type] || x.type) : null);
        }
        return PO.el("li", {}, PO.el("code", { texte: s.chemin + (s.ligne ? " · ligne " + s.ligne : "") }));
      })),
      PO.el("p", { class: "aide", texte: "Pulse a vérifié que chaque source existe. Une phrase sans source vérifiable n'est jamais affichée." }),
    ];
  }

  // ------------------------------------------------------------------ marques posées après chaque affichage et chaque dessin
  // Chaque marqueur reçoit le nœud rendu (la vue, ou la zone d'un schéma) : changements, filtre, notes.
  PO.marqueurs = [];
  PO.marquer = function (racine) {
    for (const m of PO.marqueurs) {
      try {
        m(racine);
      } catch (e) {
        // Une marque qui échoue laisse la vue lisible.
      }
    }
  };

  // ------------------------------------------------------------------ vues et adresse
  PO.enregistrer = function (vue) {
    PO.vues.push(vue);
  };
  PO.vue = (id) => PO.vues.find((v) => v.id === id);

  function lireAdresse() {
    const p = new URLSearchParams(location.hash.replace(/^#/, ""));
    let vue = p.get("vue") || "";
    const element = p.get("element") || "";
    if (!vue) vue = element ? "fiche" : "accueil";
    return { vue, element };
  }

  function menu() {
    const nav = document.getElementById("menu");
    const actuelle = lireAdresse().vue;
    const items = PO.vues.filter((v) => v.menu).sort((a, b) => a.menu - b.menu);
    nav.replaceChildren(PO.el("ul", {}, items.map((v) => {
      const dispo = v.disponible ? v.disponible(PO) : true;
      return PO.el("li", {}, PO.el("a", {
        href: PO.adresse(v.id),
        class: "menu-lien" + (dispo === true ? "" : " indisponible"),
        "aria-current": v.id === actuelle ? "page" : null,
        title: dispo === true ? v.question : dispo,
        texte: v.titre,
      }));
    })));
  }

  PO.afficher = function () {
    const { vue, element } = lireAdresse();
    const panneau = document.getElementById("sources");
    if (!panneau.hidden) {
      panneau.hidden = true;
      retourFocus = null;
    }
    const v = PO.vue(vue) || PO.vue("accueil");
    const main = document.getElementById("contenu");
    const defilement = window.scrollY;
    const memeVue = main.dataset.vue === v.id && main.dataset.element === element;
    main.dataset.vue = v.id;
    main.dataset.element = element;
    main.replaceChildren();
    rediges.clear();
    const dispo = v.disponible ? v.disponible(PO) : true;
    if (dispo !== true) {
      PO.ajouter(main, PO.el("h1", { texte: v.titre }), PO.el("p", { class: "question", texte: v.question }), PO.el("p", { class: "vide", texte: dispo }));
    } else v.rendre(main, PO, element);
    panneaux(main, v.id);
    PO.marquer(main);
    document.getElementById("nom-application").textContent = PO.titreApplication();
    document.title = (v.titre ? v.titre + " · " : "") + "Visite de " + PO.titreApplication();
    menu();
    pied();
    if (element) {
      const cible = main.querySelector('[data-id="' + CSS.escape(element) + '"]');
      if (cible) {
        const corps = cible.closest(".panneau-corps");
        if (corps && corps.hidden) basculerPanneau(corps.previousElementSibling.querySelector(".panneau-bouton"), true);
        cible.classList.add("surligne");
        if (!memeVue) cible.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    }
    if (memeVue) window.scrollTo(0, defilement);
    else {
      const h1 = main.querySelector("h1");
      if (h1) {
        h1.setAttribute("tabindex", "-1");
        h1.focus({ preventScroll: Boolean(element) });
      }
      PO.annoncer("Vue « " + v.titre + " » affichée");
    }
    if (PO.apresAffichage) PO.apresAffichage();
  };

  // ------------------------------------------------------------------ sections repliables
  // Chaque titre h2 posé directement dans la vue devient l'en-tête d'un panneau repliable (bouton dans le titre,
  // aria-expanded) ; le contenu jusqu'au titre suivant passe dans le corps. L'état est gardé pour la session du navigateur.
  const MEMOIRE_PANNEAUX = "pulse-overview-panneaux";
  const lireMemoire = (cle) => {
    try {
      return JSON.parse(sessionStorage.getItem(cle) || "{}");
    } catch {
      return {};
    }
  };
  const ecrireMemoire = (cle, valeur) => {
    try {
      sessionStorage.setItem(cle, JSON.stringify(valeur));
    } catch {
      // Stockage refusé (navigation privée stricte) : l'état n'est simplement pas gardé.
    }
  };
  function basculerPanneau(bouton, ouvrir) {
    const corps = document.getElementById(bouton.getAttribute("aria-controls"));
    bouton.setAttribute("aria-expanded", String(ouvrir));
    corps.hidden = !ouvrir;
    const memoire = lireMemoire(MEMOIRE_PANNEAUX);
    if (ouvrir) delete memoire[bouton.dataset.cle];
    else memoire[bouton.dataset.cle] = 1;
    ecrireMemoire(MEMOIRE_PANNEAUX, memoire);
  }
  function panneaux(main, vue) {
    const titres = [...main.children].filter((n) => n.tagName === "H2");
    if (!titres.length) return;
    const memoire = lireMemoire(MEMOIRE_PANNEAUX);
    const boutons = titres.map((h2, i) => {
      const section = PO.el("section", { class: "panneau" });
      const corps = PO.el("div", { class: "panneau-corps", id: "panneau-" + vue + "-" + i });
      h2.before(section);
      let suivant = section.nextSibling.nextSibling;
      while (suivant && !(suivant.nodeType === 1 && /^H[12]$/.test(suivant.tagName))) {
        const n = suivant;
        suivant = suivant.nextSibling;
        corps.appendChild(n);
      }
      const cle = vue + "|" + h2.textContent;
      const ouvert = !memoire[cle];
      const bouton = PO.el("button", { type: "button", class: "panneau-bouton", "aria-expanded": String(ouvert), "aria-controls": corps.id, "data-cle": cle });
      bouton.append(...h2.childNodes);
      bouton.addEventListener("click", () => basculerPanneau(bouton, bouton.getAttribute("aria-expanded") !== "true"));
      h2.appendChild(bouton);
      corps.hidden = !ouvert;
      section.append(h2, corps);
      return bouton;
    });
    if (boutons.length < 3) return;
    const tout = PO.el("button", { type: "button", class: "bouton-discret" });
    const libeller = () => (tout.textContent = boutons.some((b) => b.getAttribute("aria-expanded") === "true") ? "Tout replier" : "Tout déplier");
    tout.addEventListener("click", () => {
      const ouvrir = tout.textContent === "Tout déplier";
      boutons.forEach((b) => basculerPanneau(b, ouvrir));
      libeller();
    });
    boutons.forEach((b) => b.addEventListener("click", libeller));
    libeller();
    boutons[0].closest(".panneau").before(PO.el("div", { class: "outils-panneaux" }, tout));
  }

  // ------------------------------------------------------------------ menu latéral : fixe, repliable (grand écran), tiroir (petit écran)
  const MEMOIRE_MENU = "pulse-overview-menu";
  const petitEcran = () => matchMedia("(max-width: 960px)").matches;
  function poserMenu(ouvert, garder) {
    document.body.classList.toggle("menu-replie", !ouvert);
    document.getElementById("bouton-menu").setAttribute("aria-expanded", String(ouvert));
    document.getElementById("voile").hidden = !(ouvert && petitEcran());
    document.getElementById("laterale").inert = !ouvert;
    if (garder && !petitEcran()) {
      try {
        localStorage.setItem(MEMOIRE_MENU, ouvert ? "ouvert" : "replie");
      } catch {
        // Stockage refusé : le choix vaut pour cette page seulement.
      }
    }
  }
  PO.basculerMenu = (ouvrir) => {
    const ouvert = !document.body.classList.contains("menu-replie");
    poserMenu(ouvrir === undefined ? !ouvert : ouvrir, true);
  };
  function menuInitial() {
    let garde = null;
    try {
      garde = localStorage.getItem(MEMOIRE_MENU);
    } catch {
      garde = null;
    }
    poserMenu(petitEcran() ? false : garde !== "replie", false);
  }

  // ------------------------------------------------------------------ thème sombre (charte, par défaut) ou clair, gardé dans le navigateur
  const MEMOIRE_THEME = "pulse-overview-theme";
  function libellerTheme() {
    const clair = document.documentElement.dataset.theme === "clair";
    const texte = clair ? "Passer au thème sombre" : "Passer au thème clair";
    const bouton = document.getElementById("bouton-theme");
    bouton.setAttribute("aria-label", texte);
    bouton.title = texte;
  }
  PO.basculerTheme = function () {
    const clair = document.documentElement.dataset.theme !== "clair";
    if (clair) document.documentElement.dataset.theme = "clair";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(MEMOIRE_THEME, clair ? "clair" : "sombre");
    } catch {
      // Stockage refusé : le choix vaut pour cette page seulement.
    }
    libellerTheme();
    PO.annoncer(clair ? "Thème clair" : "Thème sombre");
    return PO.redessinerSchemas();
  };

  function pied() {
    const m = PO.donnees.meta;
    const p = m.perimetre || {};
    const lus = Object.values(p.lus || {}).reduce((a, b) => a + b, 0);
    const date = m.date ? new Date(m.date).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }) : "";
    const piedPage = document.getElementById("pied");
    piedPage.replaceChildren();
    PO.ajouter(piedPage,
      PO.el("p", { texte: "Visite préparée " + (date ? "le " + date + " " : "") + "à partir de " + lus + " fichier" + (lus > 1 ? "s" : "") + " du projet, lus sans rien modifier." + (p.exclus ? " Fichiers de réglages secrets laissés de côté : " + p.exclus + "." : "") }),
      (p.illisibles || []).length ? PO.el("p", { texte: "Non lus : " + p.illisibles.join(", ") + "." }) : null,
      PO.el("p", { texte: "Relancez /pulse:overview pour relire le projet." }),
    );
  }

  // ------------------------------------------------------------------ rafraîchissement pendant la rédaction
  let debutRafraichir = 0;
  let minuterie = null;
  function rafraichir() {
    const etat = PO.donnees.meta.etat;
    document.getElementById("bandeau-redaction").hidden = etat !== "redaction";
    if (etat !== "redaction" || Date.now() - debutRafraichir > RAFRAICHIR_MAX_MS) {
      clearInterval(minuterie);
      minuterie = null;
      return;
    }
    if (!minuterie) minuterie = setInterval(relire, RAFRAICHIR_MS);
  }
  function relire() {
    const avant = JSON.stringify(window.PULSE_OVERVIEW || null);
    const s = document.createElement("script");
    s.src = "donnees/donnees.js?t=" + Date.now();
    s.onload = s.onerror = () => {
      s.remove();
      if (JSON.stringify(window.PULSE_OVERVIEW || null) !== avant) {
        PO.charger();
        PO.afficher();
        PO.annoncer("La visite a été mise à jour");
      }
      rafraichir();
    };
    document.head.appendChild(s);
  }
  PO.relire = relire;

  // ------------------------------------------------------------------ clavier
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") {
      if (!document.getElementById("sources").hidden) PO.fermerSources();
      else if (petitEcran() && !document.body.classList.contains("menu-replie")) PO.basculerMenu(false);
    }
    if (ev.target.closest && ev.target.closest("input, textarea, select")) return;
    if (ev.key === "m" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) PO.basculerMenu();
    if (ev.key === "i" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const porteur = document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-id]");
      if (porteur) {
        ev.preventDefault();
        PO.ouvrirSources(porteur.dataset.id);
      }
    }
  });

  PO.demarrer = function () {
    PO.charger();
    debutRafraichir = Date.now();
    menuInitial();
    libellerTheme();
    document.getElementById("bouton-theme").addEventListener("click", PO.basculerTheme);
    document.getElementById("bouton-menu").addEventListener("click", () => PO.basculerMenu());
    document.getElementById("voile").addEventListener("click", () => PO.basculerMenu(false));
    document.getElementById("menu").addEventListener("click", (ev) => {
      if (ev.target.closest("a") && petitEcran()) PO.basculerMenu(false);
    });
    matchMedia("(max-width: 960px)").addEventListener("change", menuInitial);
    window.addEventListener("hashchange", PO.afficher);
    if (!location.hash && PO.donnees.meta.ouvrir && PO.element(PO.donnees.meta.ouvrir)) history.replaceState(null, "", PO.adresse("fiche", PO.donnees.meta.ouvrir));
    PO.afficher();
    rafraichir();
  };
})();
