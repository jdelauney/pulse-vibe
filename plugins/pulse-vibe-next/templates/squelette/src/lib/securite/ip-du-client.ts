// L'adresse IP du visiteur : la seule lecture du projet (limites, journaux, anti-robot).

/**
 * Adresse ajoutée à x-forwarded-for par le premier proxy de confiance, comptée depuis la fin :
 * les adresses écrites avant lui viennent du navigateur et peuvent être fausses. Vercel, Caddy et
 * le proxy d'un fournisseur écrivent chacun l'adresse qu'ils voient : un proxy
 * (PROXYS_DE_CONFIANCE=1, par défaut). Deux proxys en chaîne : 2.
 */
export function ipDuClient(
  entetes: Pick<Headers, "get">,
  proxysDeConfiance = 1,
): string {
  const adresses = (entetes.get("x-forwarded-for") ?? "")
    .split(",")
    .map((adresse) => adresse.trim())
    .filter(Boolean);
  const retenue = adresses[Math.max(0, adresses.length - proxysDeConfiance)];
  return retenue || entetes.get("x-real-ip") || "inconnue";
}
