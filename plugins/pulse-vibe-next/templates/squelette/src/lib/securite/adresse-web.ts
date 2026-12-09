// Utilisable côté serveur comme côté navigateur : aucune dépendance.
const PROTOCOLES_ACCEPTES = new Set(["http:", "https:"]);

/**
 * Adresse saisie par une personne (site, profil, lien) avant de la mettre dans un lien, une
 * navigation (window.location, router.push) ou une requête : seulement http et https.
 * React bloque javascript: dans href, mais pas data:, ni les navigations faites par le code.
 * Rend l'adresse normalisée, ou null.
 */
export function adresseWeb(valeur: string | null | undefined): string | null {
  if (!valeur) return null;
  try {
    const url = new URL(valeur.trim());
    return PROTOCOLES_ACCEPTES.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
