// Pulse – vue Dépendances et complexité : quelles parties du code ont le plus de liens, où les décisions se
// concentrent. Faits calculés par scripts/overview/graphe.js sur ce que lit le module de la pile (meta.code) :
//   groupes (un dossier de domaine) reliés par leurs imports, trait épaissi selon leur nombre ; 40 groupes au plus en
//   schéma, un tableau trié au-delà ; chaque groupe se déplie en fichiers ;
//   boucles d'imports, chacune suivie pas à pas (« Suivre la boucle ») ;
//   sens à vérifier : un import que l'architecture de la pile laisse de côté, sans gravité ;
//   complexité : les 10 fonctions les plus élevées au-dessus de 10 chemins, sans total.
// Le code fourni par Pulse (squelette, recettes) est replié.
(function (PO) {
  "use strict";

  const GROUPES_SCHEMA = 40;
  const LARGEUR = 210;

  const deps = () => ((PO.donnees.meta || {}).code || {}).dependances || null;
  const complexite = () => ((PO.donnees.meta || {}).code || {}).complexite || [];
  const ici = (chemin, ligne) => PO.el("code", { texte: chemin + (ligne ? " · ligne " + ligne : "") });
  const nomFichier = (f) => f.split("/").pop();

  /** Le nom d'un groupe en mots : « src/features/factures » → « factures (affichage et actions) ». */
  function nomGroupe(id) {
    const p = id.split("/");
    const roles = { core: "métier", db: "stockage", features: "écrans et actions", adapters: "service" };
    if (p[0] === "src" && roles[p[1]] && p[2]) return p[2] + " (" + roles[p[1]] + ")";
    if (id === "app") return "pages (app)";
    return id;
  }
  PO.nomGroupe = nomGroupe;

  function schema(groupes, liens) {
    const { disposer, couper } = window.PulseDisposition;
    const ids = new Set(groupes.map((g) => g.id));
    const garde = liens.filter((l) => ids.has(l.de) && ids.has(l.vers));
    const max = Math.max(1, ...garde.map((l) => l.nombre));
    const dispo = disposer(groupes.map((g) => ({ id: g.id, largeur: LARGEUR, hauteur: 52 })), garde, { ecartX: 28, ecartY: 60 });
    const svg = PO.svg("svg", { class: "diagramme", width: dispo.largeur, height: dispo.hauteur, viewBox: "0 0 " + dispo.largeur + " " + dispo.hauteur, role: "group", "aria-label": "Schéma : les parties du code et leurs imports" },
      dispo.traces.map((tr) => {
        const l = garde.find((x) => x.de === tr.de && x.vers === tr.vers);
        return PO.svg("polyline", { class: "trait trait-dependance", style: "stroke-width:" + (1 + Math.round((3 * (l ? l.nombre : 1)) / max)), points: tr.points.map((p) => p.join(",")).join(" ") });
      }),
      groupes.map((g) => {
        const p = dispo.positions[g.id];
        const ouvrir = () => {
          const d = document.getElementById("groupe-" + g.id.replace(/[^a-z0-9]/gi, "-"));
          if (d) (d.open = true), d.scrollIntoView({ block: "nearest" }), d.querySelector("summary").focus();
        };
        return PO.svg("g", { class: "noeud noeud-groupe", tabindex: "0", role: "button", "aria-label": "Partie " + nomGroupe(g.id) + ", " + g.fichiers.length + " fichiers", transform: "translate(" + p.x + "," + p.y + ")",
          onclick: ouvrir, onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ouvrir(); } } },
          PO.svg("rect", { width: p.largeur, height: p.hauteur, rx: 8 }),
          PO.svg("text", { class: "titre-table", x: 12, y: 22, texte: couper(nomGroupe(g.id), 28, 1)[0] }),
          PO.svg("text", { class: "colonne", x: 12, y: 42, texte: g.fichiers.length + (g.fichiers.length > 1 ? " fichiers" : " fichier") }));
      }));
    return PO.el("div", { class: "cadre-diagramme" }, svg);
  }

  function tableau(groupes, d) {
    const entrants = (id) => d.liens.filter((l) => l.vers === id).reduce((n, l) => n + l.nombre, 0);
    const sortants = (id) => d.liens.filter((l) => l.de === id).reduce((n, l) => n + l.nombre, 0);
    const enBoucle = (g) => d.boucles.filter((b) => b.fichiers.some((f) => g.fichiers.includes(f))).length;
    const lignes = groupes.map((g) => ({ g, e: entrants(g.id), s: sortants(g.id), b: enBoucle(g) })).sort((a, b) => b.e + b.s - (a.e + a.s) || a.g.id.localeCompare(b.g.id));
    return PO.el("table", { class: "tableau" },
      PO.el("caption", { texte: "Les parties du code, des plus reliées aux moins reliées" }),
      PO.el("thead", {}, PO.el("tr", {}, ["Partie", "Imports reçus", "Imports faits", "Boucles"].map((t) => PO.el("th", { scope: "col", texte: t })))),
      PO.el("tbody", {}, lignes.map((l) => PO.el("tr", {}, PO.el("th", { scope: "row", texte: nomGroupe(l.g.id) }), PO.el("td", { texte: String(l.e) }), PO.el("td", { texte: String(l.s) }), PO.el("td", { texte: String(l.b) })))));
  }

  /** Les groupes dépliables : leurs fichiers et les parties qu'ils importent. */
  function deplier(groupes, d) {
    return PO.el("div", { class: "groupes" }, groupes.map((g) => {
      const vers = d.liens.filter((l) => l.de === g.id).sort((a, b) => b.nombre - a.nombre);
      return PO.el("details", { class: "replie", id: "groupe-" + g.id.replace(/[^a-z0-9]/gi, "-") },
        PO.el("summary", { texte: nomGroupe(g.id) + " · " + g.fichiers.length + (g.fichiers.length > 1 ? " fichiers" : " fichier") }),
        vers.length ? PO.el("p", { texte: "Importe : " + vers.map((l) => nomGroupe(l.vers) + " (" + l.nombre + ")").join(", ") + "." }) : PO.el("p", { texte: "N'importe aucune autre partie." }),
        PO.el("ul", { class: "liste-fichiers" }, g.fichiers.map((f) => PO.el("li", {}, PO.el("code", { texte: f })))));
    }));
  }

  /** Une boucle et son pas à pas : chaque étape surligne un import et donne sa ligne. */
  function boucle(b, n) {
    let rang = -1;
    const etapes = b.etapes.map((e, i) => PO.el("li", { class: "etape-boucle", "data-rang": String(i) },
      PO.el("code", { texte: nomFichier(e.de) }), " importe ", PO.el("code", { texte: nomFichier(e.vers) }), " (", ici(e.de, e.ligne), ")"));
    const etat = PO.el("p", { class: "etat-boucle", "aria-live": "polite" });
    const montrer = (r) => {
      rang = Math.max(0, Math.min(etapes.length - 1, r));
      etapes.forEach((el, i) => el.classList.toggle("surligne", i === rang));
      etat.textContent = "Étape " + (rang + 1) + " sur " + etapes.length + " : " + nomFichier(b.etapes[rang].de) + " importe " + nomFichier(b.etapes[rang].vers) + (b.etapes[rang].ligne ? ", ligne " + b.etapes[rang].ligne : "") + (rang === etapes.length - 1 ? ". La boucle revient à son point de départ." : ".");
      precedent.disabled = rang === 0;
      suivant.disabled = rang === etapes.length - 1;
    };
    const precedent = PO.el("button", { type: "button", hidden: true, onclick: () => montrer(rang - 1), texte: "Précédent" });
    const suivant = PO.el("button", { type: "button", hidden: true, onclick: () => montrer(rang + 1), texte: "Suivant" });
    const suivre = PO.el("button", { type: "button", class: "bouton-principal", texte: "Suivre la boucle", onclick: () => {
      precedent.hidden = false;
      suivant.hidden = false;
      suivre.hidden = true;
      montrer(0);
      suivant.focus();
    } });
    return PO.el("li", { class: "boucle" },
      PO.el("p", {}, PO.el("strong", { texte: "Boucle " + n }), " : " + b.fichiers.length + " fichiers s'importent l'un l'autre en cercle."),
      PO.el("ol", { class: "etapes-boucle" }, etapes),
      PO.el("div", { class: "visite-boutons" }, suivre, precedent, suivant), etat);
  }

  function lectureTexte(groupes, d) {
    return PO.el("div", {},
      PO.el("ul", {}, groupes.map((g) => {
        const vers = d.liens.filter((l) => l.de === g.id);
        return PO.el("li", { texte: nomGroupe(g.id) + " (" + g.fichiers.length + " fichiers)" + (vers.length ? " importe " + vers.map((l) => nomGroupe(l.vers) + " (" + l.nombre + " imports)").join(", ") : " n'importe aucune autre partie") + "." });
      })),
      d.boucles.length ? PO.el("p", { texte: d.boucles.length + " boucle" + (d.boucles.length > 1 ? "s" : "") + " : " + d.boucles.map((b) => b.etapes.map((e) => nomFichier(e.de)).join(" → ") + " → " + nomFichier(b.etapes[0].de)).join(" ; ") + "." }) : PO.el("p", { texte: "Aucune boucle d'imports." }));
  }

  PO.enregistrer({
    id: "dependances",
    titre: "Dépendances et complexité",
    question: "Quelles parties du code ont le plus de liens, et où les décisions se concentrent-elles ?",
    menu: 12,
    disponible: () => (deps() && deps().groupes.length ? true : "Aucun import relevé dans le code lu : cette vue s'appuie sur le module de votre pile, qui lit le code de l'application."),
    rendre(main) {
      const d = Object.assign({ groupes: [], liens: [], boucles: [], sens: [] }, deps());
      PO.ajouter(main, PO.el("h1", { texte: "Les liens dans le code" }), PO.el("p", { class: "question", texte: this.question }),
        PO.el("p", { class: "aide", texte: "Chaque cadre est une partie du code (un dossier), avec le nombre de ses fichiers. Un trait va d'une partie vers une partie qu'elle utilise ; plus il est épais, plus les liens sont nombreux. Entrée sur un cadre ouvre la liste de ses fichiers." }));
      const propres = d.groupes.filter((g) => !g.fourni);
      const fournis = d.groupes.filter((g) => g.fourni);
      if (propres.length <= GROUPES_SCHEMA) PO.ajouter(main, schema(propres, d.liens));
      else PO.ajouter(main, tableau(propres, d));
      PO.ajouter(main, PO.lecture("Les liens dans le code", lectureTexte(propres, d)), deplier(propres, d));
      if (fournis.length) {
        PO.ajouter(main, PO.el("details", { class: "replie" },
          PO.el("summary", { texte: "Code fourni par Pulse (" + fournis.length + (fournis.length > 1 ? " parties)" : " partie)") }),
          PO.el("p", { class: "aide", texte: "Ces parties viennent du squelette ou des recettes de Pulse : elles servent à toutes les applications." }),
          deplier(fournis, d)));
      }

      PO.ajouter(main, PO.el("h2", { texte: "Boucles d'imports" }));
      if (d.boucles.length) {
        PO.ajouter(main, PO.el("p", { class: "aide", texte: "Dans une boucle, chaque fichier dépend du suivant, et le dernier du premier : on ne peut pas en changer un sans regarder les autres. « Suivre la boucle » la parcourt pas à pas." }),
          PO.el("ol", { class: "liste-boucles" }, d.boucles.map((b, i) => boucle(b, i + 1))));
      } else PO.ajouter(main, PO.el("p", { texte: "Aucune boucle : aucun fichier ne revient, par ses imports, à son point de départ." }));

      PO.ajouter(main, PO.el("h2", { texte: "À vérifier : le sens des liens" }));
      if (d.sens.length) {
        PO.ajouter(main, PO.el("p", { class: "aide", texte: "L'architecture de votre pile dit quelles parties peuvent en utiliser d'autres. Ces liens vont dans un sens qu'elle laisse de côté : à vérifier, ce n'est pas forcément une erreur." }),
          PO.el("ul", { class: "liste-elements" }, d.sens.map((s) => PO.el("li", { class: "niveau-a-confirmer" },
            ici(s.de, s.ligne), " utilise ", PO.el("code", { texte: s.vers }), " ; d'après l'architecture, " + s.regle + ". ", PO.el("span", { class: "pastille pastille-a-confirmer", texte: "à vérifier" })))));
      } else PO.ajouter(main, PO.el("p", { texte: "Tous les liens relevés vont dans le sens prévu par l'architecture de votre pile." }));

      PO.ajouter(main, PO.el("h2", { texte: "Complexité" }),
        PO.el("p", { class: "aide", texte: "La complexité d'une fonction compte ses chemins possibles : 1, plus un pour chaque décision (si, sinon si, chaque cas d'un choix, même vide, chaque boucle, chaque « et » ou « ou » d'une condition). Au-delà de 10 chemins, une fonction devient difficile à tester entièrement." }));
      const cx = complexite();
      if (cx.length) {
        PO.ajouter(main, PO.el("ol", { class: "liste-elements" }, cx.map((c) => PO.el("li", {},
          PO.el("strong", { texte: c.nom }), " : " + c.valeur + " chemins possibles, dans ", ici(c.chemin, c.ligne), "."))));
      } else PO.ajouter(main, PO.el("p", { texte: "Aucune fonction ne dépasse 10 chemins possibles." }));
    },
  });
})(window.PulseOverview);
