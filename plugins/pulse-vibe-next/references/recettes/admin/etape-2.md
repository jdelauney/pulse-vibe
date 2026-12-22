### 2. La règle

<!-- fichier: src/core/compte/administration.rules.ts -->
```ts
// src/core/compte/administration.rules.ts

/** Ce que la règle lit de la personne connectée (la session de better-auth). */
export type PersonneConnectee = { email: string; emailVerified: boolean };

/**
 * Une personne administre le site si son adresse est vérifiée et figure dans la liste (ADMIN_EMAILS :
 * adresses séparées par des virgules, sans tenir compte des majuscules). Liste vide ou absente : personne.
 */
export function estAdministrateur(
  personne: PersonneConnectee,
  adresses: string | undefined,
): boolean {
  const email = personne.email.trim().toLowerCase();
  if (!personne.emailVerified || email === "" || !adresses) return false;
  return adresses
    .split(",")
    .some((adresse) => adresse.trim().toLowerCase() === email);
}
```

