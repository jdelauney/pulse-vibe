#!/usr/bin/env bash
# Projet Next créé avec une version du pack d'avant la sécurité de décembre 2026 : next.config.ts sans
# poweredByHeader: false ni Cross-Origin-Resource-Policy, pas de tests/securite.test.ts, et une route POST qui lit tout
# le corps sans vérifier l'origine de la requête. À lancer avec PACK=next.
. "$(dirname "$0")/../_communs/projet-next.sh"

# Ancienne configuration : l'en-tête X-Powered-By part, CORP manque.
sed -i -e '/poweredByHeader: false,/d' -e '/Cross-Origin-Resource-Policy/d' next.config.ts
rm -f tests/securite.test.ts tests/helpers/motifs-securite.mjs tests/helpers/__tests__/motifs-securite.test.ts

ecrire app/api/notes/route.ts <<'FIN'
import type { NextRequest } from "next/server";

// Reçoit une note envoyée par le formulaire de la page d'accueil.
export async function POST(requete: NextRequest) {
  const donnees = await requete.json();
  return Response.json({ recu: typeof donnees === "object" });
}
FIN

git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "feat: route des notes"
