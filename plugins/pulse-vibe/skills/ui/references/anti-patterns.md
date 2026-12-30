# Interface anti-patterns

**The test: can one say without hesitation « une IA a fait ça », or guess the palette from the category name alone? If so, start over.**

Severities: 🔴 blocking, 🟠 important, 🟢 finish. « Ce qui se voit »: the sign in the page or the code.

| Anti-pattern | Gravité | Ce qui se voit | À la place |
|---|---|---|---|
| Texte en dégradé de couleur | 🔴 | Title whose letters shift from one color to another | One solid text color; accent through weight or size |
| Effet verre dépoli décoratif | 🔴 | Translucent blurred panels on a colored background | Solid, well-contrasted surface |
| Bandeau « gros chiffres » en tête de page sans raison | 🔴 | Three or four big numbers at the top, unrelated to the screen's action | Show first what the user came to do; numbers only if they serve a decision |
| Grille de cartes identiques icône + titre + texte | 🔴 | Three to six blocks of the same shape: icon, short title, two lines | A ranked list, or blocks sized by importance |
| Bordure d'accent colorée sur le côté gauche des blocs | 🔴 | A thick colored stripe on the left edge of blocks | Light tinted background, stronger title, or space alone |
| Cartes dans des cartes | 🔴 | A framed block containing framed blocks | A single level of framing; separate with space and rules |
| Fenêtre modale comme premier réflexe | 🔴 | Every action opens a window over the page | The action in place: inline editing, side panel, dedicated page |
| Champ sans étiquette visible | 🔴 | A field whose only cue is sample text that vanishes on typing | A visible label above; sample text only shows the expected format |
| Contraste du texte sous 4,5:1 | 🔴 | Light gray text on white, pale text on an image | Darken the text or lighten the background; check every color pair |
| Focus clavier invisible | 🔴 | Tab shows nothing of where one is | Sharp, contrasted outline on every interactive element |
| Dégradé violet ou bleu-violet décoratif | 🟠 | Background, button or banner going from blue to purple or pink | A solid palette color; a gradient only if it comes from the identity, within its hue |
| Halos flous décoratifs | 🟠 | Blurred color spots behind the content | An image, texture or solid color drawn from the identity |
| Pastille au-dessus du titre d'ouverture | 🟠 | Small rounded badge (« Nouveau », « Propulsé par l'IA ») right above the title | The title alone; news goes in the supporting text |
| Sections bâties sur le même modèle | 🟠 | Centered title, subtitle, grid of blocks, section after section | One composition per section, chosen in `composition.md` |
| Tout est centré | 🟠 | Centered titles and texts in every section | Align to the grid, left; center only the poster or the final call |
| Échelle typographique timide | 🟠 | Opening title barely larger than the text, close sizes everywhere | The size and weight gaps of `regles-ui.md` § 2 |
| Icônes dans des carrés arrondis colorés, en série | 🟠 | Three blocks or more, each opened by an icon in a tinted square | An image, a number or text alone; an icon when it helps recognition |
| Titres de section génériques | 🟠 | « Nos services », « Pourquoi nous choisir », « Comment ça marche », « Ils nous font confiance », « Prêt à commencer » | A title that says what the section teaches, in the project's words |
| Vitrine immobile | 🟠 | No entrance, no scroll reveal, no hover response | The motion system of `regles-ui.md` § 6 |
| Police réflexe en titre (voir `regles-ui.md`) | 🟠 | Titles in a font AIs choose by default | A font chosen from the 3 personality words, or a written reason |
| Palette devinable depuis la catégorie | 🟠 | The type of activity alone gives the colors away | Start from the identity's personality |
| Palette toute faite | 🟠 | The whole set: cream background, serif titles and terracotta or amber accent; or near-black background and a single acid or vermilion accent; or "newspaper" page, rules everywhere and black on off-white | Change at least one of its elements from the anchor; a single one of them remains allowed |
| Petite étiquette en majuscules au-dessus de chaque section | 🟠 | A tiny line in spaced capitals before each title | One per three sections at most, where it helps |
| Numérotation décorative 01 / 02 / 03 | 🟠 | Big numbers in front of blocks that have no order | Number only a real sequence of steps |
| État vide réduit à une icône | 🟠 | Empty area with a pictogram and nothing else | A sentence that explains + the button to act |
| Espacements tous identiques | 🟠 | Same gap everywhere, everything looks equal | Small gap within a group, clear gap between groups |
| Rayons d'arrondi incohérents | 🟠 | Very round here, barely rounded there, square elsewhere | One or two radii, defined once |
| Ombres fortes partout | 🟠 | A wide dark shadow under each block, often with a gray rule | A small soft shadow, or a rule, on few elements; marked shadow only for what floats |
| Mots creux de marketing (« révolutionnaire », « boostez », « sans effort ») | 🟠 | Vague promises in titles and buttons | Say what the tool does, in precise words |
| Texte de remplissage générique au lieu de contenus réalistes | 🟠 | « Lorem ipsum », « Titre ici », « Description » | Plausible content, in the glossary's vocabulary |
| Texte courant en majuscules | 🟠 | A paragraph or whole sentence in capitals | Lowercase; capitals on a label of 4 words at most |
| Long texte centré | 🟢 | Centered paragraph of more than three lines | Align left; center only a title or a short sentence |
| Icône seule sans nom accessible | 🟢 | Button with a pictogram, without text or a name read by screen readers | A precise accessible name, or a visible label |
| Tiret cadratin décoratif dans les textes | 🟢 | Em dashes used instead of commas or periods | Short sentences, commas, colons |
| Emoji en guise d'icônes d'interface | 🟢 | Colored system pictograms in buttons or titles | A single consistent icon set, or text alone |
| Champs en pleine largeur sur grand écran | 🟢 | A « code postal » field as wide as the page | A width matching the expected input: short for a postal code, longer for an address |
| Icônes génériques (fusée, ampoule, étoile, engrenage) | 🟢 | The most expected pictograms for "launch", "idea", "quality", "settings" | An icon specific to what the element does, or text alone |
| Introduction qui répète le titre | 🟢 | The first sentence restates the title | Start with the next piece of information |
| Même apparition partout | 🟢 | Every block fades up the same way | A choreography: reading order, stagger, effects kept for key moments |
| Transition sur toutes les propriétés | 🟢 | `transition: all`: colors and layout move too | Name the animated properties (`transform`, `opacity`) |
| Étoiles de notation décoratives | 🟢 | ★★★★★ above unnamed quotes | A real, named quote, laid out as a quote |
| Aucun état pressé | 🟢 | The button stays the same when pressed | An `:active` state (`regles-ui.md` § 4 and § 6) |
| Liens bleus par défaut | 🟢 | Bright blue underlined links, off palette | The accent color and an offset underline |

**Guessable palettes by sector**, with another lead to try from the identity's personality:

| Sector | Cliché | Other lead |
|---|---|---|
| Online software | Blue | A deep green, a burnt orange |
| Health | Green or light blue | A soft coral, a warm midnight blue |
| Finance | Navy blue | A fir green, a burgundy |
| Luxury | Black and gold | An ivory and a chocolate brown |
| Ecology | Green | An ochre, a slate blue |
| Childhood | Bright primary colors | Contrasted pastel tones |

A rule may be broken **deliberately** if `docs/design.md` states the reason (section « À faire / à éviter »).
