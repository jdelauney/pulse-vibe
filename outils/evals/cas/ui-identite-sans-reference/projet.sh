#!/usr/bin/env bash
# Outil d'un développeur, décrit en une phrase, sans référence, sans charte et sans histoire à raconter.
# /pulse:ui identite doit proposer elle-même deux idées distinctes, tirées de l'objet et du geste de l'outil.
. "$(dirname "$0")/../_communs/projet.sh"

git rm -rq index.html docs/user-stories.md aidd_docs/tasks/tenir-liste
printf '# Brief – Journaux\n\nUn outil pour filtrer les journaux de mes serveurs.\n' > docs/brief.md
printf '# PRD – Journaux\n\n## Première version\n\n- **Indispensable** : ouvrir un journal, filtrer ses lignes par mot et par gravité.\n\n## Être trouvé\n\nNon : outil privé.\n' > docs/prd.md
sed -i -e 's/Liste de courses/Journaux/g' -e 's/Une liste de courses partagée dans le navigateur/Un outil pour filtrer les journaux de serveurs/' -e 's/Jamais programmé/Développeur/' CLAUDE.md
sed -i -e 's/Liste de courses/Journaux/g' -e 's/^Faite : .*/À faire./' -e 's/les règles de la liste/le filtre des lignes/' docs/technical.md

git add -A
git -c user.email=essai@example.com -c user.name=essai commit -q -m "docs: outil de lecture des journaux"
