import { describe, expect, it } from "vitest";
import { porteurValide, secretEgal } from "../secret-egal";

describe("Comparer un secret", () => {
  it("le bon secret est accepté", () => {
    expect(secretEgal("cle-de-service-123", "cle-de-service-123")).toBe(true);
  });

  it("un autre secret, plus court ou plus long, est refusé", () => {
    expect(secretEgal("cle-de-service-124", "cle-de-service-123")).toBe(false);
    expect(secretEgal("cle", "cle-de-service-123")).toBe(false);
    expect(secretEgal("cle-de-service-123-et-plus", "cle-de-service-123")).toBe(
      false,
    );
  });

  it("secret attendu absent ou vide : tout est refusé, même la même valeur vide", () => {
    expect(secretEgal("", "")).toBe(false);
    expect(secretEgal("undefined", undefined)).toBe(false);
    expect(secretEgal(null, null)).toBe(false);
  });

  it("aucun secret reçu : refusé", () => {
    expect(secretEgal(null, "cle-de-service-123")).toBe(false);
    expect(secretEgal(undefined, "cle-de-service-123")).toBe(false);
  });

  it("route de service : « Bearer <secret> » accepté, « Bearer undefined » refusé sans variable", () => {
    expect(porteurValide("Bearer cle-123", "cle-123")).toBe(true);
    expect(porteurValide("cle-123", "cle-123")).toBe(false);
    expect(porteurValide("Bearer undefined", undefined)).toBe(false);
    expect(porteurValide("Bearer ", "")).toBe(false);
  });
});
