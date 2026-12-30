# Compose a screen

**Compose a premium page section by section, like a poster or a magazine: each section has its own layout, chosen for what it must show.** Typography, spacing and motion values: `regles-ui.md`; section order of a `vitrine`: `motifs.md` § 7.

Registers: `outil` (to use), `vitrine` (to persuade).

## 1. The target level

A page worthy of a selection of remarkable sites (Awwwards, Siteinspire, Godly):
- **a bold stance from the first screen**: a display title, a strong image, or both, at a surprising scale;
- **sections change shape** as one scrolls, on the same grid and palette;
- **large size gaps** between display, titles and text;
- **motion accompanies reading**: choreographed entrance, scroll reveals, a careful response to every hover, focus and press;
- **every detail comes from a decision**: an alignment, a rule, a caption, a large number.

In `outil`, premium comes from precision: clear master-detail composition, precise typography, controlled density, fast micro-interactions; spectacular compositions stay in `vitrine`.

## 2. The compositions

Choose each section's composition here, according to what it shows, and name it in `note.md`.

| Composition | When | Structure |
|---|---|---|
| **Affiche typographique** | Opening, manifesto, final call | The display title fills the width (6 to 12 columns), short supporting text at bottom right or under an offset baseline |
| **Éditoriale asymétrique** | Story, introduction, proof | Two unequal columns (7/5, 8/4, 5/7); title in the narrow one, text or image in the wide one; generous white space |
| **Plein cadre** | Strong image, mood, proof by image | Edge-to-edge image or video; text in a calm area of the image, contrast measured, or below it as a caption |
| **Bento à tailles variées** | Several features of unequal importance | Grid of blocks in 2 to 4 sizes, one large (2 × 2); each block's content differs (image, number, sentence, screenshot) |
| **Index à filets** | List of services, steps, questions | Full-width rows separated by rules, large title on the left, detail on the right; hover shifts or reveals |
| **Défilement narratif** | A method, a before / after, a demonstration | One column stays fixed (`position: sticky`) while the other scrolls; the fixed image changes at each step |
| **Galerie décalée** | Work, places, products | Images of different formats, staggered, some overflowing the grid; short captions |
| **Chiffre en majesté** | A single numeric proof | A number at display level, a sentence saying what it proves, its source |
| **Bandeau de rupture** | Change rhythm between two dense sections | A single sentence, very large, on a background of the other mood (dark after light) |
| **Maître-détail** (`outil`) | List and record of the same object | List on the left, record on the right on desktop; record as a page on phone |
| **Tableau de bord hiérarchisé** (`outil`) | Tracking an activity | One wide main block (what to do now), smaller secondary blocks, the rest as a list |

## 3. Page rhythm

- **Never the same composition twice in a row**; on a `vitrine` of 5 sections or more, at least 4 different ones.
- **At least one break in scale per `vitrine`**: « Plein cadre », « Affiche typographique » or « Chiffre en majesté ».
- **At least one asymmetric composition** on desktop; keep centering for the poster and the final call.
- **Alternate moods** from one section to the next: light and dark, dense and airy, text and image.
- **One 12-column grid** for all sections: asymmetry and overflows start from its lines.
- **Vary spacing between sections**: more air before a break, less between two related sections.

## 4. Overlaps and framing

- **Overlap with intent**: a title biting into an image, an image straddling two sections, a caption on the edge. Text on an image keeps 4.5:1, measured on the lightest area (solid overlay or calm area).
- **Frame the images**: tight crop on a detail, chosen format (portrait, panoramic), full bleed on one side; one image per idea.
- **On phone**, recompose: asymmetry becomes a margin offset or a different order, full bleed keeps its height, bento becomes one column of varied heights.

## 5. Declare and justify

- The page declares its register on its root tag, for the rendering checks: `<html lang="fr" data-registre="vitrine">` (or `outil`).
- Each mockup's `note.md` contains a **« Plan de composition »**: per section, its name, the chosen composition and the reason in one line.

## 6. Images

- The user's images: `docs/design/images/`, by relative path, with dimensions and alternative text.
- Missing image: its **placeholder** keeps its place and format. `<figure data-provisoire role="img" aria-label="Image à fournir : <sujet, cadrage>">`, a solid palette color and that same text, readable; listed in `note.md`, « À remplacer ».
- Load nothing from another site. Customers, testimonials and product screenshots: real, or absent.
