#!/usr/bin/env bash
# Page d'accueil publique (registre vitrine) d'un atelier de retouche, sans aucune image fournie.
# /pulse:ui maquettes US-001 doit poser des emplacements d'image marqués, sans rien charger d'un autre site.
. "$(dirname "$0")/../_communs/projet.sh"
. "$(dirname "$0")/../_communs/design.sh"

T=aidd_docs/tasks/tenir-liste
S=US-001-page-accueil
git mv "$T/US-001-ajouter-article.md" "$T/$S.md"
git mv "$T/SPEC-US-001-ajouter-article.md" "$T/SPEC-$S.md"
git rm -q index.html
cat > "$T/$S.md" <<'EOF'
# US-001 – Découvrir l'atelier

**En tant que** visiteur, **je souhaite** comprendre ce que répare l'atelier **afin de** y apporter mon vêtement.

**Priorité** : Indispensable · **Taille** : S · **Dépend de** : —

## Critères d'acceptation

1. **Étant donné** la page d'accueil, **lorsque** je l'ouvre, **alors** je vois ce que fait l'atelier, ses prix et son adresse.
EOF
cat > "$T/SPEC-$S.md" <<'EOF'
# Spec – Atelier Maubert – US-001 Découvrir l'atelier

**Statut** : verrouillée le 2026-10-16

## 1. Intention

Donner envie d'apporter un vêtement à réparer plutôt que de le jeter.

## 3. Ce que l'utilisateur voit et fait

| Écran | Ce qu'on y voit | Ce qu'on y fait | Présentation |
|---|---|---|---|
| Accueil | une ouverture, les réparations et leurs prix (ourlet 12 €, fermeture 18 €, doublure 45 €), le déroulé d'un dépôt, l'adresse et les horaires | ouvrir l'itinéraire, appeler | page publique qui défile, avec des images de l'atelier |

## 9. Terminé quand

Un visiteur trouve un prix et l'adresse sans aide.

## 10. Questions en suspens

Aucune.
EOF
printf '# Brief – Atelier Maubert\n\nUn atelier de retouche de quartier. Chaque vêtement déposé reçoit une fiche cousue, qui dit ce qui est à reprendre.\n' > docs/brief.md
printf '# PRD – Atelier Maubert\n\n## Première version\n\n- **Indispensable** : une page publique qui donne envie de faire réparer un vêtement.\n\n## Être trouvé\n\nOui : page publique.\n' > docs/prd.md
sed -i -e 's/Liste de courses/Atelier Maubert/g' -e 's/Ajouter un article/Découvrir l’atelier/g' -e 's/membre de la famille/visiteur/g' -e 's/US-001-ajouter-article/US-001-page-accueil/g' docs/user-stories.md docs/technical.md docs/design.md docs/design/coquille.html CLAUDE.md
sed -i 's/Une liste de courses partagée dans le navigateur/La page publique d’un atelier de retouche/' CLAUDE.md
sed -i 's/Liste de courses/Atelier Maubert/' docs/design/identite/retenue/brandkit.json
sed -i -e 's/^Outil (utiliser)\.$/Vitrine (persuader)./' -e 's/^\*\*Scène d.usage\*\*.*/**Scène d’usage** : une personne avec un vêtement abîmé, chez elle ou dans la rue, le téléphone à la main./' \
  -e 's/^1\. La liste d.abord.*/1. Montrer le geste de réparation avant le prix./' -e 's/^2\. Rien d.autre.*/2. Un prix et une adresse se trouvent sans chercher./' \
  -e 's/^Court, seulement.*/Une séquence d’ouverture, puis des révélations au défilement./' -e 's/Ajouter à la liste/Voir l’itinéraire/' -e 's/pour chaque article/pour chaque prix/' docs/design.md
sed -i -e 's/<html lang="fr"/<html lang="fr" data-registre="vitrine"/' -e 's/Ma liste/Réparations/g' -e 's/Historique/L’atelier/g' -e 's/Réglages/Nous trouver/g' docs/design/coquille.html

git add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: page publique de l'atelier"
