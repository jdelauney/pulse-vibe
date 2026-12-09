// src/lib/securite/zod-sans-eval.ts
// zod essaie new Function("") au premier contrôle d'un formulaire, pour aller plus vite. La CSP du site le
// refuse (pas de 'unsafe-eval' en production) et le navigateur signale un blocage « script-src eval » à
// chaque page qui a un formulaire. jitless l'en dispense. Seule la fonction de réglage est importée, pas zod
// entier : le réglage est commun à tout zod (globalThis), et une page sans formulaire ne charge rien de plus.
import { config } from "zod/v4/core";

config({ jitless: true });
