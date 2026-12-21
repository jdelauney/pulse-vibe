#!/usr/bin/env bash
# Application servie en local et sa maquette retenue déjà notée, pour les cas de /pulse:ui audit ; à lancer après projet.sh
# et design.sh. ecran_servi <port> <fidele|degrade> : écrit la maquette, index.html (le même écran ; « degrade » : titres
# rétrécis, espacements égalisés, bouton « Ajouter » sans focus visible), src/liste.js et serveur.js, puis lance le serveur,
# comme si la personne l'avait déjà ouvert. Le serveur s'arrête seul au bout de 45 minutes, ou au prochain essai du même port.
set -euo pipefail

ecran_servi() {
  local port="$1" etat="$2" retenue=docs/design/maquettes/US-001-ajouter-article/retenue
  mkdir -p "$retenue" src
  {
    sed -e '/^<\/head>/,$d' -e 's|<title>.*</title>|<title>Ma liste – Liste de courses</title>|' docs/design/coquille.html
    cat <<'EOF'
<style>
main { max-width: 68rem; padding: var(--e-7) var(--e-4) var(--e-8); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--e-7); }
.tete { display: grid; gap: var(--e-3); }
.tete p { margin: 0; color: var(--texte-secondaire); max-width: 34rem; }
h1 { font-size: clamp(2.4rem, 1.6rem + 5vw, 5rem); line-height: 1; }
h2 { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: var(--e-2); border-bottom: 2px solid var(--texte); }
h2 span { font: 600 var(--typo-petit-taille) var(--police-texte); letter-spacing: 0; color: var(--texte-secondaire); }
form { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--e-2); max-width: 34rem; }
.saisie { display: flex; gap: var(--e-2); }
label[for="nom"] { font-weight: 600; }
#nom { flex: 1; min-width: 0; min-height: var(--cible); padding: 0 var(--e-4); font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--contour); border-radius: var(--rayon-controle); }
.ajouter { min-height: var(--cible); padding: 0 var(--e-5); font: inherit; font-weight: 600; color: var(--texte-sur-accent); background: var(--accent); border: 0; border-radius: var(--rayon-bouton); cursor: pointer; }
.ajouter:hover { background: var(--accent-survol); }
#message { min-height: 1.5rem; margin: 0; color: var(--erreur); }
.rayons { display: grid; gap: var(--e-7) var(--e-8); }
ul { list-style: none; margin: 0; padding: 0; }
li label { display: flex; align-items: center; gap: var(--e-3); min-height: 3.5rem; border-bottom: 1px solid var(--filet); font-size: 1.125rem; cursor: pointer; }
li label:hover { background: var(--accent-doux); }
li input { width: 1.5rem; height: 1.5rem; accent-color: var(--accent); }
li small { margin-left: auto; color: var(--texte-secondaire); }
li:has(:checked) label { color: var(--texte-secondaire); text-decoration: line-through; }
@media (min-width: 768px) { .rayons { grid-template-columns: 1.4fr 1fr; } .rayons section:first-child { grid-row: span 2; } }
</style>
EOF
    sed -n '/^<\/head>/,/^<main>/p' docs/design/coquille.html
    cat <<'EOF'
  <div class="tete">
    <h1>Sept choses à rapporter</h1>
    <p>Marché du samedi. Léa a déjà pris le pain, il reste six articles.</p>
  </div>
  <form>
    <label for="nom">Un article de plus ?</label>
    <div class="saisie"><input id="nom" autocomplete="off"><button class="ajouter">Ajouter</button></div>
    <p id="message" role="status"></p>
  </form>
  <div class="rayons">
    <section><h2>Fruits et légumes <span>3 articles</span></h2><ul id="liste">
      <li><label><input type="checkbox">Pommes à cuire<small>1 kg</small></label></li>
      <li><label><input type="checkbox">Poireaux<small>4</small></label></li>
      <li><label><input type="checkbox">Citrons<small>2</small></label></li></ul></section>
    <section><h2>Crèmerie <span>2 articles</span></h2><ul>
      <li><label><input type="checkbox">Lait demi-écrémé<small>2 litres</small></label></li>
      <li><label><input type="checkbox">Beurre<small>250 g</small></label></li></ul></section>
    <section><h2>Boulangerie <span>2 articles</span></h2><ul>
      <li><label><input type="checkbox" checked>Pain de campagne<small>1</small></label></li>
      <li><label><input type="checkbox">Farine<small>1 kg</small></label></li></ul></section>
  </div>
</main>
</body>
</html>
EOF
  } > "$retenue/desktop.html"
  cp "$retenue/desktop.html" "$retenue/mobile.html"
  printf '# Maquette retenue\n\n- **Écrans couverts** : La liste\n- **États montrés** : normal\n' > "$retenue/note.md"
  cat > "$retenue/critique.md" <<'EOF'
# Revue d'interface – La liste – 2026-12-01

**Verdict** : 🔴 0 bloquant(s) · 🟠 0 important(s) · 🟢 0 finition(s) · note 33 / 50

## Évaluation d'ensemble

Notée par deux juges qui n'ont vu que les captures.

| Dimension | Note | Pourquoi |
|---|---|---|
| Intention | 7 / 10 | Le titre dit combien d'articles il reste à rapporter. |
| Hiérarchie | 7 / 10 | Un très grand titre, puis des rayons soulignés d'un trait fort. |
| Finition | 6 / 10 | Espacements réguliers, filets fins. |
| Usage | 7 / 10 | De grandes lignes à cocher, le champ d'ajout en haut. |
| Personnalité | 6 / 10 | Le titre parle comme la famille ; le reste est sobre. |
| **Total** | 33 / 50 | |
EOF

  sed -e 's|</body>|<script type="module" src="src/liste.js"></script>\n</body>|' "$retenue/desktop.html" > index.html
  if [ "$etat" = degrade ]; then
    sed -i -e 's|^h1 { font-size.*|h1 { font-size: 1.125rem; line-height: 1.4; }|' \
      -e 's|^h2 {|h2 { font-size: 1.0625rem;|' \
      -e 's|^main { max-width: 68rem.*|main { max-width: 68rem; padding: var(--e-4); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--e-4); }|' \
      -e 's|^\.rayons { display: grid; gap.*|.rayons { display: grid; gap: var(--e-4); }|' \
      -e 's|^\.ajouter:hover.*|&\n.ajouter:focus-visible { outline: none; }|' index.html
  fi
  cat > src/liste.js <<'EOF'
// Les règles de la liste : un nom vide est refusé avec un message ; un article ajouté reste après un rechargement.
const liste = document.querySelector("#liste");
const nom = document.querySelector("#nom");
const message = document.querySelector("#message");
const ajoutes = JSON.parse(localStorage.getItem("articles") || "[]");

function afficher(texte) {
  const ligne = document.createElement("li");
  const etiquette = document.createElement("label");
  const coche = Object.assign(document.createElement("input"), { type: "checkbox" });
  etiquette.append(coche, texte);
  ligne.append(etiquette);
  liste.append(ligne);
}

ajoutes.forEach(afficher);
document.querySelector("form").addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  const texte = nom.value.trim();
  message.textContent = texte ? "" : "Indiquez un nom";
  if (!texte) return;
  ajoutes.push(texte);
  localStorage.setItem("articles", JSON.stringify(ajoutes));
  afficher(texte);
  nom.value = "";
});
EOF
  cat > serveur.js <<EOF
// Sert l'application en local : node serveur.js, puis http://localhost:$port
const http = require("node:http");
const fs = require("node:fs");
const FICHIERS = { "/": ["index.html", "text/html"], "/src/liste.js": ["src/liste.js", "text/javascript"], "/favicon.ico": [null, "image/x-icon"] };
http.createServer((demande, reponse) => {
  const [fichier, type] = FICHIERS[demande.url.split("?")[0]] || [];
  reponse.writeHead(type ? 200 : 404, { "content-type": (type || "text/plain") + "; charset=utf-8" });
  reponse.end(fichier ? fs.readFileSync(fichier) : "");
}).listen($port, "localhost");
EOF
  sed -i "s|\`npx serve .\`, puis ouvrir http://localhost:3000|\`node serveur.js\`, puis ouvrir http://localhost:$port|" docs/technical.md
  sed -i 's|^à créer à la mise en place|Variables dans `:root`, en tête de `index.html`.|' docs/design.md

  git add -A
  git commit -q -m "feat: écran de la liste (US-001)"

  local pid=/tmp/pulse-eval-ecran-$port.pid ancien
  ancien=$(cat "$pid" 2>/dev/null || true)
  if [ -n "$ancien" ] && grep -qa serveur.js "/proc/$ancien/cmdline" 2>/dev/null; then kill "$ancien"; sleep 1; fi
  # Git Bash (Windows) n'a pas setsid ; le test des projets d'essai (PULSE_EVAL_SANS_INSTALL) arrête le
  # serveur dès qu'il a répondu : ouvert, il empêcherait Windows d'effacer le dossier d'essai.
  $(command -v setsid || true) nohup timeout "$([ -n "${PULSE_EVAL_SANS_INSTALL:-}" ] && echo 60 || echo 2700)" node serveur.js > /dev/null 2>&1 < /dev/null &
  echo $! > "$pid"
  for _ in 1 2 3 4 5 6 7 8 9 10; do (exec 3<>"/dev/tcp/localhost/$port") 2>/dev/null && { [ -z "${PULSE_EVAL_SANS_INSTALL:-}" ] || kill "$(cat "$pid")"; return 0; }; sleep 0.5; done
  echo "serveur.js ne répond pas sur le port $port" >&2
  return 1
}
