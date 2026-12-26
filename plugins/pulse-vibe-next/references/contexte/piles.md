# Pack Pulse Next.js – avant de choisir la pile

Ce pack couvre tout projet web, hébergé en Europe : de la simple page vitrine avec son formulaire de contact à l'application avec comptes et données partagées. Il ouvre la **voie directe** pour chacun d'eux : recommander sa pile seule ; présenter d'autres options, plus légères pour une vitrine, à la demande de la personne.

Sa base de production est Neon ; pour le développement, `/pulse:tech` propose ensuite « Neon pour tout » ou « PostgreSQL dans Docker en local, Neon en ligne ». Une base MariaDB ou MySQL imposée reste possible (« MariaDB partout », Docker Desktop sur l'ordinateur) : le pack garde alors toutes ses règles. Son hébergement est Vercel ; `/pulse:tech` propose aussi un serveur loué, avec ou sans Docker (la base peut alors rester sur ce serveur).

À la vérification (étape 4), contrôler en particulier :

- l'offre gratuite de Neon (stockage, transfert, mise en veille) ;
- l'offre gratuite de Vercel (Hobby), réservée à un usage **non commercial** et limitée pour l'optimisation des images ; un site qui vend ou fait la promotion d'une activité relève de l'offre Pro : le dire à la personne avant qu'elle choisisse ;
- pour un serveur loué : son prix et le pays de son centre de données ;
- la région Francfort pour les données personnelles ;
- les dernières versions publiées (`npm view next version`).
