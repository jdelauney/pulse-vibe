### 8. Le formulaire : section et container

La section porte les champs et le schéma Zod. La validation du navigateur (`validators.onDynamic`) se fait à la sortie du champ, puis à chaque frappe après le premier envoi ; un envoi refusé place le focus sur le premier champ en erreur. Si la validation passe, `onSubmit` appelle `envoyer` ; le formulaire se vide après une création réussie. La section reçoit tout par props :

- `envoyer(valeurs)` : répond `true` si l'action a réussi, `false` sinon (architecture.md §4) ;
- `erreursChamps` : erreurs renvoyées par le serveur, chacune affichée sous son champ jusqu'à la modification de ce champ ;
- `erreurServeur` : message affiché sous l'ensemble des champs ;
- `enCours` : bouton désactivé pendant l'envoi.

<!-- fichier: src/features/factures/components/sections/formulaire-facture.tsx -->
```tsx
// src/features/factures/components/sections/formulaire-facture.tsx
"use client";

import { Button } from "@src/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@src/components/ui/field";
import { Input } from "@src/components/ui/input";
import { revalidateLogic, useForm, useStore } from "@tanstack/react-form";
import { useId, useState } from "react";
import type { ChampFacture } from "../../constants/factures";
import {
  type CreerFactureEntree,
  creerFactureSchema,
} from "../../schemas/facture.schema";

type Props = {
  envoyer: (valeurs: CreerFactureEntree) => Promise<boolean>;
  /** Erreurs de champ renvoyées par le serveur, affichées sous les champs concernés. */
  erreursChamps?: Partial<Record<ChampFacture, { message: string }>>;
  erreurServeur?: string;
  enCours: boolean;
};

export function FormulaireFacture({
  envoyer,
  erreursChamps,
  erreurServeur,
  enCours,
}: Props) {
  const prefixe = useId();
  // Valeurs de la dernière tentative : l'erreur du serveur disparaît dès que le champ est modifié.
  const [envoyees, setEnvoyees] = useState<CreerFactureEntree | null>(null);

  const form = useForm({
    defaultValues: { client: "", montant: "" },
    validationLogic: revalidateLogic({
      mode: "blur",
      modeAfterSubmission: "change",
    }),
    validators: { onDynamic: creerFactureSchema },
    // Envoi refusé : le focus va au premier champ en erreur (experience § 5).
    onSubmitInvalid: ({ formApi }) => {
      const champ = Object.entries(formApi.state.fieldMeta).find(
        ([, meta]) => meta?.errors.length,
      )?.[0];
      if (champ) document.getElementById(`${prefixe}-${champ}`)?.focus();
    },
    onSubmit: async ({ value, formApi }) => {
      setEnvoyees(value);
      if (await envoyer(value)) {
        formApi.reset();
      }
    },
  });
  // Erreur d'un champ : affichée une fois le champ modifié puis quitté, ou après un premier envoi
  // (jamais pendant la première saisie, où elle ferait bouger la page sous le pointeur).
  const envois = useStore(form.store, (etat) => etat.submissionAttempts);
  const montrerErreur = (meta: { isBlurred: boolean; isDirty: boolean }) =>
    (meta.isBlurred && meta.isDirty) || envois > 0;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <FieldGroup>
        <form.Field name="client">
          {(field) => {
            const erreurChamp =
              envoyees?.[field.name] === field.state.value
                ? erreursChamps?.[field.name]
                : undefined;
            const invalide =
              (montrerErreur(field.state.meta) && !field.state.meta.isValid) ||
              Boolean(erreurChamp);
            return (
              <Field data-invalid={invalide}>
                <FieldLabel htmlFor={`${prefixe}-${field.name}`}>
                  Client
                </FieldLabel>
                <Input
                  id={`${prefixe}-${field.name}`}
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={invalide}
                  autoComplete="organization"
                />
                {invalide && (
                  <FieldError
                    errors={[...field.state.meta.errors, erreurChamp]}
                  />
                )}
              </Field>
            );
          }}
        </form.Field>

        <form.Field name="montant">
          {(field) => {
            const erreurChamp =
              envoyees?.[field.name] === field.state.value
                ? erreursChamps?.[field.name]
                : undefined;
            const invalide =
              (montrerErreur(field.state.meta) && !field.state.meta.isValid) ||
              Boolean(erreurChamp);
            return (
              <Field data-invalid={invalide}>
                <FieldLabel htmlFor={`${prefixe}-${field.name}`}>
                  Montant (€)
                </FieldLabel>
                <Input
                  id={`${prefixe}-${field.name}`}
                  name={field.name}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={invalide}
                  inputMode="decimal"
                  autoComplete="off"
                />
                <FieldDescription>Par exemple 120,50.</FieldDescription>
                {invalide && (
                  <FieldError
                    errors={[...field.state.meta.errors, erreurChamp]}
                  />
                )}
              </Field>
            );
          }}
        </form.Field>

        {erreurServeur && (
          <p role="alert" className="text-sm text-destructive">
            {erreurServeur}
          </p>
        )}

        <Button type="submit" disabled={enCours}>
          {enCours ? "Création en cours…" : "Créer la facture"}
        </Button>
      </FieldGroup>
    </form>
  );
}
```

Le container (client) appelle `useAction` de `next-safe-action/hooks`, affiche les messages `toast` et passe ses props à la section.

<!-- fichier: src/features/factures/components/containers/creation-facture.container.tsx -->
```tsx
// src/features/factures/components/containers/creation-facture.container.tsx
"use client";

import { erreursDeChamps } from "@src/lib/helpers/formulaire/erreurs-de-champs";
import { useAction } from "next-safe-action/hooks";
import { toast } from "sonner";
import { creerFactureAction } from "../../actions/creer-facture.action";
import { CHAMPS_FACTURE } from "../../constants/factures";
import { FormulaireFacture } from "../sections/formulaire-facture";

export function CreationFactureContainer() {
  const { executeAsync, result, isPending } = useAction(creerFactureAction);
  return (
    <FormulaireFacture
      envoyer={async (valeurs) => {
        const reponse = await executeAsync(valeurs);
        if (reponse?.data) {
          toast.success("Facture créée.");
          return true;
        }
        if (reponse?.validationErrors) {
          toast.error("Vérifiez les champs signalés.");
        }
        return false;
      }}
      erreursChamps={
        result.validationErrors
          ? erreursDeChamps(CHAMPS_FACTURE, result.validationErrors)
          : undefined
      }
      erreurServeur={result.serverError}
      enCours={isPending}
    />
  );
}
```

