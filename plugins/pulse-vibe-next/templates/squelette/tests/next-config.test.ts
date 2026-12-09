import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

const regles = async () => (await nextConfig.headers?.()) ?? [];
const entete = async (nom: string) =>
  (await regles())[0]?.headers.find((h) => h.key === nom)?.value;

describe("En-têtes de next.config.ts", () => {
  it("l'en-tête X-Powered-By n'est pas envoyé", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("la règle générale vient en premier : les règles par adresse la complètent sans être écrasées", async () => {
    const [generale, ...autres] = await regles();
    expect(generale?.source).toBe("/:path*");
    for (const regle of autres) expect(regle.source).not.toBe("/:path*");
    const noms = generale?.headers.map((h) => h.key) ?? [];
    for (const nom of [
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "Cross-Origin-Opener-Policy",
      "Cross-Origin-Resource-Policy",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "X-Frame-Options",
      "Permissions-Policy",
    ]) {
      expect(noms, nom).toContain(nom);
    }
  });

  it("HSTS sans sous-domaines ni inscription dans les navigateurs (décidés à la mise en ligne)", async () => {
    expect(await entete("Strict-Transport-Security")).toBe("max-age=63072000");
  });

  it("caméra, micro, position et paiement par le navigateur coupés", async () => {
    const politique = await entete("Permissions-Policy");
    for (const fonction of ["camera", "microphone", "geolocation", "payment"]) {
      expect(politique).toContain(`${fonction}=()`);
    }
  });

  it("les fichiers du site ne se chargent pas dans un autre site", async () => {
    expect(await entete("Cross-Origin-Resource-Policy")).toBe("same-origin");
  });

  it("chaque règle par adresse pose un seul en-tête, d'une liste connue", async () => {
    const autorises = new Set([
      "Cross-Origin-Resource-Policy",
      "Cache-Control",
      "X-Robots-Tag",
    ]);
    for (const regle of (await regles()).slice(1)) {
      expect(regle.headers).toHaveLength(1);
      expect(autorises.has(regle.headers[0]?.key ?? "")).toBe(true);
    }
  });
});
