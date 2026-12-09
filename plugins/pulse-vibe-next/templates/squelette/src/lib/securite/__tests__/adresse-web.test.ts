import { describe, expect, it } from "vitest";
import { adresseWeb } from "../adresse-web";

describe("Adresse web saisie", () => {
  it("http et https sont gardés, normalisés", () => {
    expect(adresseWeb("https://exemple.com/profil")).toBe(
      "https://exemple.com/profil",
    );
    expect(adresseWeb("  http://exemple.com ")).toBe("http://exemple.com/");
  });

  it("tout autre protocole, ou un texte qui n'est pas une adresse, donne null", () => {
    for (const valeur of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "file:///etc/passwd",
      "exemple.com",
      "",
      null,
    ]) {
      expect(adresseWeb(valeur), String(valeur)).toBeNull();
    }
  });
});
