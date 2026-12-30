# The screen shell

`docs/design/coquille.html` gathers the tool's header, navigation and footer. Each mockup reuses it as is; only the screen content changes from one US to another.

## 1. Produce it (designer, type `coquille`)

- A single file that adapts to the width: phone navigation (bottom tabs or menu) and desktop navigation (top bar or sidebar).
- The common parts of the received retained mockup, same structures, texts and icons, around a `<main>` area containing only the sentence « Contenu de l'écran ».
- A comment at the top of the file: its source (`retenue/` and date), icon set, logo, navigation entries.
- The `<head>` takes the output of `pulse-aidd brandkit css` for the retained brandkit.
- If the shell already exists: complete it (one more navigation entry) and keep the rest as is.
- Checks: `pulse-aidd maquettes verifier docs/design/coquille.html`, then `pulse-aidd maquettes capturer docs/design/coquille.html` (screenshots in `docs/design/captures/`).

## 2. Create or complete it (`/pulse:ui maquettes`)

After `--retenir`, launch a `pulse:designer` agent of type `coquille`, with the `retenue/` folder, when the retained mockup:
- shows common parts (navigation, header) and `docs/design/coquille.html` does not exist yet;
- or changes those parts (one more navigation entry, another header).

With a shell, the variants of a batch differ by the screen content. Navigation becomes an axis of difference only at the user's request: then redo the shell from the retained variant.

## 3. In the code

Write the common parts once, in the shared layout of the chosen stack, from the shell; each screen receives them from there.
