import { describe, expect, it } from "vitest";
import { ipDuClient } from "../ip-du-client";

describe("Adresse IP du visiteur", () => {
  it("un proxy : l'adresse qu'il a ajoutée, la dernière ; celle écrite par le navigateur est ignorée", () => {
    const entetes = new Headers({
      "x-forwarded-for": "198.51.100.1, 203.0.113.7",
    });
    expect(ipDuClient(entetes)).toBe("203.0.113.7");
  });

  it("deux proxys de confiance : l'avant-dernière", () => {
    const entetes = new Headers({
      "x-forwarded-for": "198.51.100.1, 203.0.113.7, 192.0.2.10",
    });
    expect(ipDuClient(entetes, 2)).toBe("203.0.113.7");
  });

  it("sans x-forwarded-for : x-real-ip, sinon « inconnue »", () => {
    expect(ipDuClient(new Headers({ "x-real-ip": "203.0.113.8" }))).toBe(
      "203.0.113.8",
    );
    expect(ipDuClient(new Headers())).toBe("inconnue");
  });
});
