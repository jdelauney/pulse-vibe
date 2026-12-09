// Utilisable côté serveur comme côté navigateur : aucune dépendance.
const ORIGINE_FICTIVE = "http://chemin.invalid";

const aUnCaractereDeControle = (texte: string) =>
  [...texte].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127);

/**
 * Adresse de retour reçue dans une requête (?retour=, callbackUrl…) ramenée à une page du site :
 * seulement un chemin qui commence par une seule barre oblique. « //autre-site », « /\autre-site »,
 * une adresse complète ou un schéma (javascript:) donnent le repli. Sans ce contrôle, un lien
 * du site peut renvoyer vers un site d'hameçonnage.
 */
export function cheminDeRetour(
  valeur: string | null | undefined,
  repli = "/",
): string {
  if (
    !valeur?.startsWith("/") ||
    valeur.startsWith("//") ||
    valeur.includes("\\") ||
    aUnCaractereDeControle(valeur)
  ) {
    return repli;
  }
  try {
    const url = new URL(valeur, ORIGINE_FICTIVE);
    if (url.origin !== ORIGINE_FICTIVE) return repli;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return repli;
  }
}
