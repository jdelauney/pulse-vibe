# Modèle : docs/securite-next.md (fiche rendue par /pulse-next:securiser)

Écrire pour la personne : phrases courtes, mots de tous les jours, une ligne par élément. Garder les titres du modèle.

```markdown
# Sécurité de l'application – <date>

## Ce qui est protégé

- <protection, en une phrase> – preuve : <test, ou commande `sonder`>

## Ce qui a été corrigé aujourd'hui

- <correction> – <fichier(s)> – preuve : <test>

## Vos choix

- <choix (HSTS sur les sous-domaines, COEP, CSP stricte)> : <décision> – <conséquence en une phrase>

## Risques assumés

- <risque> : <pourquoi il est accepté> (grille de sécurité du pack, « Choix assumés »)

## À vérifier à la main

- <écran ou geste à essayer> : <résultat attendu> (ex. : ouvrir le lien de partage dans une fenêtre privée : la page s'affiche, sans pouvoir modifier)

## Après la mise en ligne

1. `pulse-aidd sonder https://<adresse du site> --entetes` : les huit en-têtes, une seule ligne `strict-transport-security`.
2. Le même contrôle sur un fichier de `/_next/static/` et sur une adresse inconnue.
3. Refaire `/pulse-next:securiser relever` après chaque mise à jour du pack.
```
