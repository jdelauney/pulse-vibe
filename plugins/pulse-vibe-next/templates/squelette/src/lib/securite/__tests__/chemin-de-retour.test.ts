import { describe, expect, it } from "vitest";
import { cheminDeRetour } from "../chemin-de-retour";

describe("Adresse de retour", () => {
  it("un chemin du site est gardé, avec sa requête et son ancre", () => {
    expect(cheminDeRetour("/compte")).toBe("/compte");
    expect(cheminDeRetour("/factures?page=2#total")).toBe(
      "/factures?page=2#total",
    );
  });

  it("une adresse vers un autre site donne le repli", () => {
    for (const valeur of [
      "https://exemple.com",
      "//exemple.com",
      "/\\exemple.com",
      "\\\\exemple.com",
      "javascript:alert(1)",
      "data:text/html,x",
      "compte",
      "/compte\n",
      "",
      null,
      undefined,
    ]) {
      expect(cheminDeRetour(valeur), String(valeur)).toBe("/");
    }
  });

  it("le repli se choisit", () => {
    expect(cheminDeRetour("//exemple.com", "/compte")).toBe("/compte");
  });
});
