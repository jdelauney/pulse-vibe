### Unitaires (Vitest)

<!-- fichier: src/lib/securite/__tests__/adresses-interdites.test.ts -->
```ts
// src/lib/securite/__tests__/adresses-interdites.test.ts
import { describe, expect, it } from "vitest";
import { adresseInterdite } from "../adresses-interdites";

describe("Adresses interdites", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "fd00::1",
    "fe80::1",
    "64:ff9b::7f00:1",
    "pas-une-adresse",
  ])("US-XXX-1 – %s est refusée", (ip) => {
    expect(adresseInterdite(ip)).toBe(true);
  });

  it.each(["8.8.8.8", "172.32.0.1", "93.184.215.14", "2606:4700::1111"])(
    "US-XXX-1 – %s, adresse publique, est permise",
    (ip) => {
      expect(adresseInterdite(ip)).toBe(false);
    },
  );
});
```

<!-- fichier: src/lib/securite/__tests__/recuperer-adresse.test.ts -->
```ts
// src/lib/securite/__tests__/recuperer-adresse.test.ts
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  AdresseRefusee,
  type OptionsRecuperation,
  recupererAdresse,
} from "../recuperer-adresse";

// Un serveur local joue les sites. « public.test » mène à lui ; « interne.test » mène à 127.0.0.2,
// la seule adresse que la règle des essais interdit (127.0.0.1 joue un site public).
let serveur: Server;
let port: string;

beforeAll(async () => {
  serveur = createServer((requete, reponse) => {
    const chemin = requete.url ?? "/";
    if (chemin === "/page") {
      reponse.setHeader("content-type", "text/html");
      reponse.end("<title>Bonjour</title>");
    } else if (chemin === "/vers-interne") {
      reponse.writeHead(302, { location: `http://interne.test:${port}/page` });
      reponse.end();
    } else if (chemin.startsWith("/boucle")) {
      reponse.writeHead(302, { location: `/boucle${chemin.length}` });
      reponse.end();
    } else if (chemin === "/grande") {
      reponse.end("x".repeat(5000));
    } else if (chemin === "/lente") {
      setTimeout(() => reponse.end("trop tard"), 2000);
    } else {
      reponse.statusCode = 404;
      reponse.end();
    }
  });
  await new Promise<void>((pret) => serveur.listen(0, "127.0.0.1", pret));
  port = String((serveur.address() as AddressInfo).port);
});

afterAll(async () => {
  serveur.closeAllConnections();
  await new Promise((fin) => serveur.close(fin));
});

function options(plus: OptionsRecuperation = {}): OptionsRecuperation {
  return {
    portsPermis: [port],
    resoudre: async (nom) => [
      { address: nom === "interne.test" ? "127.0.0.2" : "127.0.0.1", family: 4 },
    ],
    estInterdite: (ip) => ip === "127.0.0.2",
    ...plus,
  };
}

describe("recupererAdresse", () => {
  it("US-XXX-2 – une page d'un site public est lue", async () => {
    const reponse = await recupererAdresse(
      `http://public.test:${port}/page`,
      options(),
    );
    expect(reponse.statut).toBe(200);
    expect(new TextDecoder().decode(reponse.corps)).toBe(
      "<title>Bonjour</title>",
    );
  });

  it("US-XXX-1 – un nom qui mène au réseau interne est refusé avant toute connexion", async () => {
    await expect(
      recupererAdresse(`http://interne.test:${port}/page`, options()),
    ).rejects.toThrow(AdresseRefusee);
  });

  it("US-XXX-1 – une adresse IP interne écrite telle quelle est refusée", async () => {
    await expect(
      recupererAdresse(`http://127.0.0.2:${port}/page`, options()),
    ).rejects.toThrow(AdresseRefusee);
    await expect(
      recupererAdresse("http://169.254.169.254/latest/meta-data/"),
    ).rejects.toThrow(AdresseRefusee);
  });

  it("US-XXX-3 – une redirection vers le réseau interne est refusée", async () => {
    await expect(
      recupererAdresse(`http://public.test:${port}/vers-interne`, options()),
    ).rejects.toThrow(AdresseRefusee);
  });

  it("US-XXX-3 – plus de 3 redirections : refusé", async () => {
    await expect(
      recupererAdresse(`http://public.test:${port}/boucle`, options()),
    ).rejects.toThrow("trop de redirections");
  });

  it("US-XXX-4 – une réponse plus grande que la limite est refusée", async () => {
    await expect(
      recupererAdresse(
        `http://public.test:${port}/grande`,
        options({ tailleMax: 1000 }),
      ),
    ).rejects.toThrow("réponse trop grande");
  });

  it("US-XXX-4 – une réponse trop lente est abandonnée", async () => {
    await expect(
      recupererAdresse(
        `http://public.test:${port}/lente`,
        options({ delaiMs: 200 }),
      ),
    ).rejects.toThrow();
  });

  it.each([
    "file:///etc/passwd",
    "javascript:alert(1)",
    "http://nom:secret@public.test/page",
    "http://public.test:22/",
    "pas une adresse",
  ])("US-XXX-1 – « %s » est refusée", async (adresse) => {
    await expect(recupererAdresse(adresse, options())).rejects.toThrow(
      AdresseRefusee,
    );
  });

  it("US-XXX-5 – avec une liste de sites, un autre site est refusé", async () => {
    await expect(
      recupererAdresse(
        `http://public.test:${port}/page`,
        options({ sitesPermis: ["www.exemple.fr"] }),
      ),
    ).rejects.toThrow("site hors de la liste");
  });
});
```

<!-- fichier: src/features/apercus/__tests__/titre-de-page.test.ts -->
```ts
// src/features/apercus/__tests__/titre-de-page.test.ts
import { describe, expect, it } from "vitest";
import { titreDePage } from "../titre-de-page";

describe("Titre d'une page", () => {
  it("US-XXX-2 – le titre est rendu en texte simple", () => {
    expect(
      titreDePage("<html><title>\n  Café &amp; Thé  </title></html>"),
    ).toBe("Café & Thé");
  });

  it("US-XXX-2 – un titre absent ou vide donne null", () => {
    expect(titreDePage("<html></html>")).toBeNull();
    expect(titreDePage("<title>   </title>")).toBeNull();
  });

  it("US-XXX-2 – un titre très long est coupé à 200 caractères", () => {
    expect(titreDePage(`<title>${"a".repeat(500)}</title>`)).toHaveLength(200);
  });
});
```

Commande : `npm test`.
