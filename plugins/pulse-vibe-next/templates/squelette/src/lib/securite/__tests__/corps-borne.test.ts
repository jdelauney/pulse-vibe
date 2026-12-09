import { describe, expect, it } from "vitest";
import { lireCorpsBorne, lireOctetsBornes } from "../corps-borne";

const ADRESSE = "http://localhost:3000/api/essai";

function envoi(
  corps: string | ReadableStream<Uint8Array>,
  entetes: Record<string, string> = {},
) {
  return new Request(ADRESSE, {
    method: "POST",
    body: corps,
    headers: entetes,
    // Node exige duplex pour un corps lu en flux.
    ...(typeof corps === "string" ? {} : { duplex: "half" }),
  } as RequestInit);
}

function fluxSansFin(compteur: { lus: number }) {
  return new ReadableStream<Uint8Array>({
    pull(controleur) {
      compteur.lus += 1;
      controleur.enqueue(new TextEncoder().encode("x".repeat(1_000)));
    },
  });
}

describe("Corps de requête borné", () => {
  it("un corps sous la limite est lu en entier", async () => {
    expect(await lireCorpsBorne(envoi('{"a":1}'), 100)).toBe('{"a":1}');
    expect(await lireOctetsBornes(envoi("abc"), 3)).toEqual(
      new TextEncoder().encode("abc"),
    );
  });

  it("taille annoncée trop grande : null sans rien lire", async () => {
    const requete = envoi("abc", { "content-length": "5000" });
    expect(await lireCorpsBorne(requete, 100)).toBeNull();
    expect(requete.bodyUsed).toBe(false);
  });

  it("sans taille annoncée : la lecture s'arrête juste après la limite", async () => {
    const compteur = { lus: 0 };
    expect(
      await lireCorpsBorne(envoi(fluxSansFin(compteur)), 5_000),
    ).toBeNull();
    expect(compteur.lus).toBeLessThan(10);
  });

  it("taille annoncée fausse (plus petite que le corps) : coupé quand même", async () => {
    const compteur = { lus: 0 };
    const requete = envoi(fluxSansFin(compteur), { "content-length": "10" });
    expect(await lireOctetsBornes(requete, 5_000)).toBeNull();
    expect(compteur.lus).toBeLessThan(10);
  });

  it("aucun corps : vide", async () => {
    expect(await lireCorpsBorne(new Request(ADRESSE), 10)).toBe("");
  });
});
