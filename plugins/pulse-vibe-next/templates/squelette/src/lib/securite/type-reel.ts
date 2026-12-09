// Le type réel d'un fichier, lu dans ses premiers octets (signature) : le nom et le type annoncés
// par le navigateur se choisissent librement. Le SVG n'y figure pas : il peut contenir du script.

export type TypeReconnu =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

/** Nombre d'octets à lire au début du fichier pour reconnaître son type. */
export const OCTETS_DE_SIGNATURE = 12;

const commencePar = (octets: Uint8Array, attendus: number[], decalage = 0) =>
  attendus.every((octet, i) => octets[decalage + i] === octet);

/** Type reconnu dans les premiers octets, ou null (type absent de la liste, fichier vide). */
export function typeReel(octets: Uint8Array): TypeReconnu | null {
  if (commencePar(octets, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (commencePar(octets, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  // WebP : « RIFF », la taille sur 4 octets, puis « WEBP ».
  if (
    commencePar(octets, [0x52, 0x49, 0x46, 0x46]) &&
    commencePar(octets, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  if (commencePar(octets, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf";
  }
  return null;
}
