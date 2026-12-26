# Le thème : du brandkit à shadcn

Le thème vit dans **`app/globals.css`**, en variables CSS que shadcn et Tailwind emploient partout (`bg-primary`, `text-muted-foreground`…). Pour traduire l'identité, remplacer les valeurs de ces variables : les composants suivent seuls.

## Correspondance

Les valeurs viennent du brandkit retenu : `pulse-aidd brandkit css` (fichier `docs/design/identite/retenue/brandkit.json`) donne les nuances en OKLCH et les rôles ; `docs/design.md` (§ 6 à 8) en est le résumé.

| Rôle du brandkit | Variables de `:root` dans `globals.css` |
|---|---|
| `--fond` | `--background` |
| `--surface` (cartes, menus) | `--card`, `--popover` |
| `--texte` | `--foreground`, `--card-foreground`, `--popover-foreground` |
| `--texte-secondaire` | `--muted-foreground` |
| `--accent` (action principale) | `--primary` ; `--texte-sur-accent` → `--primary-foreground` ; `--focus` → `--ring` (voir règle 2) |
| `--accent-doux` (survols, zones calmes) | `--secondary`, `--muted`, `--accent` (et leurs `-foreground` : `--texte`) |
| `--erreur` | `--destructive` |
| `--filet` ; `--contour` | `--border` ; `--input` |
| Graphiques (s'il y en a) | `--chart-1` à `--chart-5` |
| `--rayon-controle` | `--radius` (les autres rayons en découlent) |
| Police du texte | `pulse-aidd pile police "<famille>"` (rôle `texte` : `--font-sans`) |
| Police des titres | `pulse-aidd pile police "<famille>" --role titres` (`--font-heading`) |
| Mouvement (`--duree-*`, `--courbe-*`, `--decalage`) | `:root` tels quels ; `--ease-entree` et `--ease-sortie` dans `@theme inline` (`mouvement.md`) |
| Titre d'affiche (`--typo-affiche-*`, vitrine) | `:root` tels quels ; la classe `.affiche` de `pulse-aidd brandkit css` dans `globals.css`, sous `@layer components` |
| Police du code (s'il y en a) | `pulse-aidd pile police "<famille>" --role code` (`--font-mono`) |

Si le projet a une barre latérale : donner à `--sidebar-*` les valeurs de fond, texte, accent et bordure ; `--sidebar-ring` suit toujours `--ring` (règle 2).

## Règles

1. **Valeurs en OKLCH**, comme shadcn : `oklch(0.55 0.18 250)` (luminosité 0 à 1, chroma, teinte en degrés). Le brandkit les donne déjà ainsi ; une identité plus ancienne en hexadécimal se convertit avec `pulse-aidd brandkit oklch <couleur>`, et se note dans « Dans le code » de `docs/design.md`. **Trois couches** (`regles-ui.md` § 1 du cœur) : les nuances du brandkit vont dans `:root`, hors de `@theme inline`, donc sans classe Tailwind ; les rôles shadcn les citent (`--primary: var(--ocre-700);`). Les composants n'emploient ainsi que les rôles.
2. **Contrastes mesurés** avec `pulse-aidd contraste <couleur> <fond>` (transparence comprise : `oklch(0.205 0 0 / 50%)`) : texte sur fond, texte secondaire sur fond et sur surface secondaire (`--muted-foreground` sur `--muted` : onglets, badges), `--primary-foreground` sur `--primary` : 4,5:1 au moins. Couleurs de graphique (`--chart-1` à `--chart-5`) sur `--background` et sur `--card` : 3:1 au moins (critère 1.4.11), dans `:root` et dans `.dark`, qui a ses propres valeurs. `--input` et `--ring` sur `--background` : 3:1 au moins (contours de champs et focus, critère 1.4.11). Pour `--ring`, mesurer le halo de focus, que les composants dessinent à 50 % d'opacité (`ring-ring/50`) : son mélange avec le fond doit atteindre 3:1 ; sur fond clair, prendre en général la nuance la plus foncée de l'accent. Corriger la luminosité d'une valeur trop faible, et dire cette correction à la personne.
3. **Mode sombre** seulement si `docs/design.md` le prévoit. Le squelette livre un bloc `.dark` (contrastes vérifiés) que rien n'active : sans mode sombre, supprimer ce bloc en appliquant le thème. Avec mode sombre : remplir `.dark` (chaque rôle garde la teinte de sa valeur claire, la luminosité s'inverse, et la saturation (chroma) suit la règle des nuances, `regles-ui.md` § 1 du cœur) ; `npm install next-themes` ; dans `app/layout.tsx`, `suppressHydrationWarning` sur `<html>` et `<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>` (de `next-themes`) autour du contenu de `<body>` ; dans `src/components/ui/sonner.tsx`, `const { theme = "system" } = useTheme()` (de `next-themes`) et `theme={theme as ToasterProps["theme"]}` à la place de `theme="light"` ; puis un sélecteur de thème (https://ui.shadcn.com/docs/dark-mode/next).
4. **Les polices sont servies par le site** : `pulse-aidd pile police` les récupère sur Bunny Fonts, copie leurs fichiers dans `public/fonts/`, les déclare dans `app/polices.css` et règle leur rôle dans `@theme inline` de `globals.css` ; la police remplacée perd ses fichiers. Aucune requête vers un autre site à l'affichage, et les en-têtes de sécurité restent fermés (`font-src 'self'`). Le nom de la famille est celui de https://fonts.bunny.net ; graisses par défaut : 400 à 700 pour le texte, 600 et 700 pour les titres (`--graisses 400,600` pour d'autres).
5. **Les composants n'écrivent aucune couleur en dur** : uniquement les rôles (`bg-primary`, `text-destructive`, `border-border`). Une couleur de rôle qui manque devient une variable de plus dans `:root` et `@theme inline`, nommée par son rôle.
6. **Liens dans le texte** : `underline underline-offset-3` et la couleur d'accent (`text-primary`).
7. **Vérifier à l'œil** : `npm run dev`, puis la page d'accueil et un écran avec boutons, champ, carte, message d'erreur ; sur ordinateur et sur téléphone.
8. **Cibles tactiles de 44 px** sur téléphone : le squelette livre boutons et champs à `h-11` (44 px) ; les tailles compactes (`xs`, `sm`, `icon-xs`, `icon-sm`) le restent à partir de `md:`. Un composant réécrit par `npx shadcn add` reprend ces tailles : `src/components/ui/__tests__/cibles-tactiles.test.ts` signale l'écart.
