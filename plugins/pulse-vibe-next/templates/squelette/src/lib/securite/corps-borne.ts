import "server-only";

/**
 * Corps d'une requête lu jusqu'à `max` octets, jamais plus : null au-delà (la lecture s'arrête).
 * Une taille annoncée (content-length) trop grande est refusée sans rien lire. Un corps sans
 * taille annoncée est lu en flux et coupé à `max`. À utiliser dans tout Route Handler joignable
 * sans connexion, à la place de request.json(), text(), arrayBuffer() ou formData(), qui lisent
 * tout le corps en mémoire quelle que soit sa taille. Réponse attendue sur null : 413.
 */
export async function lireOctetsBornes(
  requete: Request,
  max: number,
): Promise<Uint8Array | null> {
  if (Number(requete.headers.get("content-length") ?? 0) > max) return null;
  if (!requete.body) return new Uint8Array();
  const lecteur = requete.body.getReader();
  const morceaux: Uint8Array[] = [];
  let taille = 0;
  for (;;) {
    const { done, value } = await lecteur.read();
    if (done) break;
    taille += value.byteLength;
    if (taille > max) {
      await lecteur.cancel();
      return null;
    }
    morceaux.push(value);
  }
  const octets = new Uint8Array(taille);
  let position = 0;
  for (const morceau of morceaux) {
    octets.set(morceau, position);
    position += morceau.byteLength;
  }
  return octets;
}

/** Comme lireOctetsBornes, décodé en texte UTF-8 (JSON, formulaire). */
export async function lireCorpsBorne(
  requete: Request,
  max: number,
): Promise<string | null> {
  const octets = await lireOctetsBornes(requete, max);
  return octets === null ? null : new TextDecoder().decode(octets);
}
