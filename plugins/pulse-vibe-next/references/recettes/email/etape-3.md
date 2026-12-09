### 3. Les contenus des e-mails

La classe `EmailsCompte` dans `src/core/compte/` : elle compose les contenus sans état et ne dépend ni de Next ni de Nodemailer. Chaque valeur insérée dans le HTML passe par `echapperHtml`, une petite aide sans règle métier qui reste une fonction.

<!-- fichier: src/core/compte/emails-compte.rules.ts -->
```ts
// src/core/compte/emails-compte.rules.ts
// Contenus des e-mails du compte, testés en unitaire.

export type ContenuEmail = { sujet: string; texte: string; html: string };

type Lien = { libelle: string; url: string };

export function echapperHtml(valeur: string): string {
  return valeur
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** Les e-mails du compte : sujet, texte et HTML de chacun. */
export class EmailsCompte {
  // Chaque valeur passe par echapperHtml : un nom saisi s'affiche comme du texte.
  private composer(
    sujet: string,
    paragraphes: string[],
    lien?: Lien,
  ): ContenuEmail {
    const corps = paragraphes.map((p) => `<p>${echapperHtml(p)}</p>`).join("");
    const bouton = lien
      ? `<p><a href="${echapperHtml(lien.url)}">${echapperHtml(lien.libelle)}</a></p>`
      : "";
    return {
      sujet,
      texte: [...paragraphes, ...(lien ? [lien.url] : [])].join("\n\n"),
      html: `<!doctype html><html lang="fr"><body style="font-family:sans-serif;line-height:1.5"><h1 style="font-size:20px">${echapperHtml(sujet)}</h1>${corps}${bouton}</body></html>`,
    };
  }

  // Sans le nom : cet e-mail part vers une adresse pas encore prouvée, avec un nom choisi par
  // celui qui s'inscrit. Le reprendre ferait porter son texte par le domaine du site (hameçonnage).
  verificationAdresse({ url }: { url: string }): ContenuEmail {
    return this.composer(
      "Confirmez votre adresse e-mail",
      [
        "Bonjour,",
        "Cliquez sur le lien ci-dessous pour confirmer votre adresse. Le lien reste valable 1 heure.",
        "Si vous n'avez rien demandé, ignorez cet e-mail.",
      ],
      { libelle: "Confirmer mon adresse", url },
    );
  }

  motDePasseOublie({ nom, url }: { nom: string; url: string }): ContenuEmail {
    return this.composer(
      "Choisissez un nouveau mot de passe",
      [
        `Bonjour ${nom},`,
        "Cliquez sur le lien ci-dessous pour choisir un nouveau mot de passe. Le lien reste valable 1 heure.",
        "Si vous n'avez rien demandé, ignorez cet e-mail : votre mot de passe reste le même.",
      ],
      { libelle: "Choisir un nouveau mot de passe", url },
    );
  }

  alerteChangementAdresse({ nom }: { nom: string }): ContenuEmail {
    return this.composer("Changement de votre adresse e-mail", [
      `Bonjour ${nom},`,
      "Une demande de changement de l'adresse e-mail de votre compte vient d'être faite. Le changement se fera seulement si quelqu'un ouvre le lien envoyé à la nouvelle adresse.",
      "Si c'est vous, il n'y a rien à faire ici. Sinon, connectez-vous et changez votre mot de passe tout de suite.",
    ]);
  }

  confirmationSuppression({
    nom,
    url,
  }: {
    nom: string;
    url: string;
  }): ContenuEmail {
    return this.composer(
      "Confirmez la suppression de votre compte",
      [
        `Bonjour ${nom},`,
        "Cliquez sur le lien ci-dessous pour supprimer votre compte et toutes vos données. Ouvrez-le dans le navigateur où vous êtes connecté. Le lien reste valable 1 heure.",
        "Si vous n'avez rien demandé, ignorez cet e-mail : votre compte reste tel quel.",
      ],
      { libelle: "Supprimer mon compte", url },
    );
  }

  compteExistant({ nom }: { nom: string }): ContenuEmail {
    return this.composer("Votre compte existe déjà", [
      `Bonjour ${nom},`,
      "Quelqu'un vient de créer un compte avec votre adresse, qui en a déjà un.",
      "Si c'est vous : connectez-vous, ou choisissez « Mot de passe oublié » sur la page de connexion. Sinon, ignorez cet e-mail.",
    ]);
  }
}
```
