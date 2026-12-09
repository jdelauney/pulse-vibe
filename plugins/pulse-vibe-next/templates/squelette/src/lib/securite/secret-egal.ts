import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const empreinte = (valeur: string) =>
  createHash("sha256").update(valeur).digest();

/**
 * Compare un secret reçu (en-tête, paramètre) au secret attendu, en temps constant.
 * Secret attendu absent ou vide : toujours faux. Une variable oubliée ne laisse donc rien passer
 * (sinon « Bearer undefined » ouvrirait la porte). Les deux empreintes ont la même longueur :
 * la comparaison ne révèle pas celle du secret.
 */
export function secretEgal(
  recu: string | null | undefined,
  attendu: string | null | undefined,
): boolean {
  if (!attendu || recu === null || recu === undefined) return false;
  return timingSafeEqual(empreinte(recu), empreinte(attendu));
}

/** En-tête « Authorization: Bearer <secret> » d'une route de service (cron, diagnostic), comparé en temps constant. */
export function porteurValide(
  autorisation: string | null | undefined,
  secret: string | null | undefined,
): boolean {
  return secretEgal(autorisation, secret ? `Bearer ${secret}` : undefined);
}
