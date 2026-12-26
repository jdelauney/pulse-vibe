### 14. Adapter le test du lien d'évitement

Le texte du lien d'évitement vient maintenant du message `Accessibilite.allerAuContenu`. Dans `e2e/accueil.spec.ts`, le test « le lien d'évitement est le premier arrêt au clavier » cherche `Aller au contenu` : rien à changer tant que le navigateur de test est en français (étape 13). Si la langue du test ou ce message change : mettre le nouveau texte dans le test.

