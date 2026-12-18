// Pulse – vue Matrice des dépendances : un tableau des parties du code croisées. Ligne = la partie qui utilise,
// colonne = la partie utilisée, nombre = imports entre leurs fichiers ; plus la case est foncée, plus il y en a.
// Case cerclée d'orange : un sens que les règles d'architecture du projet laissent de côté (lu par le pack). Diagonale : imports à l'intérieur d'une partie.
// Clic sur une case : la liste des fichiers concernés. Modèle et couleurs partagés avec l'atlas (PO.atlas).
(function (PO) {
  "use strict";

  PO.enregistrer({
    id: "matrice",
    titre: "Matrice des dépendances",
    question: "Quelle partie utilise quelle autre, et combien de fois ?",
    menu: 14,
    disponible: () => PO.atlas.disponible(),
    rendre(main) {
      const A = PO.atlas;
      const m = A.modele();
      A.preparer(m);
      const parties = m.parties;
      const rang = new Map(parties.map((p, i) => [p.id, i]));
      const n = parties.length;
      // Imports fichier par fichier, comptés par paire de parties (avec la liste des fichiers pour le détail).
      const cases = new Map();
      for (const [i, j] of m.a.imports) {
        const k = m.fichiers[i].partie + "|" + m.fichiers[j].partie;
        if (!cases.has(k)) cases.set(k, []);
        cases.get(k).push([i, j]);
      }
      const max = Math.max(1, ...[...cases].filter(([k]) => k.split("|")[0] !== k.split("|")[1]).map(([, v]) => v.length));
      const contre = (a, b) => m.aVerifier.has(a.id + "|" + b.id);

      const detail = PO.el("section", { class: "matrice-detail", "aria-live": "polite" }, PO.el("p", { class: "aide", texte: "Cliquez une case pour voir les fichiers concernés." }));
      const montrer = (a, b) => {
        const liste = cases.get(a.id + "|" + b.id) || [];
        detail.replaceChildren();
        PO.ajouter(detail,
          PO.el("h2", { texte: (a === b ? "À l'intérieur de " + A.nom(a.id) : A.nom(a.id) + " utilise " + A.nom(b.id)) + " : " + A.pluriel(liste.length, "import", "imports") }),
          a !== b && contre(a, b) ? PO.el("p", { class: "aide matrice-alerte", texte: "À vérifier : les règles d'architecture du projet laissent ce sens de côté (" + [...m.aVerifier.get(a.id + "|" + b.id)].join(" ; ") + ")." }) : null,
          PO.el("ul", { class: "atlas-liste" }, liste.map(([i, j]) => PO.el("li", {}, PO.el("code", { texte: m.fichiers[i].chemin }), " → ", PO.el("code", { texte: m.fichiers[j].chemin })))));
      };

      const entete = (p) => PO.el("th", { scope: "col", class: "matrice-col", title: A.nom(p.id) + " · " + p.role.libelle }, PO.el("span", {}, A.puce(p.role), A.couper(A.nom(p.id), 26)));
      const table = PO.el("table", { class: "matrice" },
        PO.el("thead", {}, PO.el("tr", {}, PO.el("th", { scope: "col", class: "matrice-coin" }, PO.el("span", { texte: "La partie… ↓" }), PO.el("span", { texte: "…utilise →" })), parties.map(entete))),
        PO.el("tbody", {}, parties.map((a, r) => PO.el("tr", {},
          PO.el("th", { scope: "row", title: a.role.libelle }, A.puce(a.role), PO.el("span", { texte: A.couper(A.nom(a.id), 30) })),
          parties.map((b, c) => {
            const nb = (cases.get(a.id + "|" + b.id) || []).length;
            const diag = a === b;
            const cl = ["matrice-case", diag ? "diagonale" : "", !diag && nb && contre(a, b) ? "contre" : ""].filter(Boolean).join(" ");
            const aide = diag ? A.pluriel(nb, "import", "imports") + " à l'intérieur de " + A.nom(a.id) : A.nom(a.id) + " utilise " + A.nom(b.id) + " : " + A.pluriel(nb, "import", "imports") + (contre(a, b) && nb ? ", à vérifier" : "");
            return PO.el("td", { class: cl, "data-r": r, "data-c": c, style: diag ? null : "--force:" + (nb ? (0.18 + (0.82 * nb) / max).toFixed(2) : 0) },
              nb ? PO.el("button", { type: "button", "aria-label": aide, title: aide, texte: String(nb), onclick: () => montrer(a, b) }) : null);
          })))));
      // La ligne et la colonne survolées s'allument, pour suivre une case sans se perdre.
      const allumer = (r, c) => {
        for (const x of table.querySelectorAll(".ligne-active, .colonne-active")) x.classList.remove("ligne-active", "colonne-active");
        if (r === null) return;
        table.tBodies[0].rows[r].classList.add("ligne-active");
        table.tHead.rows[0].cells[Number(c) + 1].classList.add("colonne-active");
        for (const td of table.querySelectorAll('td[data-c="' + c + '"]')) td.classList.add("colonne-active");
      };
      table.addEventListener("mouseover", (ev) => {
        const td = ev.target.closest && ev.target.closest("td");
        allumer(td ? td.dataset.r : null, td ? td.dataset.c : null);
      });
      table.addEventListener("focusin", (ev) => {
        const td = ev.target.closest && ev.target.closest("td");
        if (td) allumer(td.dataset.r, td.dataset.c);
      });
      table.addEventListener("mouseleave", () => allumer(null));

      const paires = [...cases].filter(([k]) => k.split("|")[0] !== k.split("|")[1]).map(([k, v]) => [k.split("|"), v.length]).sort((x, y) => y[1] - x[1]);
      PO.ajouter(main,
        PO.el("h1", { texte: this.titre }),
        PO.el("p", { class: "question", texte: this.question }),
        PO.el("div", { class: "atlas-legende", role: "group", "aria-label": "Comment lire la matrice" },
          PO.el("ul", { class: "atlas-legende-formes" },
            PO.el("li", {}, PO.el("strong", { texte: "Ligne" }), PO.el("span", { class: "doux", texte: " · la partie qui utilise" })),
            PO.el("li", {}, PO.el("strong", { texte: "Colonne" }), PO.el("span", { class: "doux", texte: " · la partie utilisée" })),
            PO.el("li", {}, PO.el("strong", { texte: "Nombre" }), PO.el("span", { class: "doux", texte: " · les imports entre leurs fichiers ; plus la case est foncée, plus il y en a" })),
            PO.el("li", {}, PO.el("strong", { texte: "Case cerclée d'orange" }), PO.el("span", { class: "doux", texte: " · un sens que les règles d'architecture du projet laissent de côté (le métier qui utilise la base, par exemple) : à vérifier" })),
            PO.el("li", {}, PO.el("strong", { texte: "Diagonale grise" }), PO.el("span", { class: "doux", texte: " · les imports à l'intérieur d'une même partie" }))),
          A.legendeRoles(m)),
        PO.el("p", { class: "aide", texte: n + " parties : les lignes et les colonnes sont dans l'ordre de l'architecture, de l'adresse jusqu'au stockage, puis le code fourni par Pulse." }),
        PO.el("div", { class: "matrice-defile" }, table),
        detail,
        PO.lecture("La matrice en texte", PO.el("ul", {}, paires.map(([[a, b], nb]) => PO.el("li", { texte: A.nom(a) + " utilise " + A.nom(b) + " : " + A.pluriel(nb, "import", "imports") + (contre(m.parId.get(a), m.parId.get(b)) ? " (à vérifier)" : "") + "." })))));
      if (!rang.size) main.appendChild(PO.el("p", { class: "vide", texte: "Aucune partie de code lue." }));
    },
  });
})(window.PulseOverview);
