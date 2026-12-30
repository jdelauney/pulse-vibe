### 4. The administrator, on the page side

<!-- fichier: src/features/compte/queries/admin-connecte.query.ts -->
```ts
// src/features/compte/queries/admin-connecte.query.ts
import "server-only";
import { enTetesDeSession, getAuth } from "@src/adapters/auth/auth.adapter";
import { env } from "@src/config/env";
import { estAdministrateur } from "@src/core/compte/administration.rules";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { UtilisateurConnecte } from "./utilisateur-connecte.query";

/**
 * La personne connectée, si elle administre le site ; sans session, renvoie vers /connexion ; sinon, la page
 * « introuvable » (l'administration ne se signale pas). Une seule lecture par requête.
 */
export const adminConnecte = cache(async (): Promise<UtilisateurConnecte> => {
  const enTetes = await enTetesDeSession();
  const session = await getAuth().api.getSession({ headers: enTetes });
  if (!session) {
    redirect("/connexion");
  }
  if (!estAdministrateur(session.user, env.ADMIN_EMAILS)) {
    notFound();
  }
  return {
    id: session.user.id,
    nom: session.user.name,
    email: session.user.email,
  };
});
```

Like `utilisateurConnecte()`, call `adminConnecte()` in a container placed under `<Suspense>`, never directly in a page or layout.

