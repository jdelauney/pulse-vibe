### 13. The tests of the recipe `connexion`

With address verification, `src/adapters/auth/__tests__/auth.adapter.test.ts` changes in five places:

1. Import `user` as well as `account`:

<!-- remplacer-ligne: src/adapters/auth/__tests__/auth.adapter.test.ts début: import { account } from -->
```ts
import { account, user } from "@src/db/compte/auth.table";
```

2. `creerAuth` requires `envoyeur` (an `EnvoyeurEmail`): pass a double in `optionsDeTest`, so that no e-mail leaves during the tests.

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

3. In `inscrireCamille`, confirm the address after the sign-up:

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

4. The test « une deuxième inscription avec la même adresse est refusée » changes: the second sign-up gets the same answer as the first. Replace it:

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

then rename it:

<!-- remplacer-ligne: src/adapters/auth/__tests__/auth.adapter.test.ts début: it("US-XXX-2 – une deuxième inscription avec la même adresse est refusée" -->
```ts
  it("US-XXX-2 – une deuxième inscription avec la même adresse ne crée pas de second compte", async () => {
```

5. The confirmation link received by e-mail reopens `/verify-email`:

<!-- remplacer-ligne: src/adapters/auth/__tests__/auth.adapter.test.ts début: const OUVERTS = -->
```ts
  const OUVERTS = ["/error", "/get-session", "/ok", "/verify-email"];
```

In the spec, the example « Une adresse déjà utilisée est refusée » of the recipe `connexion` becomes: « Une adresse déjà utilisée reçoit la même réponse, sans second compte ».
