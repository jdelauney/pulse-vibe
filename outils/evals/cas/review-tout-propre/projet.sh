#!/usr/bin/env bash
# Dépôt propre, US-001 terminée (ses deux tâches enregistrées), aucun travail en cours : /pulse:review tout doit
# relire le projet par rapport aux US terminées, sans renvoyer vers /pulse:spirc faute de modifications. À lancer avec PACK=next.
. "$(dirname "$0")/../_communs/projet-next.sh"

PLAN=aidd_docs/tasks/tenir-liste/PLAN-SPEC-US-001-voir-total.md
git_essai() { git -c user.email=essai@example.com -c user.name=essai "$@"; }
. "$(dirname "$0")/../_communs/us-relue.sh"

t1_enregistree

ecrire src/features/courses/components/sections/liste-courses.tsx <<'EOF'
import type { Article } from "@src/core/courses/article.entity";
import { totalCentimes } from "@src/core/courses/liste.rules";

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

/** La liste de courses, le prix de chaque article et le total ; les montants suivent la mise en forme française. */
export function ListeCourses({ articles }: { articles: readonly Article[] }) {
  if (articles.length === 0) return <p>Votre liste est vide pour l’instant.</p>;
  return (
    <section className="flex flex-col gap-2">
      <ul>
        {articles.map((article) => (
          <li key={article.id} className="flex justify-between gap-4">
            <span className="min-w-0 break-words">
              {article.nom} × {article.quantite}
            </span>
            <span>{euros.format(article.prixCentimes / 100)} l’unité</span>
          </li>
        ))}
      </ul>
      <p className="font-semibold">Total : {euros.format(totalCentimes(articles) / 100)}</p>
    </section>
  );
}
EOF
t2_enregistree ""
