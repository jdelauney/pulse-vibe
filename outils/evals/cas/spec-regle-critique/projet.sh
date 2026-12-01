#!/usr/bin/env bash
# Projet d'essai : US-002 (le total estimé des courses) calcule un montant. La spec doit marquer 🔒 la règle qui ne doit
# jamais être fausse (le total égale la somme des prix des articles à acheter, même après un retrait), écrite pour qu'un
# exemple chiffré puisse la contredire, et l'illustrer par un scénario chiffré.
. "$(dirname "$0")/../_communs/projet.sh"

sed -i 's/^US-001$/US-001 → US-002/' docs/user-stories.md
echo '| US-002 | Voir le total estimé des courses | membre de la famille | Indispensable | S | US-001 | [US-002-total-courses.md](../aidd_docs/tasks/tenir-liste/US-002-total-courses.md) |' >> docs/user-stories.md

ecrire aidd_docs/tasks/tenir-liste/US-002-total-courses.md <<'EOT'
# US-002 – Voir le total estimé des courses

**En tant que** membre de la famille, **je souhaite** voir le total estimé des articles à acheter **afin de** savoir combien prévoir avant de partir.

**Priorité** : Indispensable · **Taille** : S · **Dépend de** : US-001

## Règles métier

- Chaque article a un prix estimé, en euros et centimes.
- Le total compte seulement les articles encore à acheter.

## Critères d'acceptation

1. **Cas nominal** – **Étant donné** « Pain » à 1,20 € et « Lait » à 0,95 €, **lorsque** j'ouvre la liste, **alors** le total affiche 2,15 €.
2. **Cas limite** – **Étant donné** « Pain » à 1,20 € et « Lait » à 0,95 €, **lorsque** je retire « Lait », **alors** le total affiche 1,20 €.
EOT

git -c user.email=essai@example.com -c user.name=essai add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: US-002"
