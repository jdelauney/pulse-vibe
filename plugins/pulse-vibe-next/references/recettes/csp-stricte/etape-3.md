### 3. The nonce on library `<style>`

sonner (toast messages) writes its `<style>` as soon as it loads, through `document.createElement("style")`, without a nonce option. If this `<style>` is blocked, the messages lose their styling and the console shows "Refused to apply inline style".

The module below sets the page's nonce on every `<style>` **created by the site's code**. HTML read by the browser (`innerHTML`, `dangerouslySetInnerHTML`) does not go through `createElement`: a `<style>` injected through a flaw stays blocked. The nonce is read on a Next.js script: the browser empties the `nonce` attribute, but the `.nonce` property keeps its value. In development, no script has a nonce: the module does nothing.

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

Load this module **before** sonner, as the first import of `src/components/ui/sonner.tsx`:

<!-- ajout: src/components/ui/sonner.tsx après: "use client" -->
```tsx

// Recette csp-stricte : avant sonner, qui écrit son <style> dès son chargement.
import "@src/lib/securite/style-nonce"
```

If a library added later writes its styles (vaul, input-otp, motion): import this module before it, as the first import of the component that uses it. To find out whether a library is concerned:

```bash
grep -rl "createElement(.style.)" node_modules/<paquet> --include=*.js --include=*.mjs
```
