// Instantané des identifiants de règles des familles de qualité, des morceaux de tests et de la checklist sécurité :
//   - titres (## à ####), éléments numérotés (« 3. … ») et cases de checklist (« - [ ] … »), chacun par son début (50 caractères) ;
//   - code-concepts.md (XML) : ses attributs id et name ;
//   - points S<n> cités, rattachés au titre de la section où ils apparaissent ;
//   - marqueurs des sommaires (« Selection rule »).
// Une famille raccourcie garde tous ses identifiants (en ajouter est permis). Un début d'élément reformulé a un coût voulu :
// on met l'instantané à jour en le disant (node tests/regles-identifiants.test.js --instantane).
// Relevé le 2026-10-24 (pulse 0.50, tâche 2.3 du refactoring d'optimisation) ; clean-code mis à jour le 2026-11-13 (conception en classes, SOLID et patrons de conception, § 5 bis : « Fonctions » devient « Fonctions et méthodes », règles métier en méthodes) ; composants et experience le 2026-11-16 (pulse 0.60 : les états d'une vue, le comportement des formulaires, le clavier et le focus passent de composants.md § 6 à 8 à la nouvelle famille experience.md, composants.md y renvoie) ; clean-code le 2026-11-16 (pulse 0.61 : § 5 et § 5 bis assouplis, abstraction et patron quand leur problème est présent ; checklist de relecture « SOLID tenu sans sur-construction ») ; tests/cas-limites.md le 2026-11-16 (pulse 0.62 : les familles de cas limites du plan) ; tout l'instantané le 2026-12-29 (consignes traduites en anglais : chaque identifiant figé a son équivalent anglais, même nombre et même ordre par fichier et par sorte ; seul ajout : la case « With a component framework » de composants.md, déjà dans le texte français mais pas encore figée).
// Lancer : node --test plugins/pulse-vibe/tests/regles-identifiants.test.js
"use strict";
require("../../../outils/dossier-jetable");

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const REF = path.join(__dirname, "..", "references");
const MARQUEURS = { "qualite/README.md": ["**Selection rule**"] };
const debut = (l) => l.trim().slice(0, 50);

/** Ce qui identifie les règles d'un fichier de references/ (blocs de code exclus). */
function relever(chemin) {
  const lignes = fs.readFileSync(path.join(REF, chemin), "utf8").split("\n");
  const r = { titres: [], numerotes: [], cases: [], balises: [], securitePar: {} };
  let bloc = false;
  let section = "(avant le premier titre)";
  for (const l of lignes) {
    if (/^\s*```/.test(l)) { bloc = !bloc; continue; }
    if (bloc) continue;
    if (/^#{2,4} /.test(l)) { r.titres.push(l); section = l; }
    else if (/^\d+\. /.test(l)) r.numerotes.push(debut(l));
    else if (/^\s*- \[ \] /.test(l)) r.cases.push(debut(l));
    for (const m of l.matchAll(/\b(?:id|name)="([^"]+)"/g)) r.balises.push(m[0]);
    for (const m of l.matchAll(/\bS\d{1,2}\b/g)) (r.securitePar[section] ||= new Set()).add(m[0]);
  }
  r.securitePar = Object.fromEntries(Object.entries(r.securitePar).map(([k, v]) => [k, [...v].sort((a, b) => a.slice(1) - b.slice(1))]));
  r.marqueurs = (MARQUEURS[chemin] || []).filter((m) => lignes.join("\n").includes(m));
  return r;
}

const fichiers = () =>
  ["qualite", "tests"].flatMap((d) => fs.readdirSync(path.join(REF, d)).filter((f) => f.endsWith(".md")).map((f) => `${d}/${f}`).sort()).concat("checklist-securite.md");

if (process.argv.includes("--instantane")) {
  console.log(JSON.stringify(Object.fromEntries(fichiers().map((f) => [f, relever(f)])), null, 1));
  process.exit(0);
}

const INSTANTANE = {
 "qualite/README.md": {
  "titres": [],
  "numerotes": [
   "1. **Check in the project before using**: a file, ",
   "2. **Technology, organization and commands**: « Pi",
   "3. **Priority** in case of conflict: existing code"
  ],
  "cases": [],
  "balises": [],
  "securitePar": {
   "(avant le premier titre)": [
    "S1",
    "S13"
   ]
  },
  "marqueurs": [
   "**Selection rule**"
  ]
 },
 // Critères de relecture (« During review ») : déplacés dans agents/reviewer.md, contrôlés par coherence.test.js.
 "qualite/clean-code.md": {
  "titres": [
   "## 1. Principles",
   "### Numeric limits",
   "## 2. Naming",
   "## 3. Constants: no magic value",
   "## 4. Functions and methods",
   "## 5. Testability, coupling and business rules",
   "### Business rules: a single place, no outside dependency",
   "### Testable",
   "### Loose coupling",
   "## 5 bis. Classes, SOLID and design patterns",
   "## 6. Comments: explain the why",
   "## 7. Typing and data contracts",
   "## 8. Error handling",
   "## 9. Asynchronous code",
   "## 10. Code organization",
   "## 11. Separate server and client",
   "## 12. Dependencies",
   "## 13. Configuration",
   "## 14. Project check tools",
   "## 15. Anti-patterns",
   "## 16. Checklist"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each import points to a module that exists o",
   "- [ ] Methods and functions ≤ 30 lines, ≤ 3 nestin",
   "- [ ] Files placed according to the existing code,",
   "- [ ] Explicit names, booleans `is/has/should`, ea",
   "- [ ] Each business rule is a named method, writte",
   "- [ ] Decisions are pure calculations; time, rando",
   "- [ ] Logic is in classes (§5 bis), state encapsul",
   "- [ ] Business rules have their tests (nominal, li",
   "- [ ] Dependencies point toward the business; exte",
   "- [ ] Comment at the top of the file; comments in ",
   "- [ ] Strict types if the language allows it, othe",
   "- [ ] Each error is handled or propagates to the p",
   "- [ ] Asynchronous operations all awaited or handl",
   "- [ ] Server code and client code separated; secre",
   "- [ ] Each added dependency or configuration optio",
   "- [ ] Automatic checks of « Commandes du projet » "
  ],
  "balises": [],
  "securitePar": {
   "### Business rules: a single place, no outside dependency": [
    "S5"
   ],
   "## 8. Error handling": [
    "S11"
   ],
   "## 11. Separate server and client": [
    "S5"
   ],
   "## 12. Dependencies": [
    "S8"
   ]
  },
  "marqueurs": []
 },
 "qualite/code-concepts.md": {
  "titres": [],
  "numerotes": [],
  "cases": [],
  "balises": [
   "id=\"KISS\"",
   "name=\"Keep It Simple, Stupid\"",
   "id=\"DRY\"",
   "name=\"Don't Repeat Yourself\"",
   "id=\"YAGNI\"",
   "name=\"You Ain't Gonna Need It\"",
   "id=\"SOLID\"",
   "name=\"SOLID Design Principles\"",
   "id=\"SRP\"",
   "name=\"Single Responsibility Principle\"",
   "id=\"OCP\"",
   "name=\"Open/Closed Principle\"",
   "id=\"LSP\"",
   "name=\"Liskov Substitution Principle\"",
   "id=\"ISP\"",
   "name=\"Interface Segregation Principle\"",
   "id=\"DIP\"",
   "name=\"Dependency Inversion Principle\"",
   "id=\"SoC\"",
   "name=\"Separation of Concerns\"",
   "id=\"bloaters\"",
   "name=\"Bloaters\"",
   "id=\"long_method\"",
   "id=\"large_class\"",
   "id=\"long_parameter_list\"",
   "id=\"primitive_obsession\"",
   "id=\"data_clumps\"",
   "id=\"oo_abusers\"",
   "name=\"Object-Orientation Abusers\"",
   "id=\"switch_statements\"",
   "id=\"refused_bequest\"",
   "id=\"temporary_field\"",
   "id=\"change_preventers\"",
   "name=\"Change Preventers\"",
   "id=\"divergent_change\"",
   "id=\"shotgun_surgery\"",
   "id=\"parallel_inheritance\"",
   "id=\"dispensables\"",
   "name=\"Dispensables\"",
   "id=\"dead_code\"",
   "id=\"speculative_generality\"",
   "id=\"lazy_class\"",
   "id=\"duplicate_code\"",
   "id=\"comments\"",
   "id=\"couplers\"",
   "name=\"Couplers\"",
   "id=\"feature_envy\"",
   "id=\"inappropriate_intimacy\"",
   "id=\"message_chains\"",
   "id=\"middle_man\"",
   "id=\"composing_methods\"",
   "name=\"Composing Methods\"",
   "id=\"extract_method\"",
   "id=\"inline_method\"",
   "id=\"extract_variable\"",
   "id=\"replace_temp_with_query\"",
   "id=\"moving_features\"",
   "name=\"Moving Features\"",
   "id=\"move_method\"",
   "id=\"move_field\"",
   "id=\"extract_class\"",
   "id=\"inline_class\"",
   "id=\"hide_delegate\"",
   "id=\"organizing_data\"",
   "name=\"Organizing Data\"",
   "id=\"replace_primitive_with_object\"",
   "id=\"replace_magic_number\"",
   "id=\"encapsulate_field\"",
   "id=\"replace_type_code_with_class\"",
   "id=\"simplifying_conditionals\"",
   "name=\"Simplifying Conditionals\"",
   "id=\"decompose_conditional\"",
   "id=\"consolidate_conditional\"",
   "id=\"replace_nested_with_guard\"",
   "id=\"replace_conditional_with_polymorphism\"",
   "id=\"introduce_null_object\"",
   "id=\"simplifying_calls\"",
   "name=\"Simplifying Method Calls\"",
   "id=\"rename_method\"",
   "id=\"introduce_parameter_object\"",
   "id=\"preserve_whole_object\"",
   "id=\"replace_parameter_with_method\"",
   "id=\"separate_query_from_modifier\""
  ],
  "securitePar": {},
  "marqueurs": []
 },
 "qualite/composants.md": {
  "titres": [
   "## 1. Presentation and orchestration",
   "## 2. Component levels",
   "## 3. State",
   "## 4. Centralized data access",
   "## 5. Data flow",
   "## 6. The states of a view",
   "## 7. Forms",
   "## 8. Accessibility",
   "## 9. Naming",
   "## 10. Splitting and grouping",
   "## 11. Component inputs and composition",
   "## 12. Tests",
   "## 13. Display security",
   "## 14. Checklist (implementation and review)"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each imported module exists or was created i",
   "- [ ] With a component framework: each component i",
   "- [ ] Presentation components receive ready data a",
   "- [ ] Only orchestration reads state, calls the da",
   "- [ ] Single source of truth; derived state comput",
   "- [ ] Data access centralized per feature; service",
   "- [ ] Data flows down, events flow up through call",
   "- [ ] Each view that loads data plugs in its state",
   "- [ ] Forms: browser and server validation with th",
   "- [ ] Accessibility: semantic structure, labels, p",
   "- [ ] Inputs displayed as text, never inserted as ",
   "- [ ] Proportionate splitting, grouped by feature;",
   "- [ ] Automatic checks of « Commandes du projet » "
  ],
  "balises": [],
  "securitePar": {
   "## 7. Forms": [
    "S5"
   ],
   "## 13. Display security": [
    "S6"
   ],
   "## 14. Checklist (implementation and review)": [
    "S6"
   ]
  },
  "marqueurs": []
 },
 "qualite/experience.md": {
  "titres": [
   "## 1. The states of each view",
   "## 2. Error messages",
   "## 3. Perceived latency",
   "## 4. Undo rather than confirm",
   "## 5. Forms",
   "## 6. Keyboard and focus",
   "## 7. Real data",
   "## 8. Interface wording",
   "## 9. Checklist (implementation and final review)"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each view that loads data has its loading, e",
   "- [ ] Each error message says what happened and wh",
   "- [ ] The user's input and work stay in place afte",
   "- [ ] Waiting indicator beyond about 300 ms, skele",
   "- [ ] Reversible action: « Annuler » rather than a",
   "- [ ] Forms: validation on leaving the field, then",
   "- [ ] Everything can be done with the keyboard; Es",
   "- [ ] Views checked with 0, 1 and many items, a ve",
   "- [ ] Buttons as verb + object; words from the glo"
  ],
  "balises": [],
  "securitePar": {
   "## 2. Error messages": [
    "S11"
   ],
   "## 5. Forms": [
    "S5"
   ]
  },
  "marqueurs": []
 },
 "qualite/organisation.md": {
  "titres": [
   "## 1. When to apply this guide",
   "## 2. Naming files and folders",
   "### Exceptions: when the language or tool imposes something else",
   "## 3. Suffix catalog",
   "## 4. The repository root",
   "## 5. The code: progressive tiers, split by feature",
   "### Tier 1 — simple",
   "### Tier 2 — business",
   "### Tier 3 — hexagonal",
   "### Choose and change tier",
   "## 6. Dependency rules",
   "### A feature's public index",
   "## 7. Tests",
   "## 8. Anti-patterns",
   "## 9. Checklist"
  ],
  "numerotes": [
   "1. **The existing code**: in a project that alread",
   "2. **The conventions imposed by the chosen framewo",
   "3. **« Organisation des fichiers » of `docs/techni",
   "4. **This guide**: it serves to **decide** « Organ"
  ],
  "cases": [
   "- [ ] Each new file is at the location set by « Or",
   "- [ ] Name in kebab-case, with a suffix from the c",
   "- [ ] Code arranged by feature, then by layer (§5)",
   "- [ ] Imports in the allowed direction (§6): the d",
   "- [ ] Tests with the same name plus `.test`, at th",
   "- [ ] Existing organization followed, no file move"
  ],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "qualite/securite-code.md": {
  "titres": [
   "## Guiding principle",
   "## When to apply what",
   "## 1. Server validation by allowlist (S5)",
   "## 2. Access control on each read and write (S3, S4)",
   "## 3. Access rules at data level",
   "## 4. Honeypot field and minimum delay (S10)",
   "## 5. Rate limiting (S10)",
   "## 6. Request origin and CSRF (S4, S10)",
   "## 7. Passwords and authentication (S1, S5, S11)",
   "## 8. Anti-bot (S10)",
   "## 9. Secrets (S1, S2)",
   "## 10. Responses, HTTP codes and log (S11, S9)",
   "## 11. Display without injection (S6)",
   "## 12. File upload (S7)",
   "## 13. Skeleton of a secured entry point",
   "## 14. Checklist before delivering"
  ],
  "numerotes": [
   "1. Honeypot field + minimum delay + rate limit: en",
   "2. If spam persists, after the user's agreement: a",
   "3. If the authentication provider offers built-in "
  ],
  "cases": [
   "- [ ] Secrets on the server only, in environment v",
   "- [ ] No secret key in the code sent to the client",
   "- [ ] Access rules active on each table if the dat",
   "- [ ] Each restricted action checks identity (take",
   "- [ ] Each client-side check has its server-side e",
   "- [ ] Inputs displayed as text, never inserted as ",
   "- [ ] Files: type and size checked on the server, ",
   "- [ ] Security libraries recognized, existing, ver",
   "- [ ] Minimal data; stored IPs purged; third-party",
   "- [ ] Public form: honeypot field + minimum delay ",
   "- [ ] Correct HTTP codes, generic messages, no int",
   "- [ ] Security headers in place: see `/pulse:secur",
   "- [ ] Modifying actions: origin checked (CSRF), co",
   "- [ ] Tested \"as a burglar\": empty form, huge text"
  ],
  "balises": [],
  "securitePar": {
   "(avant le premier titre)": [
    "S1",
    "S13"
   ],
   "## When to apply what": [
    "S1",
    "S2",
    "S3",
    "S4",
    "S5",
    "S7",
    "S9",
    "S10",
    "S11",
    "S12",
    "S13"
   ],
   "## 1. Server validation by allowlist (S5)": [
    "S5"
   ],
   "## 2. Access control on each read and write (S3, S4)": [
    "S3",
    "S4"
   ],
   "## 4. Honeypot field and minimum delay (S10)": [
    "S10"
   ],
   "## 5. Rate limiting (S10)": [
    "S9",
    "S10"
   ],
   "## 6. Request origin and CSRF (S4, S10)": [
    "S4",
    "S10"
   ],
   "## 7. Passwords and authentication (S1, S5, S11)": [
    "S1",
    "S5",
    "S11"
   ],
   "## 8. Anti-bot (S10)": [
    "S9",
    "S10"
   ],
   "## 9. Secrets (S1, S2)": [
    "S1",
    "S2"
   ],
   "## 10. Responses, HTTP codes and log (S11, S9)": [
    "S9",
    "S11"
   ],
   "## 11. Display without injection (S6)": [
    "S6"
   ],
   "## 12. File upload (S7)": [
    "S7"
   ],
   "## 14. Checklist before delivering": [
    "S1",
    "S2",
    "S3",
    "S4",
    "S5",
    "S6",
    "S7",
    "S8",
    "S9",
    "S10",
    "S11",
    "S12",
    "S13"
   ]
  },
  "marqueurs": []
 },
 "tests/README.md": {
  "titres": [],
  "numerotes": [
   "1. **Tool and commands**: the test tool, the comma",
   "2. **Location and naming of test files**: `qualite",
   "3. **Testable code** (deciding / acting separated,",
   "4. **In Pulse**: the spec's Gherkin scenarios desc",
   "5. **Priority** in a conflict: existing code and t"
  ],
  "cases": [],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "tests/bout-en-bout.md": {
  "titres": [
   "## 1. Characteristics",
   "## 2. Which journeys",
   "## 3. Write an end-to-end test",
   "## 4. Stability",
   "## 5. After a deployment",
   "## 6. Checklist"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each test matches a critical journey or a de",
   "- [ ] Elements located by role, accessible name or",
   "- [ ] No fixed pause; wait for an observable state",
   "- [ ] Data created and cleaned up by the test, or ",
   "- [ ] No real call to a third-party service (payme",
   "- [ ] Screenshot and trace kept on failure."
  ],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "tests/cas-limites.md": {
  "titres": [
   "## 1. The families",
   "## 2. Select and prove",
   "## 3. Checklist"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each family of § 1 was gone through for the ",
   "- [ ] Each case says what the user experiences; an",
   "- [ ] Each case has its task and its proof (test a",
   "- [ ] Each test of a case checks an observable beh"
  ],
  "balises": [],
  "securitePar": {
   "## 1. The families": [
    "S3",
    "S4"
   ]
  },
  "marqueurs": []
 },
 "tests/ecrire-un-test.md": {
  "titres": [
   "## 1. F.I.R.S.T: the five qualities of a test",
   "## 2. Structure: « Fonctionnalité / Règle / Exemple »",
   "## 3. The test body: « Étant donné / Quand / Alors »",
   "## 4. The SUT object: a test that reads like a sentence",
   "## 5. Z.O.M.B.I.E.S: the list of cases to cover",
   "## 6. Test data",
   "## 7. Assertions",
   "## 8. Test doubles",
   "### Where to double",
   "### The five kinds",
   "## 9. Setup and cleanup",
   "## 10. Expected errors",
   "## 11. Warning signs",
   "## 12. Checklist",
   "## 13. Vocabulary"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] The behavior to prove is phrased in one busi",
   "- [ ] The test level is chosen: the lowest one suf",
   "- [ ] The relevant Z.O.M.B.I.E.S cases are listed.",
   "- [ ] The necessary data and doubles are identifie",
   "- [ ] « Fonctionnalité / Règle / Exemple », titles",
   "- [ ] « Étant donné / Quand / Alors », a single ac",
   "- [ ] New SUT per test as soon as there is setup; ",
   "- [ ] Doubles at the boundaries only.",
   "- [ ] Nominal case **and** refused cases.",
   "- [ ] Each test was seen failing for the right rea",
   "- [ ] The suite passes, in any order, and stays fa",
   "- [ ] Business rules and critical journeys are cov",
   "- [ ] An unusual test scenario carries a comment e"
  ],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "tests/gherkin.md": {
  "titres": [
   "## 1. The French keywords",
   "## 2. Write a good scenario",
   "## 3. Choose the examples",
   "## 4. Tags",
   "## 5. Full example",
   "## 6. From scenario to test"
  ],
  "numerotes": [],
  "cases": [],
  "balises": [],
  "securitePar": {
   "## 4. Tags": [
    "S1",
    "S13"
   ]
  },
  "marqueurs": []
 },
 "tests/integration.md": {
  "titres": [
   "## 1. Characteristics",
   "## 2. What to test in integration",
   "## 3. Setup, cleanup and data",
   "## 4. Outages and errors",
   "## 5. Checklist"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each integration test proves an assembly tha",
   "- [ ] Dedicated test database, reset between two t",
   "- [ ] Third-party services doubled; no real outsid",
   "- [ ] Entry points: authorized, not logged in and ",
   "- [ ] Resources closed after each test (connection"
  ],
  "balises": [],
  "securitePar": {
   "## 2. What to test in integration": [
    "S1",
    "S13"
   ]
  },
  "marqueurs": []
 },
 "tests/strategie.md": {
  "titres": [
   "## 1. The pyramid",
   "## 2. Choose the level",
   "## 3. Coverage",
   "## 4. When to run what"
  ],
  "numerotes": [],
  "cases": [],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "tests/tdd.md": {
  "titres": [
   "## 1. The cycle: red, green, refactor",
   "## 2. The 5 steps to write an example",
   "### Step 1: tell the story with a concrete example",
   "### Step 2: write the story in DAMP code",
   "### Step 3: write the « Alors » with the expected value hard-coded",
   "### Step 4: connect the « Quand » to the « Alors »",
   "### Step 5: connect the « Étant donné » to the « Quand »",
   "## 3. Grow the code through examples",
   "## 4. Order of examples: Z.O.M.B.I.E.S",
   "## 5. Key rules"
  ],
  "numerotes": [
   "1. **Zero**: no invoice to examine, empty reminder",
   "2. **One**: one overdue invoice, one reminder.",
   "3. **Many**: several invoices, some overdue: remin",
   "4. **Boundary**: due today, due yesterday.",
   "5. **Interface**: exact shape of the reminder retu",
   "6. **Exceptions**: invoice without a due date, cle"
  ],
  "cases": [],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "tests/test-manuel.md": {
  "titres": [
   "## 1. Prepare the sheet",
   "## 2. Example sheet: create, view, edit, delete",
   "### Créer",
   "### Consulter",
   "### Modifier",
   "### Supprimer",
   "### Erreurs",
   "### Affichage",
   "### Rapidité et propreté",
   "## 3. Browser check by the assistant",
   "## 4. Expected result before validating"
  ],
  "numerotes": [
   "1. Open the feature.",
   "2. Follow the journeys of the sheet.",
   "3. Try the edge cases and refused cases.",
   "4. Check the display at several screen sizes.",
   "5. Check basic accessibility: keyboard navigation,"
  ],
  "cases": [
   "- [ ] Le formulaire s'ouvre.",
   "- [ ] Tous les champs se remplissent.",
   "- [ ] Une saisie invalide affiche un message à côt",
   "- [ ] Un champ obligatoire vide empêche l'enregist",
   "- [ ] Un message confirme l'enregistrement.",
   "- [ ] L'application mène à la bonne page après l'e",
   "- [ ] Le nouvel élément apparaît dans la liste.",
   "- [ ] La liste s'affiche correctement.",
   "- [ ] Chaque élément est visible.",
   "- [ ] La page de détail montre toutes les informat",
   "- [ ] Un indicateur de chargement apparaît pendant",
   "- [ ] Sans aucun élément, un message explique que ",
   "- [ ] Le formulaire s'ouvre avec les valeurs actue",
   "- [ ] Les changements s'enregistrent.",
   "- [ ] Une saisie invalide est refusée avec un mess",
   "- [ ] Un message confirme la modification.",
   "- [ ] Les nouvelles valeurs s'affichent.",
   "- [ ] Une confirmation est demandée avant de suppr",
   "- [ ] La suppression fonctionne.",
   "- [ ] Un message confirme la suppression.",
   "- [ ] L'élément disparaît de la liste.",
   "- [ ] Sans connexion internet, un message clair s'",
   "- [ ] Une erreur du serveur affiche un message com",
   "- [ ] Les erreurs de saisie s'affichent à côté des",
   "- [ ] Les notifications de succès apparaissent pui",
   "- [ ] Sur téléphone, tout est lisible et utilisabl",
   "- [ ] Sur tablette, tout est lisible et utilisable",
   "- [ ] Sur ordinateur, la mise en page est correcte",
   "- [ ] Le mode sombre fonctionne (si prévu).",
   "- [ ] Un indicateur de chargement apparaît pendant",
   "- [ ] Les boutons sont désactivés pendant un envoi",
   "- [ ] La page s'affiche en moins de 2 secondes.",
   "- [ ] La console du navigateur ne montre ni erreur",
   "- [ ] Les interactions sont fluides."
  ],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "tests/unitaires.md": {
  "titres": [
   "## 1. Characteristics",
   "## 2. What to test in unit tests",
   "## 3. Examples",
   "### Pure business rule: direct call",
   "### Use case: SUT and doubles at the boundaries",
   "## 4. Interface",
   "## 5. Server-side code",
   "## 6. Checklist"
  ],
  "numerotes": [],
  "cases": [
   "- [ ] Each business rule has its examples: nominal",
   "- [ ] No test touches a database, the network, fil",
   "- [ ] Doubles are limited to the boundaries; the p",
   "- [ ] The complete unit suite runs in a few second"
  ],
  "balises": [],
  "securitePar": {},
  "marqueurs": []
 },
 "checklist-securite.md": {
  "titres": [
   "## S1 – Secrets out of the code",
   "## S2 – Client-side keys (if the application calls a service with a key)",
   "## S3 – Data access control (if the application has a shared database or accounts)",
   "## S4 – Restricted pages and actions (if the application has accounts or roles)",
   "## S5 – Input validation",
   "## S6 – Injection-free display (XSS)",
   "## S7 – Files (if the application stores uploaded files)",
   "## S8 – Dependencies",
   "## S9 – Personal data",
   "## S10 – Abuse and costs",
   "## S11 – Error messages",
   "## S12 – Security headers (if the application is served over the web)",
   "## S13 – CSRF, sessions and cookies (if the application has accounts or actions that modify data)",
   "## Burglar sheet (manual tests, no technical skill needed)"
  ],
  "numerotes": [
   "1. **Sans être connecté** : en navigation privée, ",
   "2. **Changer de compte** : connectez-vous avec le ",
   "3. **Action interdite** : avec un compte simple, e",
   "4. **Secrets** : sur le dépôt en ligne, ouvrez les",
   "5. **Formulaire malmené** : envoyez un formulaire ",
   "6. **Doublon** : essayez de faire deux fois la mêm",
   "7. **Déconnexion** : déconnectez-vous, revenez en "
  ],
  "cases": [],
  "balises": [],
  "securitePar": {
   "## S1 – Secrets out of the code": [
    "S1"
   ],
   "## S2 – Client-side keys (if the application calls a service with a key)": [
    "S2"
   ],
   "## S3 – Data access control (if the application has a shared database or accounts)": [
    "S3"
   ],
   "## S4 – Restricted pages and actions (if the application has accounts or roles)": [
    "S4"
   ],
   "## S5 – Input validation": [
    "S5"
   ],
   "## S6 – Injection-free display (XSS)": [
    "S6"
   ],
   "## S7 – Files (if the application stores uploaded files)": [
    "S7"
   ],
   "## S8 – Dependencies": [
    "S8"
   ],
   "## S9 – Personal data": [
    "S9"
   ],
   "## S10 – Abuse and costs": [
    "S10"
   ],
   "## S11 – Error messages": [
    "S11"
   ],
   "## S12 – Security headers (if the application is served over the web)": [
    "S12"
   ],
   "## S13 – CSRF, sessions and cookies (if the application has accounts or actions that modify data)": [
    "S13"
   ]
  },
  "marqueurs": []
 }
};

for (const [chemin, attendu] of Object.entries(INSTANTANE)) {
  test(`${chemin} : aucun identifiant de règle n'a disparu`, () => {
    const actuel = relever(chemin);
    for (const cle of ["titres", "numerotes", "cases", "balises", "marqueurs"]) {
      for (const x of attendu[cle]) assert.ok(actuel[cle].includes(x), `${cle} disparu : ${x}`);
    }
    for (const [section, points] of Object.entries(attendu.securitePar)) {
      for (const s of points) assert.ok((actuel.securitePar[section] || []).includes(s), `${s} n'est plus dans la section ${section}`);
    }
  });
}

test("l'instantané couvre chaque fichier de references/qualite et references/tests, et la checklist sécurité", () => {
  assert.deepStrictEqual(Object.keys(INSTANTANE).sort(), fichiers().sort());
});

test("la checklist sécurité garde ses treize points S1 à S13 et la fiche du cambrioleur", () => {
  const titres = relever("checklist-securite.md").titres;
  for (let n = 1; n <= 13; n++) assert.ok(titres.some((t) => t.startsWith(`## S${n} – `)), `## S${n} – …`);
  assert.ok(titres.some((t) => t.startsWith("## Burglar sheet")));
});
