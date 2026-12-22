// Pulse – le code d'un fichier sans ses commentaires ni ses chaînes, pour le lecteur commun de la visite.
//
// nettoyer(texte, langage) → { code, chaines, ligneDe } :
//   code    : le texte de même longueur, commentaires et contenu des chaînes remplacés par des espaces (sauts de ligne
//             gardés) : une expression cherchée dans « code » ne tombe jamais dans un commentaire ni dans une chaîne ;
//   chaines : [{ valeur, debut, ligne }], chaque chaîne du code (sans ses délimiteurs) ;
//   ligneDe(position) → numéro de ligne (à partir de 1).
// Vue, Svelte, Astro : seul le script compte (balises <script> et en-tête « --- » d'Astro), le reste est effacé.
// HTML : seuls les commentaires sont effacés.
"use strict";

const PLUSIEURS_LIGNES = new Set(["rust", "shell", "ruby", "php", "elixir", "powershell", "sql", "groovy"]);

/** Les débuts de ligne d'un texte, pour retrouver la ligne d'une position. */
function lignes(texte) {
  const debuts = [0];
  for (let i = 0; i < texte.length; i++) if (texte.charCodeAt(i) === 10) debuts.push(i + 1);
  return (pos) => {
    let bas = 0;
    let haut = debuts.length - 1;
    while (bas < haut) {
      const m = (bas + haut + 1) >> 1;
      if (debuts[m] <= pos) bas = m;
      else haut = m - 1;
    }
    return bas + 1;
  };
}

const effacer = (s) => s.replace(/[^\n]/g, " ");

/** Vue, Svelte, Astro : le texte où seul le script reste. */
function seulementLeScript(texte, langage) {
  const zones = [];
  for (const m of texte.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) zones.push([m.index + m[0].indexOf(">") + 1, m.index + m[0].length - "</script>".length]);
  if (langage.id === "astro") {
    const m = /^\s*---\r?\n([\s\S]*?)\r?\n---/.exec(texte);
    if (m) zones.push([m.index + m[0].indexOf("\n") + 1, m.index + m[0].lastIndexOf("---")]);
  }
  let res = "";
  let pos = 0;
  for (const [a, b] of zones.sort((x, y) => x[0] - y[0])) {
    if (a < pos) continue;
    res += effacer(texte.slice(pos, a)) + texte.slice(a, b);
    pos = b;
  }
  return res + effacer(texte.slice(pos));
}

/** La fin (exclue) d'une chaîne Rust brute r#"…"# ouverte en i, ou -1. */
function finBrute(texte, i) {
  const m = /^r(#*)"/.exec(texte.slice(i, i + 20));
  if (!m) return -1;
  const fin = texte.indexOf(`"${m[1]}`, i + m[0].length);
  return fin < 0 ? texte.length : fin + 1 + m[1].length;
}

function nettoyer(texteBrut, langage) {
  const texte = langage.script ? seulementLeScript(texteBrut, langage) : texteBrut;
  const ligneDe = lignes(texteBrut);
  const chaines = [];
  if (langage.balisage) {
    let code = texte;
    for (const [o, f] of langage.bloc) code = code.replace(new RegExp(`${o.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[\\s\\S]*?${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "g"), effacer);
    return { code, chaines, ligneDe };
  }
  const plusieurs = PLUSIEURS_LIGNES.has(langage.id);
  const morceaux = [];
  let garde = 0;
  const couper = (debut, fin) => {
    morceaux.push(texte.slice(garde, debut), effacer(texte.slice(debut, fin)));
    garde = fin;
  };
  const n = texte.length;
  let i = 0;
  while (i < n) {
    const c = texte[i];
    // Commentaire de ligne.
    const ligne = langage.ligne.find((m) => texte.startsWith(m, i));
    if (ligne && !(ligne === "#" && langage.id === "php" && texte[i + 1] === "[")) {
      let fin = texte.indexOf("\n", i);
      if (fin < 0) fin = n;
      couper(i, fin);
      i = fin;
      continue;
    }
    // Commentaire de bloc (imbriqué en Rust, Swift, Kotlin…).
    const bloc = langage.bloc.find(([o]) => texte.startsWith(o, i));
    if (bloc) {
      const [o, f] = bloc;
      let profondeur = 1;
      let j = i + o.length;
      while (j < n && profondeur > 0) {
        if (langage.imbrique && texte.startsWith(o, j)) (profondeur++, (j += o.length));
        else if (texte.startsWith(f, j)) (profondeur--, (j += f.length));
        else j++;
      }
      couper(i, j);
      i = j;
      continue;
    }
    // Chaîne brute de Rust : r"…", r#"…"#.
    if (langage.brut && c === "r" && (texte[i + 1] === '"' || texte[i + 1] === "#") && !/[A-Za-z0-9_]/.test(texte[i - 1] || "")) {
      const fin = finBrute(texte, i);
      if (fin > 0) {
        const ouvre = texte.indexOf('"', i) + 1;
        chaines.push({ valeur: texte.slice(ouvre, Math.max(ouvre, texte.lastIndexOf('"', fin - 1))), debut: i, ligne: ligneDe(i) });
        couper(ouvre, Math.max(ouvre, fin - 1));
        i = fin;
        continue;
      }
    }
    // Caractère : 'a', '\n', '\u{1F600}' ; sinon (durée de vie Rust 'a, générique Kotlin…) c'est du code.
    if (c === "'" && langage.caractere) {
      const m = /^'(\\u\{[0-9a-fA-F]+\}|\\x[0-9a-fA-F]{2}|\\u[0-9a-fA-F]{4}|\\.|[^\\'\n])'/.exec(texte.slice(i, i + 14));
      if (m) {
        couper(i + 1, i + m[0].length - 1);
        i += m[0].length;
        continue;
      }
      i++;
      continue;
    }
    const delim = langage.chaines.find((d) => texte.startsWith(d, i));
    if (delim) {
      const long = delim.length > 1 || delim === "`";
      let j = i + delim.length;
      while (j < n && !texte.startsWith(delim, j)) {
        if (texte[j] === "\\" && !(langage.id === "go" && delim === "`")) j += 2;
        else if (texte[j] === "\n" && !long && !plusieurs) break;
        else j++;
      }
      const finContenu = Math.min(j, n);
      chaines.push({ valeur: texte.slice(i + delim.length, finContenu), debut: i, ligne: ligneDe(i) });
      couper(i + delim.length, finContenu);
      i = Math.min(n, finContenu + (texte.startsWith(delim, finContenu) ? delim.length : 0));
      continue;
    }
    i++;
  }
  morceaux.push(texte.slice(garde));
  return { code: morceaux.join(""), chaines, ligneDe };
}

module.exports = { nettoyer, lignes };
