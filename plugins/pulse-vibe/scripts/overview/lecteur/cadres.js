// Pulse – écrans, actions, adresses et champs que le lecteur commun de la visite reconnaît dans les cadres courants,
// quel que soit le langage. Aucun fichier exécuté : seulement des formes d'écriture connues.
//   Écrans : routage par fichiers (Next.js app/ et pages/, SvelteKit, Nuxt, Astro, Remix : seulement quand le cadre
//     figure dans un package.json), routes déclarées (React Router, Vue Router, Angular : path + composant), composants
//     d'écran (…Window, …Screen, …Page), pages rendues par le serveur (routes GET de routes/web.php de Laravel, de Rails
//     et de Django hors API, d'un @Controller Spring ou d'un Controller ASP.NET MVC, gestionnaire qui rend un gabarit :
//     render_template, res.render, TemplateResponse…), Razor Pages et Blazor (@page), classes d'écran des applications
//     de bureau et mobiles (Qt, wxWidgets, MFC, Swing, WinForms, WPF, XAML, Android, Compose, UIKit, SwiftUI, Flutter) ;
//     à défaut, les pages HTML du projet.
//   Actions : commandes Tauri (#[tauri::command]) et canaux Electron (ipcMain.handle), fonctions des fichiers
//     « use server », slots Qt, gestionnaires de clic WinForms, [RelayCommand], @FXML ; une route HTTP qui modifie
//     (POST, PUT, PATCH, DELETE) est une action, une route en lecture (GET) une adresse (« entree ») ou une page.
//     Routes : Express, Fastify, Koa, Hono, FastAPI, Flask, Django, Spring, ASP.NET (contrôleurs et Minimal API),
//     Laravel, Rails, Go (net/http, Gin, Echo, Chi), Axum, Actix, Rocket, route.ts de Next, +server.ts de SvelteKit.
//     Préfixes : routeur monté sous une adresse (app.use("/api", routeur), include_router(prefix=), register_blueprint,
//     include() de Django, nest() d'Axum, MapGroup, Group de Gin/Echo, Route::prefix et groupes de Laravel, namespace et
//     scope de Rails). Le gestionnaire nommé d'une route (fonction, Classe@méthode, contrôleur#action) devient sa
//     première source.
//   Champs : les paramètres d'une commande Tauri (hors AppHandle, State, Window…).
//   Appels : invoke("commande") de Tauri, ipcRenderer.invoke("canal") d'Electron, fetch("/adresse"), client.post("/x")
//     hors d'un routeur et leurs cousins : ils relient le fichier qui appelle à celui qui déclare, dans le graphe.
//   Accès : une protection connue (login_required, [Authorize], @PreAuthorize, requireAuth, Depends(utilisateur…),
//     middleware('auth')…) dans les annotations de la route, sa signature, les en-têtes des blocs qui l'entourent, un
//     use() sans adresse qui la précède ou le montage de son routeur : « une personne connectée » ; avec admin ou un
//     rôle, « un administrateur ».
//
// Module : new Cadres({ paquets }) ; .lire(f, langage, texte, nettoye) ; .xaml(f, texte) ; .razor(f, texte) ;
// .finir({ composantsDe, trouver, cible }) → { elements, appels: [{ de, vers, ligne }], atteints: [{ de, id }] } ; adresseDeChemin(chemin,
// paquets), humaniser(nom), normaliserAdresse(adresse), typeEnMots(type).
"use strict";

const path = require("path");
const { parametres, fermante } = require("./structure");

const P = path.posix;

/** « creerFacture » → « Créer facture » ; « CameraBubbleWindow » → « Camera bubble window » ; « start_recording » → « Start recording ». */
function humaniser(nom) {
  const mots = String(nom || "")
    .replace(/(Action|Query|UseCase|Command|Handler)$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/^creer\b/, "créer")
    .trim();
  return mots.charAt(0).toUpperCase() + mots.slice(1);
}

const PROTEGE = /\b(login_required|Authorize|RequireAuthorization|PreAuthorize|Secured|RolesAllowed|requireAuth\w*|requireUser|requireLogin|isAuthenticated|ensureAuthenticated|authenticate\w*|auth_required|jwt_required|permission_required|staff_member_required|protectedProcedure|ProtectedRoute|withAuth|AuthGuard|CanActivate|before_action\s+:(?:authenticate|require_login)\w*|Depends\(\s*\w*(?:user|auth|login|utilisateur|connect|token|session)\w*|middleware\(\s*\[?\s*['"](?:auth|verified)|['"]middleware['"]\s*=>\s*\[?\s*['"]auth|jwtauth|Authenticator|IsAuthenticated|LoginRequiredMixin)/i;
const ADMIN = /\badmin|\brole|hasRole|hasAuthority|is_staff|is_superuser|superuser|staff_member_required/i;
const IGNORES_TAURI = /^(?:tauri::)?(?:State|AppHandle|Window|WebviewWindow|Webview|Manager|ipc::Channel|Channel|ipc::Request|Request|ipc::InvokeBody)\b|^&?(?:tauri::)?(?:AppHandle|Window|WebviewWindow)/;
// Paquets JavaScript qui font d'un fichier un serveur (ses x.get("/…") sont des routes, pas des appels).
const SERVEURS_JS = /(?:from\s+|require\s*\(\s*)["'](?:express|fastify|hono(?:\/[\w-]+)?|koa|@koa\/router|koa-router|elysia|polka|restify|h3|@hapi\/hapi)["']/;
const OBJETS_JS = /^(app|router|server|fastify|hono|routes|r)$/;
// Classes d'écran des applications de bureau et mobiles, par langage.
const ECRANS_CLASSES = {
  c: /\bclass\s+(\w+)\s*(?:final\s*)?:\s*(?:public\s+|protected\s+|private\s+)?(?:QMainWindow|QDialog|QWidget|QFrame|QWizard|wxFrame|wxDialog|Gtk::Window|Gtk::ApplicationWindow|CDialog|CDialogEx|CFrameWnd|CFormView)\b/g,
  python: /\bclass\s+(\w+)\s*\([^)]*\b(?:QMainWindow|QDialog|QWidget|QWizard|tk\.Tk|Tk|tk\.Toplevel|Toplevel|wx\.Frame|wx\.Dialog|Screen|App)\b/g,
  java: /\bclass\s+(\w+)\s*(?:extends|:)\s*(?:AppCompatActivity|ComponentActivity|FragmentActivity|Activity|Fragment|DialogFragment|JFrame|JDialog)\b/g,
  kotlin: /\bclass\s+(\w+)\s*(?:\([^)]*\))?\s*:\s*(?:[\w.]+\s*(?:\([^)]*\))?\s*,\s*)*(?:AppCompatActivity|ComponentActivity|FragmentActivity|Activity|Fragment|DialogFragment)\b/g,
  csharp: /\bclass\s+(\w+)\s*:\s*(?:Form|Window|Page|ContentPage|UserControl)\b/g,
  swift: /\b(?:struct\s+(\w+(?:Screen|Page|View))\s*:\s*View\b|class\s+(\w+)\s*:\s*(?:UIViewController|UITableViewController|UICollectionViewController|NSViewController|NSWindowController)\b)/g,
  dart: /\bclass\s+(\w+(?:Screen|Page|View))\s+extends\s+(?:StatelessWidget|StatefulWidget|ConsumerWidget|HookWidget|HookConsumerWidget)\b/g,
};

/** Le routage par fichiers d'un cadre : [motif, préfixe, sorte, paquets du cadre (un suffit)]. */
const ROUTAGES = [
  [/^(?:src\/)?app\/(.*\/)?page\.(tsx|jsx|ts|js|mdx)$/, /^(?:src\/)?app\//, "ecran", ["next"]],
  [/^(?:src\/)?app\/(.*\/)?route\.(ts|js)$/, /^(?:src\/)?app\//, "entree", ["next"]],
  [/^(?:src\/)?pages\/api\/.+\.(ts|js)$/, /^(?:src\/)?pages\//, "entree", ["next"]],
  [/^(?:src\/)?pages\/(?!_app|_document|_error|api\/).+\.(tsx|jsx|vue|astro|md|mdx)$/, /^(?:src\/)?pages\//, "ecran", ["next", "nuxt", "astro"]],
  [/^src\/routes\/(.*\/)?\+page\.svelte$/, /^src\/routes\//, "ecran", ["@sveltejs/kit"]],
  [/^src\/routes\/(.*\/)?\+server\.(ts|js)$/, /^src\/routes\//, "entree", ["@sveltejs/kit"]],
  [/^(?:src\/)?server\/(?:api|routes)\/.+\.(ts|js)$/, /^(?:src\/)?server\//, "entree", ["nuxt", "nitropack"]],
  [/^app\/routes\/.+\.(tsx|jsx)$/, /^app\/routes\//, "ecran", ["@remix-run/react", "@remix-run/node", "@react-router/dev", "@react-router/node"]],
];

/** L'adresse d'un fichier d'écran ou de route d'un routage par fichiers ; null si le chemin n'en est pas un.
 *  paquets : les paquets des package.json du projet ; vide, tous les cadres sont essayés. */
function adresseDeChemin(f, paquets = new Set()) {
  for (const [motif, prefixe, sorte, cadres] of ROUTAGES) {
    if (!motif.test(f) || (paquets.size && !cadres.some((c) => paquets.has(c)))) continue;
    let rel = f.replace(prefixe, "").replace(/\.(tsx|jsx|ts|js|mdx|md|vue|astro|svelte)$/, "");
    if (/^app\/routes\//.test(f)) rel = rel.replace(/\./g, "/").replace(/(^|\/)_index$/, "").replace(/\$(\w+)/g, "[$1]");
    const parties = rel.split("/").filter((p) => !/^(page|route|\+page|\+server|index|_index)$/.test(p) && !/^\(.*\)$/.test(p) && !p.startsWith("@"));
    const adresse = "/" + parties.map((p) => p.replace(/^\[\[?\.{0,3}([^\]]+)\]?\]$/, ":$1").replace(/^_(\w+)$/, ":$1")).join("/");
    return { adresse: adresse.replace(/\/+$/, "") || "/", sorte };
  }
  return null;
}

/** Une adresse écrite dans le code, rendue comparable : « /factures/${id} », « /factures/{id} », « /factures/<int:id> » → « /factures/:id ». */
const normaliserAdresse = (a) => ("/" + String(a).replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/\$\{[^}]*\}|\{[^}]*\}|<[^>]*>|:\w+|\[[^\]]+\]/g, ":p").replace(/^\/+|\/+$/g, "")).replace(/\/+/g, "/");
const motifAdresse = (a) => new RegExp(`^${normaliserAdresse(a).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/:p/g, "[^/]+")}$`);
/** « /api » + « / » → « /api » ; « /api/ » + « x » → « /api/x ». */
const joindre = (...parties) => ("/" + parties.join("/").split("/").filter(Boolean).join("/")).replace(/\/+/g, "/");

/** Le type d'un champ en mots de tous les jours. */
function typeEnMots(type) {
  const t = String(type || "").replace(/^&(?:'\w+\s+)?(?:mut\s+)?/, "").trim();
  const option = /^Option<(.+)>$/.exec(t);
  const base = option ? option[1] : t;
  if (/^(String|str|string|&str|char|Uuid|PathBuf|Path)$/.test(base)) return { type: "texte", facultatif: !!option };
  if (/^(u8|u16|u32|u64|usize|i8|i16|i32|i64|isize|f32|f64|number|int|float|double|long|Decimal)$/.test(base)) return { type: "nombre", facultatif: !!option };
  if (/^(bool|boolean)$/.test(base)) return { type: "oui ou non", facultatif: !!option };
  if (/^Vec<|\[\]$|^Array</.test(base)) return { type: "liste", facultatif: !!option };
  return { type: base || undefined, facultatif: !!option };
}

/** Les arguments d'un appel dont la parenthèse ouvre en i (texte d'origine, structure lue sur le code nettoyé). */
function argumentsDe(texte, code, i) {
  const fin = fermante(code, i);
  const res = [];
  let n = 0;
  let debut = i + 1;
  for (let k = i + 1; k < fin; k++) {
    const c = code[k];
    if ("([{".includes(c)) n++;
    else if (")]}".includes(c)) n--;
    else if (c === "," && n === 0) (res.push(texte.slice(debut, k).trim()), (debut = k + 1));
  }
  if (texte.slice(debut, fin).trim()) res.push(texte.slice(debut, fin).trim());
  return { args: res, fin };
}

/** Le texte qui décide de l'accès d'une déclaration en pos : annotations et décorateurs au-dessus, sa ligne et la suite
 *  de sa signature, les en-têtes des blocs qui l'entourent. */
function contexteDe(texte, code, pos) {
  let debut = texte.lastIndexOf("\n", pos - 1) + 1;
  for (let k = 0; k < 15 && debut > 0; k++) {
    const avant = texte.lastIndexOf("\n", debut - 2) + 1;
    const ligne = texte.slice(avant, debut).trim();
    if (!/^(@|\[|#\[)/.test(ligne)) break;
    debut = avant;
  }
  let fin = pos;
  for (let k = pos; k < Math.min(code.length, pos + 600); k++) {
    if (code[k] === "{" || code[k] === ";") break;
    if (code[k] === ":" && code[k + 1] === "\n" && /\bdef\s/.test(code.slice(pos, k))) break;
    fin = k + 1;
  }
  const entetes = [];
  let n = 0;
  for (let i = pos - 1; i >= 0 && entetes.length < 6; i--) {
    const c = code[i];
    if (c === "}") n++;
    else if (c === "{") {
      if (n === 0) {
        const d = Math.max(code.lastIndexOf(";", i - 1), code.lastIndexOf("}", i - 1), code.lastIndexOf("{", i - 1)) + 1;
        entetes.push(texte.slice(d, i).slice(-600));
      } else n--;
    }
  }
  return [texte.slice(debut, fin), ...entetes].join("\n");
}

/** L'accès d'après un contexte : les lignes qui portent une protection connue. */
function accesDe(contexte) {
  const protegees = String(contexte || "").split("\n").filter((l) => PROTEGE.test(l));
  return protegees.length ? (protegees.some((l) => ADMIN.test(l)) ? "un administrateur" : "une personne connectée") : undefined;
}

/** Le nom du gestionnaire d'une route d'après son argument : « routes::lister » → lister, « ctrl.creer » → creer,
 *  « [ArticleController::class, 'store'] » → ArticleController.store, « 'articles#create' » → ArticlesController.create. */
function gestionnaireDe(arg) {
  const a = String(arg || "").trim();
  let m = /^\[\s*\\?([\w\\]+)::class\s*,\s*['"](\w+)['"]\s*\]$/.exec(a);
  if (m) return { classe: m[1].split("\\").pop(), nom: m[2] };
  m = /^['"]([\w\\]+)@(\w+)['"]$/.exec(a);
  if (m) return { classe: m[1].split("\\").pop(), nom: m[2] };
  m = /^(?:to:\s*)?['"]([\w/]+)#(\w+)['"]$/.exec(a);
  if (m) return { classe: `${m[1].split("/").pop().replace(/(^|_)(\w)/g, (x, y, z) => z.toUpperCase())}Controller`, nom: m[2] };
  m = /^(?:&)?(?:([\w$]+)(?:::|\.|->))*([\w$]+)(?:\.as_view\(\s*\))?$/.exec(a.replace(/\s+/g, ""));
  if (m && !/^(true|false|null|None|nil)$/.test(m[2])) return /\.as_view\(/.test(a) ? { classe: /([\w$]+)\.as_view/.exec(a)[1] } : { nom: m[2], module: m[1] };
  return null;
}

class Cadres {
  /** paquets : les paquets JavaScript des package.json du projet (routage par fichiers selon le cadre présent). */
  constructor({ paquets = new Set() } = {}) {
    this.paquets = paquets;
    this.elements = new Map();
    this.declarations = []; // { cle, fichier, element }
    this.appelsBruts = []; // { de, cle, ligne }
    this.adressesHttp = []; // { motif, fichier, element }
    this.appelsHttp = []; // { de, adresse, ligne }
    this.routesDeclarees = []; // { adresse, composant, fichier, ligne }
    this.routes = []; // routes HTTP, résolues à la fin (préfixes, gestionnaire) : { f, objet, adresse, methodes, ligne, contexte, gestionnaire, page }
    this.montages = []; // { f, objet, prefixe, nom, attribut, ligne, contexte }
    this.objets = new Map(); // `${f}#${objet}` → { prefixe, contexte } : routeurs déclarés (avec leur préfixe)
    this.pagesHtml = [];
  }

  ajouter(e) {
    const ancien = this.elements.get(e.id);
    if (ancien) {
      for (const s of e.sources) if (!ancien.sources.some((x) => x.chemin === s.chemin && x.ligne === s.ligne)) ancien.sources.push(s);
      if (e.details && e.details.methodes && ancien.details.methodes) ancien.details.methodes = [...new Set([...ancien.details.methodes, ...e.details.methodes])];
      if (e.details && e.details.acces && !ancien.details.acces) ancien.details.acces = e.details.acces;
      return ancien;
    }
    const el = { niveau: "repere", liens: [], relations: [], ...e };
    this.elements.set(e.id, el);
    return el;
  }

  ecran(id, titre, source, details = {}) {
    return this.ajouter({ id: `ecran:${id}`, type: "ecran", titre, sources: [source], details });
  }

  /** Une route HTTP, résolue à la fin. */
  route(f, adresse, methodes, ligne, contexte = "", { objet = "", gestionnaire = null, page = false } = {}) {
    this.routes.push({ f, objet, adresse, methodes, ligne, contexte, gestionnaire, page });
  }

  objet(f, nom, prefixe = "", contexte = "") {
    this.objets.set(`${f}#${nom}`, { prefixe, contexte });
  }

  lire(f, l, texte, n) {
    const ligneDe = n.ligneDe;
    const code = n.code;
    const dansLeCode = (re) => [...texte.matchAll(re)].filter((m) => {
      const k = m.index + (m[0].length - m[0].trimStart().length);
      return code[k] === texte[k];
    });
    const contexte = (pos) => contexteDe(texte, code, pos);
    const js = ["typescript", "javascript", "vue", "svelte", "astro"].includes(l.id);
    const source = (pos) => ({ chemin: f, ligne: ligneDe(pos) });

    // Routage par fichiers.
    const parChemin = adresseDeChemin(f, this.paquets);
    if (parChemin && parChemin.sorte === "ecran") {
      const titre = (/\btitle\s*[:=]\s*["'`]([^"'`\n]{2,80})["'`]/.exec(texte) || [])[1];
      this.ecran(parChemin.adresse, titre || `Page ${parChemin.adresse}`, { chemin: f, ligne: 1 }, { adresse: parChemin.adresse });
    } else if (parChemin && parChemin.sorte === "entree" && js) {
      const methodes = [...code.matchAll(/\bexport\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
      const nuxt = /\.(get|post|put|patch|delete)\.(ts|js)$/.exec(f);
      if (nuxt) methodes.push(nuxt[1].toUpperCase());
      this.route(f, parChemin.adresse.replace(/\/(get|post|put|patch|delete)$/i, ""), methodes.length ? [...new Set(methodes)] : ["GET"], 1);
    }

    if (js) this.lireJs(f, texte, code, dansLeCode, contexte, source);
    if (l.id === "rust") this.lireRust(f, texte, code, dansLeCode, contexte, source);
    if (l.id === "python") this.lirePython(f, texte, code, dansLeCode, contexte, source);
    if (["java", "kotlin", "groovy", "scala"].includes(l.id)) {
      const classe = (/@(Rest)?Controller\b[\s\S]{0,400}?\bclass\s+(\w+)/.exec(code) || []);
      const pages = classe.length && !classe[1] && !/@ResponseBody/.test(code.slice(0, code.indexOf("class ")));
      const base = (/@RequestMapping\s*\(\s*(?:value\s*=\s*|path\s*=\s*)?"([^"]*)"[^)]*\)[\s\S]{0,300}?\bclass\b/.exec(texte) || [])[1] || "";
      for (const m of dansLeCode(/@(Get|Post|Put|Patch|Delete|Request)Mapping\s*(?:\(\s*(?:value\s*=\s*|path\s*=\s*)?\{?\s*"([^"]*)"[^)]*\))?/g)) {
        if (m[1] === "Request" && /^\s*(?:@[\w.]+(?:\([^)]*\))?\s*)*(?:public\s+|final\s+|abstract\s+)*(?:class|open class)\b/.test(texte.slice(m.index + m[0].length, m.index + m[0].length + 300))) continue;
        const methode = m[1] === "Request" ? ((/RequestMethod\.(\w+)/.exec(m[0]) || [])[1] || "GET") : m[1].toUpperCase();
        this.route(f, joindre(base, m[2] || ""), [methode], ligneDe(m.index), contexte(m.index), { page: pages });
      }
      for (const m of dansLeCode(/@FXML\s+(?:(?:private|public|protected)\s+)?void\s+(\w+)\s*\(/g)) this.actionLocale(f, (/class\s+(\w+)/.exec(code) || [])[1], m[1], source(m.index));
      if (l.id === "kotlin") for (const m of code.matchAll(/@Composable\s+(?:(?:private|internal|public)\s+)?fun\s+(\w+(?:Screen|Page))\s*\(/g)) this.ecran(m[1], humaniser(m[1]), source(m.index));
    }
    if (l.id === "csharp") this.lireCsharp(f, texte, code, dansLeCode, contexte, source);
    if (l.id === "php") this.lirePhp(f, texte, code, dansLeCode, contexte, source);
    if (l.id === "ruby" && /(^|\/)config\/routes\.rb$/.test(f)) this.lireRails(f, texte, code, source);
    if (l.id === "go") {
      for (const m of dansLeCode(/\b(\w+)\s*:?=\s*(\w+)\s*\.\s*Group\s*\(\s*"([^"]*)"/g)) {
        const parent = this.objets.get(`${f}#${m[2]}`);
        this.objet(f, m[1], joindre(parent ? parent.prefixe : "", m[3]), (parent ? parent.contexte : "") + "\n" + texte.slice(m.index, texte.indexOf("\n", m.index)));
      }
      for (const m of dansLeCode(/\b(?:HandleFunc|Handle)\s*\(\s*"(?:(GET|POST|PUT|PATCH|DELETE)\s+)?([^"]+)"/g)) {
        const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index));
        this.route(f, m[2], [m[1] || "GET"], ligneDe(m.index), contexte(m.index), { gestionnaire: gestionnaireDe(args[1]) });
      }
      for (const m of dansLeCode(/\b(\w+)\s*\.\s*(GET|POST|PUT|PATCH|DELETE|Get|Post|Put|Patch|Delete)\s*\(\s*"(\/[^"]*)"/g)) {
        const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index + m[1].length));
        this.route(f, m[3], [m[2].toUpperCase()], ligneDe(m.index), contexte(m.index) + "\n" + args.slice(1, -1).join("\n") + "\n" + this.usesAvant(texte, code, m.index), { objet: m[1], gestionnaire: gestionnaireDe(args[args.length - 1]) });
      }
    }
    if (l.id === "c") {
      for (const m of code.matchAll(ECRANS_CLASSES.c)) {
        this.ecran(m[1], humaniser(m[1]), source(m.index));
        // Slots Qt (sections « slots: ») et gestionnaires on_<objet>_<signal> : les actions de l'écran.
        const ouvre = code.indexOf("{", m.index);
        if (ouvre < 0) continue;
        const corpsClasse = code.slice(ouvre, fermante(code, ouvre));
        for (const s of corpsClasse.matchAll(/(?:public|private|protected)\s+(?:slots|Q_SLOTS)\s*:([\s\S]*?)(?=\b(?:public|private|protected|signals|Q_SIGNALS)\b\s*(?:slots|Q_SLOTS)?\s*:|$)/g)) {
          for (const fn of s[1].matchAll(/(\w+)\s*\([^)]*\)\s*(?:const\s*)?(?:override\s*)?;/g)) this.actionLocale(f, m[1], fn[1], source(ouvre + s.index + s[0].indexOf(fn[0])));
        }
      }
      for (const m of code.matchAll(/\bconnect\s*\([^;]*?&(\w+)::(\w+)\s*\)/g)) if (this.elements.has(`ecran:${m[1]}`)) this.actionLocale(f, m[1], m[2], source(m.index));
    }
    for (const [id, re] of Object.entries(ECRANS_CLASSES)) {
      if (id === "c" || (id === "java" ? !["java", "kotlin"].includes(l.id) || l.id === "kotlin" : id !== l.id)) continue;
      for (const m of code.matchAll(re)) {
        const nom = m[1] || m[2];
        if (nom) this.ecran(nom, humaniser(nom.replace(/(Activity|Fragment|ViewController|Window|Form)$/, "") || nom), source(m.index));
      }
    }
    if (l.id === "html" && !/(^|\/)(public|static|dist|build|coverage)\//.test(f)) this.pagesHtml.push({ f, titre: (/<title>([^<]{1,80})<\/title>/i.exec(texte) || [])[1] });
  }

  /** Une action d'un écran de bureau (slot, gestionnaire de clic, commande) : « action:Classe.nom ». */
  actionLocale(f, classe, nom, source) {
    const propre = nom.replace(/^on_?(\w+?)_?(clicked|triggered|pressed|Click|Clicked)$/i, "$1").replace(/_(Click|Clicked)$/, "").replace(/^(btn|button|cmd|mnu|menu|bt)(?=[A-Z_])/, "").replace(/^_+/, "").replace(/(Async|Command)$/, "");
    return this.ajouter({ id: `action:${classe ? `${classe}.` : ""}${nom}`, type: "action", titre: humaniser(propre || nom), sources: [source], details: { nom } });
  }

  /** Les « use(…) » sans adresse qui précèdent pos dans le fichier (middlewares appliqués aux routes qui suivent). */
  usesAvant(texte, code, pos) {
    return [...code.slice(0, pos).matchAll(/\.\s*(?:use|Use)\s*\(/g)].map((m) => texte.slice(m.index, texte.indexOf("\n", m.index))).filter((l) => !/\(\s*["'`]\//.test(l)).join("\n");
  }

  lireJs(f, texte, code, dansLeCode, contexte, source) {
    // Server actions : fichier « use server » → ses fonctions exportées.
    if (/^\s*["']use server["']/.test(texte.replace(/^(\s*\/\/[^\n]*\n|\s*\/\*[\s\S]*?\*\/)*/, ""))) {
      for (const m of code.matchAll(/\bexport\s+(?:async\s+)?(?:function\s+(\w+)|const\s+(\w+)\s*=)/g)) {
        const nom = m[1] || m[2];
        this.ajouter({ id: `action:${nom}`, type: "action", titre: humaniser(nom), sources: [source(m.index)], details: { nom } });
      }
    }
    // Appels Tauri et Electron.
    for (const m of dansLeCode(/\binvoke\s*(?:<[^>()]*(?:<[^>()]*>[^>()]*)*>)?\s*\(\s*["'`]([\w:.-]+)["'`]/g)) this.appelsBruts.push({ de: f, cle: `rpc:${m[1]}`, ligne: source(m.index).ligne });
    for (const m of dansLeCode(/\bipcRenderer\s*\.\s*(?:invoke|send|sendSync)\s*\(\s*["'`]([^"'`\n]+)["'`]/g)) this.appelsBruts.push({ de: f, cle: `rpc:${m[1]}`, ligne: source(m.index).ligne });
    for (const m of dansLeCode(/\bipcMain\s*\.\s*(?:handle|on|handleOnce)\s*\(\s*["'`]([^"'`\n]+)["'`]/g)) {
      const el = this.ajouter({ id: `action:${m[1]}`, type: "action", titre: humaniser(m[1].replace(/[:/]/g, " ")), sources: [source(m.index)], details: { nom: m[1] } });
      this.declarations.push({ cle: `rpc:${m[1]}`, fichier: f, element: el });
    }
    // Routeurs déclarés : const r = express.Router(), new Hono(), fastify()…
    const serveur = SERVEURS_JS.test(texte);
    for (const m of code.matchAll(/\b(?:const|let|var)\s+(\w+)\s*(?::\s*[\w.<>]+)?\s*=\s*(?:new\s+)?(?:[\w.]*\bRouter|express|fastify|Fastify|Hono|Koa|Elysia|createRouter|polka)\s*\(/g)) {
      const base = /\.basePath\(\s*["'`]([^"'`]+)/.exec(texte.slice(m.index, texte.indexOf("\n", m.index)));
      this.objet(f, m[1], base ? base[1] : "");
    }
    for (const m of code.matchAll(/\b(?:const|let|var)\s+(\w+)\s*=\s*require\s*\(\s*["'`]\s*["'`]\s*\)\s*\.\s*Router\s*\(/g)) this.objet(f, m[1]);
    const estObjet = (nom) => this.objets.has(`${f}#${nom}`) || OBJETS_JS.test(nom);
    // Montages : app.use("/api/x", auth, routeur) ; app.route("/x", sous) (Hono) ; fastify.register(plugin, { prefix }).
    for (const m of dansLeCode(/\b(\w+)\s*\.\s*(?:use|route)\s*\(\s*["'`](\/[^"'`\n]*)["'`]\s*,/g)) {
      if (!estObjet(m[1])) continue;
      const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index));
      const dernier = args[args.length - 1] || "";
      const req = /^require\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/.exec(dernier);
      if (req || /^[\w$]+$/.test(dernier)) this.montages.push({ f, objet: m[1], prefixe: m[2], nom: req ? req[1] : dernier, ligne: source(m.index).ligne, contexte: args.slice(1, -1).join("\n") });
    }
    for (const m of dansLeCode(/\b(\w+)\s*\.\s*register\s*\(\s*([\w$]+)\s*,\s*\{[^}]*\bprefix\s*:\s*["'`](\/[^"'`]*)["'`]/g)) this.montages.push({ f, objet: m[1], prefixe: m[3], nom: m[2], ligne: source(m.index).ligne, contexte: "" });
    // Appels HTTP vers une adresse du projet.
    const vus = new Set();
    for (const m of dansLeCode(/\b(?:fetch|\$fetch|useFetch|ofetch|axios(?:\s*\.\s*(?:get|post|put|patch|delete))?|ky(?:\s*\.\s*(?:get|post|put|patch|delete))?)\s*(?:<[^>()]*>)?\s*\(\s*["'`](\/[^"'`\n]*)["'`]/g)) {
      vus.add(m.index);
      this.appelsHttp.push({ de: f, adresse: m[1], ligne: source(m.index).ligne });
    }
    // Routes : objet.get("/x", …) d'un routeur ou d'un fichier serveur ; ailleurs, client.post("/x") est un appel.
    for (const m of dansLeCode(/\b([\w$]+)\s*\.\s*(get|post|put|patch|delete|all)\s*(?:<[^>()]*>)?\s*\(\s*["'`](\/[^"'`\n]*)["'`]/gi)) {
      if (vus.has(m.index)) continue;
      if (!(this.objets.has(`${f}#${m[1]}`) || (OBJETS_JS.test(m[1]) && (serveur || m[1] !== "r")))) {
        if (m[1] !== "this" && !/^(map|set|params|query|headers|cookies|searchParams|formData|cache|storage|localStorage|sessionStorage|store)$/i.test(m[1])) this.appelsHttp.push({ de: f, adresse: m[3], ligne: source(m.index).ligne, methode: m[2].toUpperCase() });
        continue;
      }
      const methode = m[2].toUpperCase() === "ALL" ? "POST" : m[2].toUpperCase();
      const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index + m[1].length));
      const dernier = args[args.length - 1] || "";
      const page = /\b(?:res|reply|ctx|c)\s*\.\s*(?:render|view)\s*\(/.test(dernier) || /\b(?:res|reply|ctx|c)\s*\.\s*(?:render|view)\s*\(/.test(texte.slice(m.index, m.index + 600).split(/\n\s*\b\w+\s*\.\s*(?:get|post|put|patch|delete)\s*\(/i)[0]);
      this.route(f, m[3], [methode], source(m.index).ligne, args.slice(1, -1).join("\n") + "\n" + contexte(m.index) + "\n" + this.usesAvant(texte, code, m.index), { objet: m[1], gestionnaire: /^[\w$.]+$/.test(dernier) ? gestionnaireDe(dernier) : null, page });
    }
    // Express : objet.route("/x").get(h).post(h).
    for (const m of dansLeCode(/\b([\w$]+)\s*\.\s*route\s*\(\s*["'`](\/[^"'`\n]*)["'`]\s*\)/g)) {
      if (!estObjet(m[1])) continue;
      const suite = texte.slice(m.index + m[0].length, (code.indexOf(";", m.index) + 1 || code.length + 1) - 1);
      for (const x of suite.matchAll(/\.\s*(get|post|put|patch|delete)\s*\(\s*([\w$.]*)/g)) this.route(f, m[2], [x[1].toUpperCase()], source(m.index).ligne, contexte(m.index) + "\n" + this.usesAvant(texte, code, m.index), { objet: m[1], gestionnaire: x[2] ? gestionnaireDe(x[2]) : null });
    }
    // Routes déclarées : React Router (JSX ou objets), Vue Router, Angular.
    for (const m of dansLeCode(/<Route\b[^>]*?\bpath\s*=\s*["'{`]+([^"'`}]*)["'`}]+[^>]*?\b(?:element\s*=\s*\{\s*<\s*(\w+)|component\s*=\s*\{\s*(\w+)|Component\s*=\s*\{\s*(\w+))/g)) this.routesDeclarees.push({ adresse: m[1], composant: m[2] || m[3] || m[4], fichier: f, ligne: source(m.index).ligne });
    for (const m of dansLeCode(/\bpath\s*:\s*["'`]([^"'`\n]*)["'`]\s*,[^{}]*?\b(?:element\s*:\s*<\s*(\w+)|[Cc]omponent\s*:\s*(\w+)|loadComponent\s*:[^}]*?(\w+Component))/g)) this.routesDeclarees.push({ adresse: m[1], composant: m[2] || m[3] || m[4], fichier: f, ligne: source(m.index).ligne });
    // Composants d'écran : …Window, …Screen, …Page.
    for (const m of code.matchAll(/\b(?:export\s+)?(?:default\s+)?(?:function|const|class|let)\s+([A-Z]\w*(?:Window|Screen|Page))\b/g)) this.ecran(m[1], humaniser(m[1]), source(m.index));
    // Réexport sous un nom d'écran : export { Panel as PanelWindow } from "…".
    for (const m of code.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
      for (const nom of m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop())) if (/^[A-Z]\w*(?:Window|Screen|Page)$/.test(nom)) this.ecran(nom, humaniser(nom), source(m.index));
    }
  }

  lireRust(f, texte, code, dansLeCode, contexte, source) {
    // Commandes Tauri.
    for (const m of dansLeCode(/#\[tauri::command(?:\([^)]*\))?\]\s*(?:#\[[^\]]*\]\s*)*(?:pub(?:\([^)]*\))?\s+)?(?:async\s+)?fn\s+(\w+)\s*(?:<[^>]*>)?\s*\(/g)) {
      const nom = m[1];
      const el = this.ajouter({ id: `action:${nom}`, type: "action", titre: humaniser(nom), sources: [source(m.index + m[0].indexOf("fn "))], details: { nom } });
      this.declarations.push({ cle: `rpc:${nom}`, fichier: f, element: el });
      const ouvre = m.index + m[0].length - 1;
      for (const p of parametres(code.slice(ouvre + 1, fermante(code, ouvre)), "nom-type")) {
        if (!p.type || IGNORES_TAURI.test(p.type) || /^(app|app_handle|window|state|webview)$/.test(p.nom)) continue;
        const t = typeEnMots(p.type);
        const id = `champ:${f.replace(/\.rs$/, "")}#${nom}.${p.nom}`;
        this.ajouter({ id, type: "champ", titre: humaniser(p.nom), sources: [{ ...source(ouvre), extrait: `${p.nom}: ${p.type}`.slice(0, 120) }], details: { cle: p.nom, type: t.type, facultatif: t.facultatif || undefined } });
        el.relations.push({ vers: id, nature: "contient" });
      }
    }
    // Axum : .route("/x", get(a).post(b)) → une route par méthode, avec son gestionnaire ; .nest("/api", routeur).
    for (const m of dansLeCode(/\.route\s*\(\s*"([^"]+)"/g)) {
      const { args, fin } = argumentsDe(texte, code, texte.indexOf("(", m.index));
      for (const x of (args.slice(1).join(",") || "").matchAll(/\b(get|post|put|patch|delete)\s*\(\s*([\w:]+)/g)) this.route(f, m[1], [x[1].toUpperCase()], source(m.index).ligne, contexte(m.index) + "\n" + texte.slice(fin, fin + 200).split(/\.route\s*\(/)[0], { gestionnaire: gestionnaireDe(x[2]) });
    }
    for (const m of dansLeCode(/\.nest\s*\(\s*"([^"]+)"\s*,\s*([\w:]+)/g)) this.montages.push({ f, objet: "", prefixe: m[1], nom: m[2].split("::").pop().replace(/\(\)$/, ""), ligne: source(m.index).ligne, contexte: "" });
    // Actix, Rocket : #[get("/x")] sur la fonction.
    for (const m of dansLeCode(/#\[(get|post|put|patch|delete)\s*\(\s*"([^"]+)"/g)) this.route(f, m[2], [m[1].toUpperCase()], source(m.index).ligne, contexte(m.index));
  }

  lirePython(f, texte, code, dansLeCode, contexte, source) {
    // Routeurs : APIRouter(prefix=…), Blueprint(url_prefix=…), FastAPI(), Flask().
    for (const m of code.matchAll(/^(\w+)\s*=\s*(?:\w+\.)?(APIRouter|FastAPI|Flask|Blueprint|Quart|Sanic)\s*\(/gm)) {
      const { args } = argumentsDe(texte, code, m.index + m[0].length - 1);
      const prefixe = ((args.join(",").match(/\b(?:url_)?prefix\s*=\s*["']([^"']*)["']/) || [])[1]) || "";
      this.objet(f, m[1], prefixe, args.join("\n"));
    }
    // Montages : app.include_router(module.router, prefix="/x") ; app.register_blueprint(bp, url_prefix="/x").
    for (const m of code.matchAll(/\b(\w+)\s*\.\s*(?:include_router|register_blueprint)\s*\(/g)) {
      const { args } = argumentsDe(texte, code, m.index + m[0].length - 1);
      const [nom, attribut] = (args[0] || "").split(".");
      const prefixe = (args.join(",").match(/\b(?:url_)?prefix\s*=\s*["']([^"']*)["']/) || [])[1] || "";
      if (/^\w+$/.test(nom || "")) this.montages.push({ f, objet: m[1], prefixe, nom, attribut, ligne: source(m.index).ligne, contexte: args.slice(1).join("\n") });
    }
    for (const m of dansLeCode(/@\s*(\w+)(?:\.\w+)*\s*\.\s*(get|post|put|patch|delete|route|api_route)\s*\(\s*["']([^"']*)["']([^)\n]*)/g)) {
      let methodes = m[2] === "route" || m[2] === "api_route" ? [...m[4].matchAll(/["'](GET|POST|PUT|PATCH|DELETE)["']/gi)].map((x) => x[1].toUpperCase()) : [m[2].toUpperCase()];
      if (!methodes.length) methodes = ["GET"];
      const def = code.indexOf("def ", m.index);
      const corpsFn = def < 0 ? "" : texte.slice(def, def + 1500).split(/\n(?=@|\S)/)[0];
      const page = /\b(?:render_template|render|TemplateResponse|render_to_response)\s*\(|\btemplates\.\w+\(/.test(corpsFn);
      const nomFn = (/def\s+(\w+)/.exec(corpsFn) || [])[1];
      this.route(f, m[3], methodes, source(m.index).ligne, contexte(m.index) + "\n" + corpsFn.split(/:\s*\n/)[0], { objet: m[1], page, gestionnaire: nomFn ? { nom: nomFn } : null });
    }
    // Django : urls.py → path("x/", vue) ; include("app.urls") monte un autre urls.py sous l'adresse.
    if (/(^|\/)urls\.py$/.test(f)) {
      for (const m of dansLeCode(/\b(?:re_)?path\s*\(\s*r?["']([^"']*)["']\s*,/g)) {
        const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index));
        const adresse = `/${m[1].replace(/^\^|\$$/g, "")}`;
        const inclus = /^include\s*\(\s*["']([\w.]+)["']/.exec(args[1] || "");
        if (inclus) {
          this.montages.push({ f, objet: "", prefixe: adresse, nom: inclus[1], ligne: source(m.index).ligne, contexte: "" });
          continue;
        }
        const api = /(^|\/)api\b/.test(adresse) || /(^|\/)api\//.test(f);
        this.route(f, adresse, ["GET"], source(m.index).ligne, args.join("\n"), { page: !api, gestionnaire: gestionnaireDe(args[1]) });
      }
    }
    // Qt (PyQt, PySide) : les méthodes reliées à un signal sont les actions de l'écran.
    for (const m of code.matchAll(ECRANS_CLASSES.python)) {
      const debut = m.index;
      const fin = code.slice(debut + 1).search(/\n(?=\S)/);
      const bloc = code.slice(debut, fin < 0 ? code.length : debut + 1 + fin);
      for (const c of bloc.matchAll(/\.\s*connect\s*\(\s*self\.(\w+)\s*\)/g)) this.actionLocale(f, m[1], c[1], source(debut + c.index));
    }
  }

  lireCsharp(f, texte, code, dansLeCode, contexte, source) {
    const classe = (/\bclass\s+(\w+?)(Controller)?\b\s*(?::\s*(\w+))?/.exec(code) || []);
    const pages = classe[3] === "Controller" && !/\[ApiController\]/.test(texte);
    const base = (/\[Route\s*\(\s*"([^"]*)"\s*\)\][\s\S]{0,300}?\bclass\b/.exec(texte) || [])[1] || "";
    const baseFinale = base.replace(/\[controller\]/i, (classe[1] || "").toLowerCase());
    for (const m of dansLeCode(/\[Http(Get|Post|Put|Patch|Delete)(?:\s*\(\s*"([^"]*)"\s*\))?\]/g)) {
      const nomFn = (/\b(\w+)\s*\(/.exec(code.slice(m.index + m[0].length).replace(/^\s*(?:\[[^\]]*\]\s*)*/, "").replace(/^(?:public|private|protected|internal|static|async|virtual|override|\s)+[\w<>,?[\]\s]+?\s+(?=\w+\s*\()/, "")) || [])[1];
      const adresse = m[2] && m[2].startsWith("/") ? m[2] : joindre(baseFinale, m[2] || "");
      this.route(f, adresse, [m[1].toUpperCase()], source(m.index).ligne, contexte(m.index), { page: pages, gestionnaire: nomFn ? { nom: nomFn } : null });
    }
    // Contrôleur MVC sans attribut : action Index(), Details(id)… → /controleur/action.
    // Minimal API : var g = app.MapGroup("/api").RequireAuthorization(); g.MapGet("/x", h).
    for (const m of dansLeCode(/\b(\w+)\s*=\s*(\w+)\s*\.\s*MapGroup\s*\(\s*"([^"]*)"/g)) {
      const parent = this.objets.get(`${f}#${m[2]}`);
      this.objet(f, m[1], joindre(parent ? parent.prefixe : "", m[3]), (parent ? parent.contexte : "") + "\n" + texte.slice(m.index, code.indexOf(";", m.index)));
    }
    for (const m of dansLeCode(/\b(\w+)\s*\.\s*Map(Get|Post|Put|Patch|Delete)\s*\(\s*"([^"]+)"/g)) {
      const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index + m[1].length));
      const o = this.objets.get(`${f}#${m[1]}`);
      this.route(f, joindre(o ? o.prefixe : "", m[3]), [m[2].toUpperCase()], source(m.index).ligne, (o ? o.contexte : "") + "\n" + texte.slice(m.index, code.indexOf(";", m.index)), { gestionnaire: /^[\w.]+$/.test(args[1] || "") ? gestionnaireDe(args[1]) : null });
    }
    // Bureau : gestionnaires de clic WinForms, [RelayCommand] (MVVM).
    const nomClasse = (/\bclass\s+(\w+)/.exec(code) || [])[1];
    for (const m of code.matchAll(/\bvoid\s+(\w+_(?:Click|Clicked))\s*\(\s*object\b/g)) this.actionLocale(f, nomClasse, m[1], source(m.index));
    for (const m of dansLeCode(/\[RelayCommand[^\]]*\]\s*(?:\[[^\]]*\]\s*)*(?:(?:private|public|protected|internal|async|partial)\s+)*[\w<>]+\s+(\w+)\s*\(/g)) this.actionLocale(f, nomClasse, m[1], source(m.index));
  }

  lirePhp(f, texte, code, dansLeCode, contexte, source) {
    const web = /(^|\/)routes\/web\.php$/.test(f);
    const prefixeFichier = /(^|\/)routes\/api\.php$/.test(f) ? "/api" : "";
    /** Préfixe des groupes qui entourent pos : Route::prefix('x')->…->group(…), Route::group(['prefix' => 'x'], …). */
    const prefixeDe = (ctx) => [...ctx.split("\n")].reverse().map((l) => (/\bprefix\s*\(\s*['"]([^'"]+)['"]/.exec(l) || /['"]prefix['"]\s*=>\s*['"]([^'"]+)['"]/.exec(l) || [])[1]).filter(Boolean).join("/");
    for (const m of dansLeCode(/\bRoute::(get|post|put|patch|delete|any|match|view|resource|apiResource)\s*\(\s*['"]([^'"]+)['"]/g)) {
      const { args } = argumentsDe(texte, code, texte.indexOf("(", m.index));
      const ctx = contexte(m.index) + "\n" + texte.slice(m.index, code.indexOf(";", m.index));
      const prefixe = joindre(prefixeFichier, prefixeDe(contexteDe(texte, code, m.index).split("\n").slice(1).join("\n")));
      const adresse = joindre(prefixe, m[2]);
      const verbe = m[1];
      if (verbe === "resource" || verbe === "apiResource") {
        const classe = (/^\\?([\w\\]+)::class/.exec(args[1] || "") || [])[1];
        const c = classe ? classe.split("\\").pop() : undefined;
        const nomParam = `{${m[2].split(/[./]/).pop().replace(/s$/, "")}}`;
        const actions = [["GET", "", "index"], ["POST", "", "store"], ["GET", nomParam, "show"], ["PUT", nomParam, "update"], ["DELETE", nomParam, "destroy"]];
        if (verbe === "resource") actions.push(["GET", "create", "create"], ["GET", `${nomParam}/edit`, "edit"]);
        for (const [methode, suite, action] of actions) this.route(f, joindre(adresse, suite), [methode], source(m.index).ligne, ctx, { page: web && verbe === "resource", gestionnaire: { classe: c, nom: action } });
        continue;
      }
      const methode = verbe === "any" || verbe === "match" ? "POST" : verbe === "view" ? "GET" : verbe.toUpperCase();
      this.route(f, adresse, [methode], source(m.index).ligne, ctx, { page: web || verbe === "view", gestionnaire: verbe === "view" ? null : gestionnaireDe(args[1]) });
    }
  }

  lireRails(f, texte, code, source) {
    // Pile des blocs namespace / scope (indentation) : leurs adresses préfixent les routes qu'ils contiennent.
    const pile = [];
    const lignesTexte = texte.split("\n");
    let pos = 0;
    lignesTexte.forEach((ligne, i) => {
      const retrait = /^\s*/.exec(ligne)[0].length;
      while (pile.length && retrait <= pile[pile.length - 1].retrait && ligne.trim()) pile.pop();
      const espace = /^\s*(namespace|scope)\s+(?::(\w+)|(?:path:\s*)?["']\/?([\w/]+)["'])/.exec(ligne);
      const authentifie = /^\s*authenticate(?:d)?\b/.exec(ligne);
      if ((espace || authentifie) && /\bdo\s*(\|[^|]*\|)?\s*$/.test(ligne)) pile.push({ retrait, prefixe: espace ? espace[2] || espace[3] : "", api: espace && /api/.test(espace[2] || espace[3] || ""), contexte: authentifie ? "authenticate" : "" });
      const prefixe = joindre(...pile.map((p) => p.prefixe));
      const api = pile.some((p) => p.api);
      const ctx = pile.map((p) => p.contexte).join("\n");
      const r = /^\s*(get|post|put|patch|delete)\s+['"]([^'"]+)['"](?:\s*,\s*to:\s*['"]([\w/#]+)['"])?/.exec(ligne);
      if (r && code[pos + ligne.indexOf(r[1])] === r[1][0]) this.route(f, joindre(prefixe, r[2]), [r[1].toUpperCase()], i + 1, ctx, { page: !api, gestionnaire: r[3] ? gestionnaireDe(`'${r[3]}'`) : null });
      const res = /^\s*resources?\s+:(\w+)(?:.*\bonly:\s*\[([^\]]*)\])?/.exec(ligne);
      if (res && code[pos + ligne.indexOf("resource")] === "r") {
        const seules = res[2] ? res[2].match(/\w+/g) : null;
        const c = `${res[1].replace(/(^|_)(\w)/g, (x, y, z) => z.toUpperCase())}Controller`;
        const base = joindre(prefixe, res[1]);
        const actions = [["GET", "", "index"], ["POST", "", "create"], ["GET", ":id", "show"], ["PATCH", ":id", "update"], ["DELETE", ":id", "destroy"], ["GET", "new", "new"], ["GET", ":id/edit", "edit"]];
        for (const [methode, suite, action] of actions) if (!seules || seules.includes(action)) this.route(f, joindre(base, suite), [methode], i + 1, ctx, { page: !api, gestionnaire: { classe: c, nom: action } });
      }
      pos += ligne.length + 1;
    });
  }

  /** Les fichiers XAML (WPF, MAUI) qui déclarent une fenêtre ou une page. */
  xaml(f, texte) {
    const m = /<(Window|Page|ContentPage|UserControl)\b[^>]*x:Class="[\w.]*?(\w+)"/.exec(texte);
    if (m && m[1] !== "UserControl") this.ecran(m[2], humaniser(m[2]), { chemin: f, ligne: 1 });
  }

  /** Razor Pages (Pages/…/X.cshtml avec @page) et composants Blazor (.razor avec @page "/x"). */
  razor(f, texte) {
    for (const m of texte.matchAll(/^@page(?:\s+"([^"]*)")?/gm)) {
      let adresse = m[1];
      if (adresse === undefined) {
        if (!/\.cshtml$/i.test(f)) continue;
        adresse = "/" + f.replace(/^.*?(?:^|\/)Pages\//, "").replace(/\.cshtml$/i, "").replace(/(^|\/)Index$/, "");
      }
      const a = joindre(adresse.replace(/\{(\w+)(?::[^}]*)?\??\}/g, ":$1"));
      const titre = (/ViewData\["Title"\]\s*=\s*"([^"]+)"|<PageTitle>([^<]+)<\/PageTitle>/.exec(texte) || []).slice(1).find(Boolean);
      this.ecran(a, titre || `Page ${a}`, { chemin: f, ligne: texte.slice(0, m.index).split("\n").length }, { adresse: a, acces: /@attribute\s*\[Authorize/.test(texte) ? (/Roles\s*=/.test(texte) ? "un administrateur" : "une personne connectée") : undefined });
    }
  }

  /** Les préfixes d'adresse d'un routeur (fichier, objet), d'après les montages qui le visent, de proche en proche. */
  prefixes(f, objet, cible, profondeur = 0) {
    const propre = this.objets.get(`${f}#${objet}`) || { prefixe: "", contexte: "" };
    const visent = this.montages.filter((m) => {
      if (m.cibleFichier === undefined) {
        const local = this.objets.has(`${m.f}#${m.nom}`);
        m.cibleFichier = local ? m.f : cible(m.f, m.nom, m.ligne);
        m.cibleObjet = local ? m.nom : m.attribut || null;
      }
      return m.cibleFichier === f && (!m.cibleObjet || !objet || m.cibleObjet === objet) && !(m.f === f && m.objet === objet);
    });
    if (!visent.length || profondeur > 6) return [{ prefixe: propre.prefixe, contexte: propre.contexte }];
    return visent.flatMap((m) => this.prefixes(m.f, m.objet, cible, profondeur + 1).map((p) => ({ prefixe: joindre(p.prefixe, m.prefixe, propre.prefixe), contexte: [p.contexte, m.contexte, propre.contexte].join("\n") })));
  }

  /** Une route résolue : une action si elle modifie, sinon une page ou une adresse ; le gestionnaire passe en premier. */
  poser(r, adresse, contexte, gestionnaire) {
    const acces = accesDe(contexte);
    const a = adresse.startsWith("/") ? adresse : `/${adresse}`;
    const sources = [gestionnaire, { chemin: r.f, ligne: r.ligne }].filter(Boolean);
    const ecritures = r.methodes.filter((m) => m !== "GET");
    let el;
    if (ecritures.length) {
      const nom = `${ecritures.join(",")} ${a}`;
      const verbe = ecritures.includes("POST") ? "Envoi à" : ecritures.includes("DELETE") && ecritures.length === 1 ? "Suppression par" : "Modification par";
      el = this.ajouter({ id: `action:${nom}`, type: "action", titre: `${verbe} ${a}`, sources, details: { nom, adresse: a, methodes: ecritures, acces } });
      this.adressesHttp.push({ motif: motifAdresse(a), fichier: sources[0].chemin, element: el });
      this.adressesHttp.push({ motif: motifAdresse(a), fichier: r.f, element: el });
    }
    if (r.methodes.includes("GET") || !ecritures.length) {
      el = r.page
        ? this.ajouter({ id: `ecran:${a}`, type: "ecran", titre: `Page ${a}`, sources, details: { adresse: a, acces } })
        : this.ajouter({ id: `entree:${a}`, type: "entree", titre: `Adresse ${a}`, sources, details: { adresse: a, methodes: ["GET"], acces } });
      this.adressesHttp.push({ motif: motifAdresse(a), fichier: sources[0].chemin, element: el });
      this.adressesHttp.push({ motif: motifAdresse(a), fichier: r.f, element: el });
    }
    return el;
  }

  /** composantsDe(nom) → le fichier qui déclare ce composant ; trouver({ nom, classe }, depuis) → { chemin, ligne } du
   *  gestionnaire ; cible(fichier, nom, ligne) → le fichier qu'un nom importé désigne. */
  finir({ composantsDe = () => null, trouver = () => null, cible = () => null } = {}) {
    for (const r of this.routes) {
      const gestionnaire = r.gestionnaire ? trouver(r.gestionnaire, r.f) : null;
      for (const p of this.prefixes(r.f, r.objet, cible)) this.poser(r, joindre(p.prefixe, r.adresse), [r.contexte, p.contexte].join("\n"), gestionnaire && gestionnaire.chemin !== r.f ? gestionnaire : null);
    }
    for (const r of this.routesDeclarees) {
      const adresse = r.adresse.startsWith("/") ? r.adresse : `/${r.adresse}`;
      const fichier = (r.composant && composantsDe(r.composant)) || r.fichier;
      const parAdresse = this.elements.get(`ecran:${adresse}`);
      const id = r.composant && this.elements.has(`ecran:${r.composant}`) ? `ecran:${r.composant}` : `ecran:${adresse}`;
      // Le même écran vu par son fichier (pages/X.tsx) et par sa route : une seule fiche.
      if (parAdresse && id !== `ecran:${adresse}` && parAdresse.sources[0].chemin === fichier) this.elements.delete(`ecran:${adresse}`);
      const el = this.ajouter({ id, type: "ecran", titre: r.composant ? humaniser(r.composant.replace(/Component$/, "")) : `Page ${adresse}`, sources: [{ chemin: fichier, ligne: fichier === r.fichier ? r.ligne : 1 }], details: {} });
      el.details.adresse = el.details.adresse || adresse;
    }
    if (![...this.elements.values()].some((e) => e.type === "ecran")) {
      for (const p of this.pagesHtml) this.ecran(`/${p.f}`, p.titre || P.basename(p.f), { chemin: p.f, ligne: 1 }, { adresse: `/${p.f.replace(/(^|\/)index\.html?$/, "")}` });
    }
    const appels = [];
    const parCle = new Map(this.declarations.map((d) => [d.cle, d]));
    for (const a of this.appelsBruts) {
      const d = parCle.get(a.cle);
      if (d && d.fichier !== a.de) appels.push({ de: a.de, vers: d.fichier, ligne: a.ligne });
    }
    // Un appel HTTP atteint l'adresse et la méthode écrites (client.post("/x") → l'action POST /x ; fetch sans méthode : toutes).
    const atteints = [];
    for (const a of this.appelsHttp) {
      const n = normaliserAdresse(a.adresse);
      const ds = this.adressesHttp.filter((x) => x.motif.test(n) && (!a.methode || (x.element.details.methodes || ["GET"]).includes(a.methode)));
      for (const d of ds) {
        if (d.fichier !== a.de && !appels.some((x) => x.de === a.de && x.vers === d.fichier)) appels.push({ de: a.de, vers: d.fichier, ligne: a.ligne });
        atteints.push({ de: a.de, id: d.element.id });
      }
    }
    return { elements: [...this.elements.values()], appels, atteints };
  }
}

module.exports = { Cadres, adresseDeChemin, humaniser, normaliserAdresse, typeEnMots };
