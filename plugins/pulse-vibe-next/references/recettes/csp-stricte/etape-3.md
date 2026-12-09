### 3. Le nonce sur les `<style>` des bibliothèques

sonner (les messages « toast ») écrit son `<style>` dès son chargement, par `document.createElement("style")`, sans moyen de lui donner un nonce. Bloqué, il laisse les messages sans mise en forme, et la console affiche « Refused to apply inline style ».

Ce module pose le nonce de la page sur chaque `<style>` **créé par du code** du site. Le HTML lu par le navigateur (`innerHTML`, `dangerouslySetInnerHTML`), lui, ne passe pas par `createElement` : un `<style>` injecté par une faille reste bloqué. Le nonce se lit sur un script de Next.js : le navigateur vide l'attribut `nonce`, mais la propriété `.nonce` garde sa valeur. En développement, aucun script n'a de nonce : le module ne fait rien.

<!-- fichier: src/lib/securite/style-nonce.ts -->
```ts
// src/lib/securite/style-nonce.ts
// Recette csp-stricte : pose le nonce de la page sur chaque <style> créé par document.createElement.
const SCRIPT_AVEC_NONCE = "script[nonce]";

type Createur = Pick<Document, "createElement">;

/** Le nonce de la page, lu sur un script de Next.js ("" sans nonce). */
export function nonceDeLaPage(doc: Pick<Document, "querySelector">): string {
  return doc.querySelector<HTMLScriptElement>(SCRIPT_AVEC_NONCE)?.nonce ?? "";
}

/** Fait porter le nonce à chaque <style> créé ensuite par createElement. */
export function noncerLesStylesCrees(nonce: string, cible: Createur): void {
  const creer = cible.createElement;
  cible.createElement = function (
    this: Document,
    nom: string,
    options?: ElementCreationOptions,
  ): HTMLElement {
    const element = creer.call(this, nom, options);
    if (nom.toLowerCase() === "style") element.setAttribute("nonce", nonce);
    return element;
  } as Createur["createElement"];
}

if (typeof document !== "undefined") {
  const nonce = nonceDeLaPage(document);
  if (nonce) noncerLesStylesCrees(nonce, Document.prototype);
}
```

Le module doit se charger **avant** sonner : en premier import du composant qui l'importe.

<!-- ajout: src/components/ui/sonner.tsx après: "use client" -->
```tsx

// Recette csp-stricte : avant sonner, qui écrit son <style> dès son chargement.
import "@src/lib/securite/style-nonce"
```

Une bibliothèque ajoutée plus tard qui écrit ses styles (vaul, input-otp, motion) : importez-la dans un composant qui charge ce module en premier, ou après lui. Pour repérer celles du projet :

```bash
grep -rl "createElement(.style.)" node_modules/<paquet> --include=*.js --include=*.mjs
```
