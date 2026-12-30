# Reprise de K : état au 30 décembre 2026

**Décision : version anglaise prête à relire et à enregistrer. −24,2 % de jetons sur les 43 cas, sans régression restante connue. L'objectif de −30 % n'est pas atteint**, et l'auteur l'a accepté le 29 décembre (« on optimise au maximum de ce qui est possible »).

Rien n'est enregistré dans Git depuis `687743cf` ; les nouveaux tableaux et l'ancien guide renommé sont sous un dossier ignoré (`git add -f` pour les garder). Le témoin français est `99acf1c4`. Le guide d'avant cette reprise est gardé dans [reprise-K-20261229.md](pilote/reprise-K-20261229.md), et ses tableaux (`43-K.csv`, `comparaison-K.csv`, `qualite-K.csv`, `rejeu-UI-K.csv`) sont intacts.

## Résultat des 43 cas

Un essai par cas et par version, même lanceur, mêmes modèles, essais mêlés dans la même série. Le juge est compté à part.

| | Français `99acf1c4` | Anglais | Écart |
|---|---:|---:|---:|
| Entrée hors cache | 103 258 | 1 886 | |
| Sortie | 970 164 | 935 420 | −3,6 % |
| Cache lu | 55 063 079 | 41 055 665 | −25,4 % |
| Cache écrit | 4 887 683 | 4 237 095 | −13,3 % |
| **Total** | **61 024 184** | **46 230 066** | **−24,2 %** |
| Échanges avec le modèle | 991 | 860 | −13,2 % |
| Appels d'outils | 1 706 | 1 842 | **+8,0 %** |
| Sous-agents lancés | 79 | 80 | |
| Cas sans échec automatique | 39 | 42 | |
| Critères refusés par le juge | 5 | 1 | |

- Sur les 38 cas où les deux versions passent tous les contrôles automatiques : −26,5 %. Médiane par cas : −22 %.
- Avec les rejeux du 30 décembre, en moyenne par cas : −26,5 % de jetons, +5,6 % d'appels.
- **L'objectif « moins d'appels » n'est pas tenu.** La conversation principale en fait moins (912 → 888), les sous-agents plus (794 → 954), surtout avec Read. Ils lisent les fichiers un par un dans un même message, là où le témoin les réunissait dans un `cat`. Le nombre d'échanges, qui fait le coût, baisse.
- Aucune étape sautée repérée : les mêmes sous-agents partent dans les cas comparés.

Détail : [par cas](pilote/final-cas.csv) · [chaque critère et son motif](pilote/final-criteres.csv) · [appels par outil](pilote/final-appels.csv) · [toutes les séries, rejeux compris](pilote/final-lots.csv) · [fichiers modifiés](pilote/final-fichiers.csv).

## Échecs et corrections

| Cas | Version | Cause | Suite |
|---|---|---|---|
| `relecture-simplicite` | anglais | Le rapport résumait les constats sans nommer les classes | Consigne précisée (`references/audit-fin.md`) ; 3 essais sur 3 |
| `overview-ecarts` | anglais | La phrase de fin, écrite par un script, taisait les tests sans exemple décrit | `scripts/overview/dire.js` corrigé ; 3 essais sur 3 |
| `memoire-piege-next`, `menage-fichier-essai`, `readme-fin-us`, `relecture-experience` | français | Contrôles automatiques en échec | Passent en anglais |

- `menage-fichier-essai`, `relecture-simplicite-propre` et `statut-prochaine-etape` semblaient plus chers en anglais. Rejoués deux fois par version, ils sont moins chers (−46 %, −19 %, −7 %) et passent.
- `memoire-piege-next` coûte quatre fois plus en anglais parce que le témoin s'arrête avant de corriger.
- Le juge laisse 8 critères sans note par version, car les rapports et les maquettes arrivent coupés. Les 8 de la version anglaise ont été lus à la main et sont tenus, sauf `relecture-simplicite`, corrigé depuis.
- La preuve d'une US annonçait « 18/18 » pour 5 tests écrits. La ligne dit maintenant qu'elle compte aussi les tests de structure et de sécurité.

## Ce qui a changé

- **Langue** : consignes du cœur, du pack Next.js, de `pulse-skills` et des modèles `CLAUDE.md` et `AGENTS.md` entièrement en anglais. Réponses, documents produits, libellés lus par les scripts et messages des garde-fous en français. Les 16 agents ont été contrôlés : tous répondent en français.
- **Chargement** : une référence se charge une fois, à l'étape qui l'utilise, au besoin par paragraphe (`pulse-aidd reference fichier.md#2`). `clean-code` se charge seulement pour écrire du code, et un test le garantit.
- **Consignes déjà reçues** : la phrase qui les faisait recharger dès le départ est reformulée. C'était le doublon le plus coûteux de la réalisation.
- **Tests** : pendant une US, seulement les siens ; toute la suite à la dernière US et avant une mise en ligne.
- **Rapports des agents** : plus courts, chaque constat gardé.
- **Plafonds** de `budget-contexte.test.js` abaissés à la mesure + 5 %.

Les lignes ajoutées et retirées de chaque fichier sont dans [final-fichiers.csv](pilote/final-fichiers.csv).

## Contrôles

- Suite complète, après la dernière correction : 2 769 tests, 2 765 réussis, 0 échec, 4 ignorés.
- `outils/verifier-paquet.js` et `claude plugin validate` (catalogue et 3 plugins) passent.
- Choix de la commande sur une phrase libre : 41 sur 46, contre 39 avec le `CLAUDE.md` français.
- Blocs de code du pack Next.js : 570 sur 571 identiques à `99acf1c4` ; l'écart est dans le modèle `fiche-securite.md`. `verifier-recettes.js`, `verifier-squelette.js` et `verifier-entite.js` n'ont donc pas été lancés.

## Limites

- **Un essai par cas** : un écart isolé ne prouve rien. `realisation-boucle` varie de 6,7 à 11,5 M de jetons ; son −14 % ici devient environ −9 % sur 20 essais.
- La campagne a tourné avant les trois corrections ci-dessus. Les deux premières ont été rejouées ; la troisième, un libellé, est couverte par un test.
- Les mesures valent pour Claude Code. Codex, Cursor, OpenCode et Copilot n'ont pas été mesurés avec ces textes.

## Prochaine action

Publié le 30 décembre 2026 : `pulse` 0.91.0, `pulse-next` 0.76.0, `pulse-skills` 0.5.0, `pulseia` 0.47.0, étiquettes posées. Rien ne reste à faire pour cette livraison.

## Suite : la conversation principale (30 décembre)

La conversation principale renvoie environ 104 000 jetons à chaque échange. Le levier est donc le nombre d'échanges.

| `realisation-boucle` | Essais | Jetons en moyenne | Échanges |
|---|---|---|---|
| Version française `99acf1c4` | 2 | 10,0 M | |
| pulse 0.91.0 (séries L19, L20, L22, FINAL) | 13 | 9,1 M | 62 |
| Transitions regroupées (M1, M2) | 8 | 8,1 M | 57 |
| Et causes de cycles inutiles corrigées (M3, M4) | 8 | 7,6 M (5,4 à 9,8) | 50 |

- **`pulse-aidd tache`** réunit chaque transition d'une tâche en un appel : plan, marqueur, contrôles d'avant commit, fichiers préparés. Le commit reste une commande à part, avec ses garde-fous. `tests-figes figer` prépare aussi les fichiers et avance le marqueur pendant une réalisation.
- **Cycles inutiles** : fausses alertes du `test-runner` (scénario d'une autre tâche, rouge dû au code absent), règles du relecteur données plus tôt à l'auteur, contradiction levée dans `composants.md`.
- **Aucune relecture ni aucun agent retiré.** Séries M2 à M4 : 1 échec automatique et 1 refus du juge sur 32 essais (`relecture-experience`, `relecture-fabrique`), puis 4 sur 4 pour chacun dans M4.
- **Limites** : l'écart entre 8,1 et 7,6 M tient dans la variation d'un essai à l'autre. Le composant d'affichage calcule encore souvent son total, constat que le relecteur rattrape.
- **Reste** : le bloc de départ (46 000 jetons, 45 % de la conversation principale) vient surtout de Claude Code et des outils du poste.

Publié le 30 décembre 2026 : `pulse` 0.92.0, `pulse-next` 0.77.0, `pulse-skills` 0.5.1, `pulseia` 0.48.0, étiquettes posées.

Outils de mesure : `porteur.py` (jetons par origine), `cycles.py` (suite des agents et constats).

## Refaire une mesure

Les outils et les traces sont dans `docs/superpowers/notes/pilote/`, hors Git. Sous Linux ou WSL2, une série à la fois, sans modifier les plugins au moment où elle démarre :

~~~sh
python3 serie.py <étiquette> <essais> 4 99acf1c4,local <cas,cas>
python3 juger.py <étiquette>
python3 bilan.py <étiquette>/99acf1c4 <étiquette>/local
python3 tableaux-final.py
~~~
