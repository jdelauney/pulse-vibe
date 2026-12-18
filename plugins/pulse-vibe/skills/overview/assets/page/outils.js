// Pulse – outils de la barre du haut : recherche (Ctrl+K ou /) parmi les titres, noms métier, chemins de fichier,
// colonnes et adresses ; filtre par fonctionnalité, qui met en avant dans chaque vue et chaque schéma ce qui touche à
// une US (elle et ses éléments reliés, à deux pas au plus) et atténue le reste. Le filtre est gardé pour la session du
// navigateur ; l'adresse peut le donner (&us=US-002).
(function (PO) {
  "use strict";

  const MEMOIRE_FILTRE = "pulse-overview-filtre";
  const RESULTATS_MAX = 12;
  const PIVOTS = new Set(["application", "acteur", "groupe", "objet"]);
  const sansAccents = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // ------------------------------------------------------------------ filtre par fonctionnalité
  PO.filtre = null;

  /** Les identifiants reliés à une US à deux pas au plus, sans passer par les éléments qui relient tout. */
  function voisinage(usId) {
    const ids = new Set([usId]);
    let front = [usId];
    for (let pas = 0; pas < 2; pas++) {
      const suivant = [];
      for (const id of front) {
        for (const x of PO.lies(id)) {
          if (ids.has(x.id) || PIVOTS.has(x.type) || (x.type === "us" && x.id !== usId)) continue;
          ids.add(x.id);
          suivant.push(x.id);
        }
      }
      front = suivant;
    }
    return ids;
  }

  PO.choisirFiltre = function (usId) {
    PO.filtre = usId && PO.element(usId) ? { us: usId, ids: voisinage(usId) } : null;
    try {
      if (PO.filtre) sessionStorage.setItem(MEMOIRE_FILTRE, usId);
      else sessionStorage.removeItem(MEMOIRE_FILTRE);
    } catch (e) {
      // Stockage refusé : le filtre vaut pour cette page seulement.
    }
    document.body.classList.toggle("filtre-actif", Boolean(PO.filtre));
    const select = document.getElementById("filtre-us");
    if (select) select.value = PO.filtre ? usId : "";
    PO.marquer(document.getElementById("contenu"));
  };

  PO.marqueurs.push(function filtre(racine) {
    for (const n of racine.querySelectorAll("[data-id]")) {
      const id = n.getAttribute("data-id");
      const hors = Boolean(PO.filtre) && Boolean(PO.element(id)) && !PO.filtre.ids.has(id) && !PIVOTS.has(PO.element(id).type);
      n.classList.toggle("hors-filtre", hors);
    }
  });

  function remplirFiltre() {
    const select = document.getElementById("filtre-us");
    if (!select) return;
    const us = PO.usOrdonnees();
    select.replaceChildren(PO.el("option", { value: "", texte: "Toutes les fonctionnalités" }), ...us.map((u) => PO.el("option", { value: u.id, texte: PO.nomMetier ? PO.nomMetier(u) : u.titre })));
    select.hidden = !us.length;
    select.value = PO.filtre ? PO.filtre.us : "";
  }

  // ------------------------------------------------------------------ recherche
  let index = null;
  function construireIndex() {
    index = PO.donnees.inventaire.filter((e) => e.type !== "application" && e.type !== "etape").map((e) => {
      const d = e.details || {};
      const nom = PO.nomMetier ? PO.nomMetier(e) : e.titre;
      const autres = [e.titre, d.adresse, ...(e.sources || []).map((s) => s.chemin), ...(d.colonnes || []).map((c) => c.nom)].filter(Boolean);
      return { e, nom, principal: sansAccents(nom), autres: sansAccents(autres.join(" ")) };
    });
  }

  function chercher(texte) {
    const q = sansAccents(texte).trim();
    if (!q) return [];
    const mots = q.split(/\s+/);
    const res = [];
    for (const x of index) {
      const tous = x.principal + " " + x.autres;
      if (!mots.every((m) => tous.includes(m))) continue;
      const score = x.principal.startsWith(q) ? 0 : x.principal.includes(q) ? 1 : mots.every((m) => x.principal.includes(m)) ? 2 : 3;
      res.push({ ...x, score });
    }
    return res.sort((a, b) => a.score - b.score || a.nom.length - b.nom.length).slice(0, RESULTATS_MAX);
  }

  let choisi = 0;
  let resultats = [];
  let retour = null;

  PO.ouvrirRecherche = function () {
    if (!index) construireIndex();
    const boite = document.getElementById("recherche");
    retour = document.activeElement;
    const champ = PO.el("input", { type: "search", class: "recherche-champ", id: "recherche-champ", placeholder: "Un écran, une table, une fonctionnalité, un fichier…", "aria-label": "Rechercher", role: "combobox", "aria-expanded": "true", "aria-controls": "recherche-liste", autocomplete: "off" });
    const liste = PO.el("ul", { class: "recherche-resultats", id: "recherche-liste", role: "listbox", "aria-label": "Résultats" });
    boite.replaceChildren(PO.el("div", { class: "recherche-boite" }, champ, liste));
    const montrer = () => {
      resultats = chercher(champ.value);
      choisi = 0;
      liste.replaceChildren(...(champ.value.trim() && !resultats.length ? [PO.el("li", { class: "recherche-vide", role: "presentation", texte: "Rien ne correspond." })] : resultats.map((r, i) => PO.el("li", {
        id: "resultat-" + i, role: "option", "aria-selected": String(i === choisi), onclick: () => ouvrir(i), onmousemove: () => selectionner(i),
      }, PO.el("strong", { texte: r.nom }), r.e.titre !== r.nom ? PO.el("span", { class: "detail-resultat", texte: r.e.titre }) : null, PO.el("span", { class: "type-resultat", texte: PO.TYPES[r.e.type] || r.e.type })))));
      champ.setAttribute("aria-activedescendant", resultats.length ? "resultat-0" : "");
    };
    const selectionner = (i) => {
      choisi = i;
      for (const li of liste.querySelectorAll("[role=option]")) li.setAttribute("aria-selected", String(li.id === "resultat-" + i));
      champ.setAttribute("aria-activedescendant", "resultat-" + i);
      const li = document.getElementById("resultat-" + i);
      if (li) li.scrollIntoView({ block: "nearest" });
    };
    const ouvrir = (i) => {
      const r = resultats[i];
      if (!r) return;
      PO.fermerRecherche(false);
      location.hash = PO.adresse("fiche", r.e.id);
    };
    champ.addEventListener("input", montrer);
    champ.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowDown" && resultats.length) ev.preventDefault(), selectionner((choisi + 1) % resultats.length);
      else if (ev.key === "ArrowUp" && resultats.length) ev.preventDefault(), selectionner((choisi - 1 + resultats.length) % resultats.length);
      else if (ev.key === "Enter") ev.preventDefault(), ouvrir(choisi);
      else if (ev.key === "Escape") ev.preventDefault(), ev.stopPropagation(), PO.fermerRecherche(true);
    });
    boite.onclick = (ev) => {
      if (ev.target === boite) PO.fermerRecherche(true);
    };
    boite.hidden = false;
    champ.focus();
  };

  PO.fermerRecherche = function (rendreFocus) {
    const boite = document.getElementById("recherche");
    if (boite.hidden) return;
    boite.hidden = true;
    boite.replaceChildren();
    if (rendreFocus && retour && document.contains(retour)) retour.focus();
  };

  document.addEventListener("keydown", (ev) => {
    const ouverte = !document.getElementById("recherche").hidden;
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === "k" || ev.key === "K")) {
      ev.preventDefault();
      if (ouverte) PO.fermerRecherche(true);
      else PO.ouvrirRecherche();
      return;
    }
    if (ev.key === "/" && !ouverte && !(ev.target.closest && ev.target.closest("input, textarea, select"))) {
      ev.preventDefault();
      PO.ouvrirRecherche();
    }
  });

  // ------------------------------------------------------------------ aide des raccourcis (touche ?)
  const RACCOURCIS = [
    ["Dans la page", [["Ctrl K ou /", "Chercher un écran, une table, une fonctionnalité, un mot"], ["m", "Replier ou déplier le menu"], ["i", "D'où vient l'information de l'élément choisi"], ["?", "Cette aide"], ["Échap", "Fermer ce qui est ouvert"]]],
    ["Dans un schéma", [["Clic ou Entrée sur un cadre", "Sa fiche rapide : ce qui y mène, ce qui en découle, chemin vers un autre cadre"], ["Glisser, ou flèches", "Déplacer le schéma"], ["Molette, + et −", "Zoomer"], ["0", "Ajuster le schéma à sa place"], ["f", "Plein écran"], ["Échap", "Tout réafficher"]]],
    ["Dans l'atlas du code", [["Clic sur une partie", "La choisir : ses imports en couleur, le reste atténué"], ["Glisser (3D)", "Tourner"], ["Molette (3D)", "Zoomer"]]],
  ];
  PO.ouvrirAide = function () {
    let d = document.getElementById("aide-raccourcis");
    if (!d) {
      d = PO.el("dialog", { id: "aide-raccourcis", class: "aide-raccourcis", "aria-labelledby": "titre-aide" },
        PO.el("div", { class: "fiche-rapide-tete" }, PO.el("h2", { id: "titre-aide", texte: "Raccourcis clavier" }),
          PO.el("button", { type: "button", class: "bouton-discret", "aria-label": "Fermer l'aide", texte: "×", onclick: () => d.close() })),
        RACCOURCIS.map(([titre, lignes]) => [PO.el("h3", { texte: titre }), PO.el("dl", {}, lignes.map(([k, t]) => [PO.el("dt", {}, PO.el("kbd", { texte: k })), PO.el("dd", { texte: t })]))]));
      d.addEventListener("click", (ev) => ev.target === d && d.close());
      document.body.appendChild(d);
    }
    if (!d.open) d.showModal ? d.showModal() : d.setAttribute("open", "");
  };
  document.addEventListener("keydown", (ev) => {
    if (ev.key !== "?" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.target.closest && ev.target.closest("input, textarea, select")) return;
    ev.preventDefault();
    PO.ouvrirAide();
  });

  // ------------------------------------------------------------------ démarrage
  const demarrer = PO.demarrer;
  PO.demarrer = function () {
    document.getElementById("bouton-aide").addEventListener("click", PO.ouvrirAide);
    document.getElementById("bouton-recherche").addEventListener("click", PO.ouvrirRecherche);
    document.getElementById("filtre-us").addEventListener("change", (ev) => PO.choisirFiltre(ev.target.value));
    const charger = PO.charger;
    PO.charger = function () {
      const r = charger.apply(this, arguments);
      index = null;
      const us = PO.filtre && PO.filtre.us;
      PO.filtre = us && PO.element(us) ? { us, ids: voisinage(us) } : null;
      remplirFiltre();
      return r;
    };
    const parAdresse = new URLSearchParams(location.hash.replace(/^#/, "")).get("us");
    let garde = null;
    try {
      garde = sessionStorage.getItem(MEMOIRE_FILTRE);
    } catch (e) {
      garde = null;
    }
    const r = demarrer.apply(this, arguments);
    remplirFiltre();
    const us = parAdresse ? "us:" + parAdresse.replace(/^us:/, "") : garde;
    if (us) PO.choisirFiltre(us);
    return r;
  };
})(window.PulseOverview);
