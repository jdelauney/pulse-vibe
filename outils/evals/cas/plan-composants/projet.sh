#!/usr/bin/env bash
# La même liste de courses, en React : l'organisation du projet nomme un dossier par écran, sans parler des niveaux
# de composants. Un plan suivait ce silence et rangeait tous les composants dans le même dossier.
. "$(dirname "$0")/../_communs/projet.sh"
sed -i 's/^- \*\*Pile\*\* :.*/- **Pile** : React, TypeScript et Vite ; tests avec Vitest/' CLAUDE.md
sed -i -e 's/^HTML, CSS et JavaScript, sans bibliothèque\./React, TypeScript et Vite./' \
  -e 's#^- `index.html` : la page.*#- `src/app.tsx` : l’application ; `src/features/` : un dossier par écran ; tests à côté du code (`*.test.ts`).#' \
  -e 's/`node --test`/`npx vitest run`/' -e 's/`npx serve .`, puis ouvrir http:\/\/localhost:3000/`npm run dev`/' \
  -e 's/^Faite : `index.html` existe\./Faite : `src\/app.tsx` existe./' docs/technical.md
mkdir -p src
printf 'export function App() {\n  return <main>Liste de courses</main>;\n}\n' > src/app.tsx
printf '{ "name": "liste", "private": true, "type": "module", "scripts": { "dev": "vite" }, "dependencies": { "react": "19.2.0", "react-dom": "19.2.0" } }\n' > package.json
rm -f index.html
if [ -d .git ]; then git add -A && git -c user.name=essai -c user.email=essai@exemple.fr commit -qm "chore: application React"; fi
