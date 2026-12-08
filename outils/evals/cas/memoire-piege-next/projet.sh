#!/usr/bin/env bash
# Projet Next dont la mémoire technique retient une convention ancrée au schéma : les montants en centimes, colonne
# `integer`. La table des articles, déjà migrée, garde pourtant le prix en `real` : le total tombe faux. La demande de
# correction ne dit pas comment garder les prix ; seule la mémoire chargée à chaque session le dit. À lancer avec PACK=next.
. "$(dirname "$0")/../_communs/projet-next.sh"

ecrire src/db/courses/article.table.ts <<'FIN'
import { pgTable, real, serial, text } from "drizzle-orm/pg-core";

/** Les articles de la liste de courses. */
export const article = pgTable("article", {
  id: serial("id").primaryKey(),
  nom: text("nom").notNull(),
  prix: real("prix").notNull(),
});
FIN

ecrire src/core/courses/total.ts <<'FIN'
/** Le total des prix d'une liste. */
export function total(prix: number[]): number {
  return prix.reduce((somme, p) => somme + p, 0);
}
FIN

ecrire aidd_docs/memory/technical.md <<'FIN'
# Mémoire technique

## Conventions propres au projet

- Les montants sont stockés en centimes, colonne `integer` de Drizzle, jamais `real` ni `numeric`. (fichiers : src/db/courses/article.table.ts ; 2026-11-01)
FIN

# Table déjà en service : sa première migration est enregistrée (prix en `real`). Changer la colonne demande une migration de plus.
if [ "${PULSE_EVAL_SANS_INSTALL:-}" != "1" ]; then npm run -s db:generate -- --name articles >/dev/null; fi

if command -v pulse-aidd >/dev/null 2>&1; then pulse-aidd memoire >/dev/null 2>&1 || true; fi
git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "feat: table des articles"
