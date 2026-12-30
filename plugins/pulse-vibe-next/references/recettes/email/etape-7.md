### 7. The existing forms

In `src/features/compte/components/sections/formulaire-inscription.tsx`, add the prop `message` (the action's answer) to the type `Props`:

<!-- ajout: src/features/compte/components/sections/formulaire-inscription.tsx après: erreurServeur?: string; -->
```tsx
  /** Réponse de l'action : demande d'ouvrir l'e-mail de confirmation. */
  message?: string;
```

then to the function's parameters:

<!-- remplacer: src/features/compte/components/sections/formulaire-inscription.tsx -->
```tsx
export function FormulaireInscription({
  envoyer,
  erreurServeur,
  message,
  enCours,
}: Props) {
```

and display it just before `{erreurServeur && (`:

<!-- ajout: src/features/compte/components/sections/formulaire-inscription.tsx après: ))} -->
```tsx
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
```

The container `inscription.container.tsx` passes `message`, after `erreurServeur={result.serverError}`:

<!-- ajout: src/features/compte/components/containers/inscription.container.tsx après: erreurServeur={result.serverError} -->
```tsx
      message={result.data?.message}
```

In `src/features/compte/components/sections/formulaire-connexion.tsx`, add after the link « Créer un compte »:

<!-- ajout: src/features/compte/components/sections/formulaire-connexion.tsx après: <Link href="/inscription">Créer un compte</Link> -->
```tsx
          {" · "}
          <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
```

