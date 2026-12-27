# Règles de réalisation : mode découverte, rythme et trace

Ces règles complètent les « Règles communes Pulse » pour les commandes qui réalisent, corrigent ou suivent un plan.

## Mode découverte et rythme

- **Mode découverte** : il vaut quand le niveau du profil est « Jamais programmé ». Il porte sur les choix de façon de travailler : en coulisse ou devant vous, rythme, tests, dossier à part, envoi. `/pulse:spirc` les pose dans sa ronde de départ, réponses recommandées en premier. `/pulse:implement` les prend sans question : chacun reçoit sa réponse recommandée, sauf l'envoi, qui prend « Directement sur la version principale » (référence « L'envoi du travail », § 1). Annoncer en une phrase les choix réellement pris, envoi compris (« J'ai pris les réglages conseillés : je code en coulisse · <tests selon la pile> · envoi : <mode retenu>. Dites-le si vous préférez autre chose. »). Les options tapées par la personne (`-a`, `-w`, `-t`…) restent appliquées. Les questions de besoin, les validations et le test manuel restent les mêmes.
- **Rythme** (profil) : « à choisir » (demandé à chaque réalisation ; `/pulse:spirc` lancée avec une option prend « complet » sans demander), « complet », ou « rapide » (posé par `/pulse:nouveau` ou `-f` de `/pulse:spirc` : moins de tests, une fiche de test de l'US à la fin, référence « Tests automatiques », § 2 bis). Il change sur simple demande.

## Garder la trace

Écrire ce qui s'est passé dans les fichiers du projet :

- **Rapport de relecture** (`aidd_docs/tasks/<epic>/revues/…`) : le verdict, le mode (`Mode`), la suite donnée à chaque constat, et le **résultat du test par la personne** (date, résultat, remarque).
- **Journal du plan** : une ligne par événement, avec la date. La colonne « Remarque » est **obligatoire** quand :
  - le plan est validé (`/pulse:plan`, ou ✋ 2 de `/pulse:spirc`) ou modifié (`/pulse:refine`) : tâche « — », remarque « plan validé » ou « plan modifié : … » ;
  - une tâche est enregistrée sans rapport de relecture (« enregistrée sans relecture, à la demande de la personne ») ;
  - la tâche a été faite en mode autonome ;
  - le test par la personne est reporté (mode autonome), ou non concluant mais accepté ;
  - un constat Critique, Haute ou Moyenne reste sans correction, avec l'accord de la personne ;
  - une correction (`/pulse:fix`, `/pulse:auto-fix`) touche une tâche du plan : tâche concernée, « correction : <problème> » (« démenti : … » si elle était `[x]`) ;
  - une tâche est annulée (`/pulse:annuler`).
- **Commit** : le numéro de tâche dans le message (`feat(T3): …`, `fix(T3): …`) relie l'historique Git au plan.
