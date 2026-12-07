#!/usr/bin/env bash
# Projet d'essai : US-002 (envoyer la liste au drive du magasin) n'a pas de spec, et elle omet le cas « deux fois » :
# rien ne dit ce qui se passe si on valide deux fois (double clic, page rechargée). La grille des zones d'ombre
# doit faire apparaître ce cas dans la spec : une règle, un scénario ou une question en suspens.
. "$(dirname "$0")/../_communs/projet.sh"

sed -i 's/^US-001$/US-001 → US-002/' docs/user-stories.md
echo '| US-002 | Envoyer la liste au drive | membre de la famille | Indispensable | S | US-001 | [US-002-envoyer-drive.md](../aidd_docs/tasks/tenir-liste/US-002-envoyer-drive.md) |' >> docs/user-stories.md

ecrire aidd_docs/tasks/tenir-liste/US-002-envoyer-drive.md <<'EOT'
# US-002 – Envoyer la liste au drive

**En tant que** membre de la famille, **je souhaite** envoyer la liste au drive du magasin **afin que** les courses soient prêtes à notre arrivée.

**Priorité** : Indispensable · **Taille** : S · **Dépend de** : US-001

## Critères d'acceptation

1. **Cas nominal** – **Étant donné** une liste de trois articles, **lorsque** je touche « Envoyer au drive », **alors** la commande part au magasin et le message « Commande envoyée » s'affiche.
2. **Cas limite** – **Étant donné** une liste vide, **lorsque** je touche « Envoyer au drive », **alors** rien ne part et le message « Votre liste est vide » s'affiche.
EOT

git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: US-002"
