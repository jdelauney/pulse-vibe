# Zones d'ombre d'une spec

Lue au moment de chercher les questions en suspens (section 10). Pour chaque question ci-dessous, chercher la réponse dans l'US, le PRD, le brief, le glossaire et les specs déjà écrites. Une réponse introuvable devient un `TBD: <question précise>`, **seulement si elle change ce qui est construit** (un écran, une règle, une donnée, un message) ; sinon, la laisser de côté.

1. **Qui fait l'action ?** Une personne connectée, un visiteur, une personne d'un rôle précis, le système lui-même.
2. **Et si ça se passe mal ?** L'action échoue, prend du temps, ou se fait deux fois (double clic, page rechargée, deux personnes en même temps).
3. **Quelles données, et à qui sont-elles ?** Ce qui est gardé, qui peut le voir, le modifier ou le supprimer.
4. **Quel mot peut se lire de deux façons ?** Un mot du métier absent du glossaire, ou employé avec deux sens.
5. **Quelle limite ?** Un nombre, une taille, une durée, une quantité au plus ou au moins.
6. **Quel service extérieur ?** Paiement, courriel, carte, connexion : ce qui se passe quand il ne répond pas.
7. **Comment savoir que c'est réussi ?** Ce que voit la personne, et ce qui a changé dans les données.
