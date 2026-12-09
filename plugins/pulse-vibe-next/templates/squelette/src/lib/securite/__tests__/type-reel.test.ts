import { describe, expect, it } from "vitest";
import { typeReel } from "../type-reel";

const octets = (...valeurs: number[]) => new Uint8Array(valeurs);
const texte = (t: string) => new TextEncoder().encode(t);

describe("Type réel d'un fichier", () => {
  it("JPEG, PNG, WebP et PDF reconnus à leur signature", () => {
    expect(typeReel(octets(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))).toBe(
      "image/jpeg",
    );
    expect(
      typeReel(octets(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)),
    ).toBe("image/png");
    expect(typeReel(texte("RIFF$\u0000\u0000\u0000WEBPVP8 "))).toBe(
      "image/webp",
    );
    expect(typeReel(texte("%PDF-1.7\n"))).toBe("application/pdf");
  });

  it("un SVG, du HTML ou un fichier vide ne sont pas reconnus, quel que soit leur nom", () => {
    expect(typeReel(texte('<svg xmlns="http://www.w3.org/2000/svg">'))).toBe(
      null,
    );
    expect(typeReel(texte("<html><script>alert(1)</script>"))).toBeNull();
    expect(typeReel(texte("RIFF$\u0000\u0000\u0000WAVE"))).toBeNull();
    expect(typeReel(new Uint8Array())).toBeNull();
  });
});
