// Pulse – notes personnelles et version imprimable de la visite.
// Notes : une par élément, gardées dans ce navigateur seulement (localStorage, clé propre à l'application) ; une pastille
// ✎ marque l'élément dans les vues ; la vue « Mes notes » les rassemble et les copie en texte simple.
// Livret : l'accueil, la carte, chaque fonctionnalité (fiche et processus), la base de données, ce qui est vérifié et
// les écarts, à la suite, pour imprimer la visite (feuille de style d'impression dans overview.css).
(function (PO) {
  "use strict";

  const cle = () => "pulse-overview-notes:" + PO.titreApplication();
  PO.notes = function () {
    try {
      return JSON.parse(localStorage.getItem(cle()) || "{}");
    } catch (e) {
      return {};
    }
  };
  PO.ecrireNote = function (id, texte) {
    const notes = PO.notes();
    if (String(texte || "").trim()) notes[id] = { texte: String(texte), date: new Date().toISOString() };
    else delete notes[id];
    try {
      localStorage.setItem(cle(), JSON.stringify(notes));
      return true;
    } catch (e) {
      return false;
    }
  };

  /** Le bloc « Ma note » d'un élément : un bouton, puis la zone de texte, gardée à chaque frappe. */
  PO.blocNote = function (id) {
    const note = PO.notes()[id];
    const zone = PO.el("textarea", { class: "zone-note", id: "note-" + id.replace(/[^a-z0-9]/gi, "-"), rows: "3", placeholder: "Une question à poser, une idée, un doute…" });
    zone.value = note ? note.texte : "";
    const etat = PO.el("p", { class: "aide etat-note", "aria-live": "polite" });
    zone.addEventListener("input", () => {
      etat.textContent = PO.ecrireNote(id, zone.value) ? "Note gardée dans ce navigateur." : "Ce navigateur refuse de garder la note.";
    });
    const corps = PO.el("div", { class: "corps-note", hidden: !note }, PO.el("label", { for: zone.id, texte: "Ma note (visible de vous seul, dans ce navigateur)" }), zone, etat);
    const bouton = PO.el("button", { type: "button", class: "bouton bouton-note", "aria-expanded": String(Boolean(note)), "aria-controls": zone.id, texte: note ? "Ma note" : "Ajouter une note",
      onclick: () => {
        corps.hidden = !corps.hidden;
        bouton.setAttribute("aria-expanded", String(!corps.hidden));
        if (!corps.hidden) zone.focus();
      } });
    return PO.el("div", { class: "bloc-note" }, bouton, corps);
  };

  PO.marqueurs.push(function notes(racine) {
    const n = PO.notes();
    if (!Object.keys(n).length) return;
    for (const x of racine.querySelectorAll("[data-id]")) {
      if (x instanceof SVGElement || !n[x.getAttribute("data-id")] || x.querySelector(":scope > .pastille-note")) continue;
      (x.tagName === "TR" ? x.lastElementChild : x).append(" ", PO.el("span", { class: "pastille-note", title: "Vous avez une note sur cet élément", "aria-label": "note", texte: "✎" }));
    }
  });

  PO.enregistrer({
    id: "notes",
    titre: "Mes notes",
    question: "Qu'avez-vous noté pendant la visite ?",
    menu: 18,
    rendre(main) {
      const notes = Object.entries(PO.notes()).map(([id, n]) => ({ id, e: PO.element(id), ...n })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      PO.ajouter(main, PO.el("h1", { texte: "Mes notes" }), PO.el("p", { class: "question", texte: this.question }));
      if (!notes.length) {
        PO.ajouter(main, PO.el("p", { class: "vide", texte: "Aucune note pour l'instant. Sur la fiche d'un élément, « Ajouter une note » en garde une dans ce navigateur." }));
        return;
      }
      const texte = notes.map((n) => "- " + (n.e ? n.e.titre + " (" + (PO.TYPES[n.e.type] || n.e.type) + ")" : n.id) + " : " + n.texte.replace(/\s+/g, " ").trim()).join("\n");
      const etat = PO.el("p", { class: "aide", "aria-live": "polite" });
      PO.ajouter(main,
        PO.el("p", {}, PO.el("button", { type: "button", class: "bouton-principal", id: "copier-notes", texte: "Copier toutes les notes",
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(texte);
              etat.textContent = "Notes copiées : collez-les où vous voulez.";
            } catch (e) {
              const z = main.querySelector(".texte-notes");
              z.hidden = false;
              z.select();
              etat.textContent = "Le navigateur refuse la copie automatique : le texte est sélectionné, faites Ctrl+C.";
            }
          } })),
        etat,
        PO.el("textarea", { class: "texte-notes", readonly: true, hidden: true, rows: "6", "aria-label": "Toutes les notes en texte", texte }),
        PO.el("ul", { class: "liste-elements" }, notes.map((n) => PO.el("li", { "data-id": n.e ? n.id : null },
          n.e ? PO.lien(n.e.titre, "fiche", n.id) : PO.el("span", { texte: n.id + " (n'existe plus dans le projet)" }),
          PO.el("p", { class: "texte-note", texte: n.texte })))));
    },
  });

  /** Imprime sur fond clair : en thème sombre, les schémas sont redessinés en clair le temps de l'impression. */
  async function imprimer() {
    const sombre = document.documentElement.dataset.theme !== "clair";
    if (sombre) await PO.basculerTheme();
    window.print();
    if (sombre) await PO.basculerTheme();
  }

  PO.enregistrer({
    id: "livret",
    titre: "Version imprimable",
    question: "Toute la visite à la suite, pour l'imprimer ou l'enregistrer en PDF.",
    menu: 19,
    rendre(main) {
      PO.ajouter(main, PO.el("h1", { texte: "Visite de " + PO.titreApplication() }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "actions-livret" }, PO.el("button", { type: "button", class: "bouton-principal", texte: "Imprimer ou enregistrer en PDF", onclick: imprimer })));
      const section = (vueId, element) => {
        const v = PO.vue(vueId);
        if (!v || (v.disponible && v.disponible(PO) !== true)) return;
        const s = PO.el("section", { class: "section-livret", "data-vue": vueId });
        try {
          v.rendre(s, PO, element);
        } catch (e) {
          return;
        }
        PO.ajouter(main, s);
      };
      section("accueil");
      section("carte");
      for (const us of PO.usOrdonnees()) {
        section("fiche", us.id);
        section("processus", us.id);
      }
      section("donnees");
      section("verifie");
      section("ecarts");
      // Le livret ne garde que le contenu : choix latéraux, boutons et barres d'outils sont pour l'écran.
      for (const n of main.querySelectorAll(".section-livret .choix-lateral, .section-livret .actions-accueil, .section-livret .bloc-note, .section-livret .questions, .section-livret .grille-vues, .section-livret .liens-vues")) n.remove();
      for (const h of main.querySelectorAll(".section-livret[data-vue=accueil] h2")) if (h.textContent === "Les vues") h.remove();
    },
  });
})(window.PulseOverview);
