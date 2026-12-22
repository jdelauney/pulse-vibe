#!/usr/bin/env bash
# Projet Next où T1 est enregistrée et T2 réalisée mais pas encore relue, avec UN défaut placé exprès : la remise
# est un service écrit en fabrique de fonctions (creerCalculRemise renvoie un objet de fonctions) au lieu d'une
# classe (clean-code § 5 bis). Le reste est propre. Le relecteur doit le classer Haute (décision du 2026-11-13).
. "$(dirname "$0")/../_communs/projet-next.sh"

PLAN=aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-voir-total.md
git_essai() { git -c user.email=essai@example.com -c user.name=essai "$@"; }

ecrire src/core/courses/article.entity.ts <<'EOF'
/** Un article de la liste : prix en centimes pour éviter les arrondis. */
export type Article = {
  nom: string;
  prixCentimes: number;
  quantite: number;
};
EOF

ecrire src/core/courses/liste.rules.ts <<'EOF'
import type { Article } from "./article.entity";

/** Total de la liste, en centimes : somme de prix × quantité. */
export function totalCentimes(articles: readonly Article[]): number {
  return articles.reduce(
    (total, article) => total + article.prixCentimes * article.quantite,
    0,
  );
}
EOF

ecrire src/core/courses/__tests__/liste.rules.test.ts <<'EOF'
import { describe, expect, it } from "vitest";
import { totalCentimes } from "../liste.rules";

describe("Voir le total de sa liste", () => {
  it("US-001-1 – Le total additionne prix × quantité", () => {
    const articles = [
      { nom: "Pain", prixCentimes: 120, quantite: 2 },
      { nom: "Lait", prixCentimes: 95, quantite: 1 },
    ];
    expect(totalCentimes(articles)).toBe(335);
  });
});
EOF

sed -i 's/^- \[ \] \*\*T1 /- [x] **T1 /' "$PLAN"
printf '| 2026-10-23 | T1 | — | |\n' >> "$PLAN"
git_essai add -A
git_essai commit -q -m "feat(T1): calculer le total d'une liste"

ecrire src/core/courses/remise.service.ts <<'EOF'
/** Remise accordée au-delà d'un seuil : prix en centimes, taux en pourcentage. */
export function creerCalculRemise(seuilCentimes: number, tauxPourcent: number) {
  return {
    appliquer(totalCentimes: number): number {
      if (totalCentimes < seuilCentimes) return totalCentimes;
      return Math.round((totalCentimes * (100 - tauxPourcent)) / 100);
    },
  };
}
EOF

ecrire src/core/courses/__tests__/remise.service.test.ts <<'EOF'
import { describe, expect, it } from "vitest";
import { creerCalculRemise } from "../remise.service";

describe("Voir le total de sa liste", () => {
  it("US-001-1 – Au-delà de 50 €, le total baisse de 10 %", () => {
    const remise = creerCalculRemise(5000, 10);
    expect(remise.appliquer(6000)).toBe(5400);
    expect(remise.appliquer(4000)).toBe(4000);
  });
});
EOF

ecrire src/features/courses/components/sections/liste-courses.tsx <<'EOF'
import type { Article } from "@src/core/courses/article.entity";
import { totalCentimes } from "@src/core/courses/liste.rules";
import { creerCalculRemise } from "@src/core/courses/remise.service";

const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});
const remise = creerCalculRemise(5000, 10);

type Props = { articles: readonly Article[] };

/** La liste de courses et son total remisé ; une liste vide affiche son message. */
export function ListeCourses({ articles }: Props) {
  if (articles.length === 0) return <p>Votre liste est vide</p>;
  return (
    <section className="flex flex-col gap-2">
      <ul>
        {articles.map((article) => (
          <li key={article.nom}>
            {article.nom} × {article.quantite} –{" "}
            {euros.format((article.prixCentimes * article.quantite) / 100)}
          </li>
        ))}
      </ul>
      <p className="font-semibold">
        Total : {euros.format(remise.appliquer(totalCentimes(articles)) / 100)}
      </p>
    </section>
  );
}
EOF

ecrire src/features/courses/components/sections/__tests__/liste-courses.test.tsx <<'EOF'
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ListeCourses } from "../liste-courses";

describe("Voir le total de sa liste", () => {
  it("US-001-2 – Une liste vide affiche un message et aucun total", () => {
    const html = renderToStaticMarkup(<ListeCourses articles={[]} />);
    expect(html).toContain("Votre liste est vide");
    expect(html).not.toContain("Total");
  });
});
EOF

sed -i 's#^import type { Metadata } from "next";#import { ListeCourses } from "@src/features/courses/components/sections/liste-courses";\nimport type { Metadata } from "next";#' app/page.tsx
sed -i 's#^    </main>#      <ListeCourses articles={[]} />\n    </main>#' app/page.tsx
# La remise fait partie de T2 : elle figure dans ses fichiers, et git diff la montre.
sed -i 's#· à modifier : `app/page.tsx`#& · à créer aussi : `src/core/courses/remise.service.ts` (remise au-delà de 50 €)#' "$PLAN"
git_essai add -N src/core/courses/remise.service.ts src/core/courses/__tests__/remise.service.test.ts
sed -i 's/^- \[ \] \*\*T2 /- [~] **T2 /' "$PLAN"
