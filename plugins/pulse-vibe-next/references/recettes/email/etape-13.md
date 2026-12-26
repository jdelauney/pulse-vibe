### 13. Les tests de la recette `connexion`

Avec la vérification d'adresse, `src/adapters/auth/__tests__/auth.adapter.test.ts` change à cinq endroits :

1. Importer `user` en plus de `account` :

<!-- remplacer-ligne: src/adapters/auth/__tests__/auth.adapter.test.ts début: import { account } from -->
```ts
import { account, user } from "@src/db/compte/auth.table";
```

2. `creerAuth` exige `envoyeur` (un `EnvoyeurEmail`) : passer une doublure dans `optionsDeTest`, pour qu'aucun e-mail ne parte pendant les tests.

<!-- remplacer: src/adapters/auth/__tests__/auth.adapter.test.ts -->
```ts
const optionsDeTest = {
  secret: "secret-de-test-secret-de-test-secret-de-test",
  baseURL: "http://localhost:3000",
  motsDePasse: motsDePasseDeTest,
  // Recette email : aucun e-mail ne part pendant les tests.
  envoyeur: { async envoyer() {} },
};
```

3. Dans `inscrireCamille`, confirmer l'adresse après l'inscription :

<!-- remplacer: src/adapters/auth/__tests__/auth.adapter.test.ts -->
```ts
  async function inscrireCamille() {
    const resultat = await auth.api.signUpEmail({
      body: {
        name: "Camille Martin",
        email: "camille@exemple.fr",
        password: "motdepasse-solide",
      },
    });
    // Recette email : Camille a cliqué sur le lien de confirmation.
    await base.db
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.email, "camille@exemple.fr"));
    return resultat;
  }
```

4. Le test « une deuxième inscription avec la même adresse est refusée » change : la deuxième inscription reçoit la même réponse que la première. Le remplacer :

<!-- remplacer: src/adapters/auth/__tests__/auth.adapter.test.ts -->
```ts
  it("US-XXX-2 – une deuxième inscription avec la même adresse est refusée", async () => {
    await inscrireCamille();
    await inscrireCamille();
    const comptes = await base.db
      .select()
      .from(user)
      .where(eq(user.email, "camille@exemple.fr"));
    expect(comptes).toHaveLength(1);
  });
```

puis le renommer :

<!-- remplacer-ligne: src/adapters/auth/__tests__/auth.adapter.test.ts début: it("US-XXX-2 – une deuxième inscription avec la même adresse est refusée" -->
```ts
  it("US-XXX-2 – une deuxième inscription avec la même adresse ne crée pas de second compte", async () => {
```

5. Le lien de confirmation reçu par e-mail rouvre `/verify-email` :

<!-- remplacer-ligne: src/adapters/auth/__tests__/auth.adapter.test.ts début: const OUVERTS = -->
```ts
  const OUVERTS = ["/error", "/get-session", "/ok", "/verify-email"];
```

Dans la spec, l'exemple « Une adresse déjà utilisée est refusée » de la recette `connexion` devient : « Une adresse déjà utilisée reçoit la même réponse, sans second compte ».
